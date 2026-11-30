// Snapshot data for the Terminal panels. Every loader caches on its own and serves its last
// good copy (marked stale) when a source fails, so one dead source never blanks the screen.
import mongoose from 'mongoose';
import { MACRO, COT, US_BASKET, IN_BASKET } from './universe.js';
import { StrengthDay } from '../../models/StrengthDay.js';
import { daily, yget, chartUrl, intradayFromChart, dailyFromChart, closesFromSpark, sparkDailyUrl, sparkUrl, quotesFromSpark } from './yahoo.js';
import { parseFredCsv, toWeekly, parseCot } from '../macro/index.js';
import { EVENTS } from '../macro/dates.js';
import { getNews } from '../news.js';
import { fundamentals } from './sec.js';

const H = 3600e3;
const cache = new Map(), inflight = new Map();
let fetchImpl = fetch;
export const _setFetch = (f) => { fetchImpl = f; };

async function cached(key, ttl, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return { ...hit.data, cachedAt: hit.at };
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    try {
      const data = await load();
      cache.set(key, { at: Date.now(), data });
      return { ...data, cachedAt: Date.now() };
    } catch (e) {
      if (hit) return { ...hit.data, cachedAt: hit.at, stale: true, error: e.message };
      throw e;
    } finally { inflight.delete(key); }
  })();
  inflight.set(key, p);
  return p;
}

const get = async (url, as = 'text', ms = 15000) => {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TradePursuit/1.0)', Accept: '*/*' }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${new URL(url).host}`);
  return as === 'json' ? r.json() : r.text();
};
async function pool(jobs, n) {
  const out = new Array(jobs.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k]().then((v) => ({ ok: true, v }), (e) => ({ ok: false, e })); } }));
  return out;
}

// ── closes for many symbols (sectors, relative strength, correlations, regimes) ──
export async function history(symbols, years = 2) {
  const y = Math.min(25, Math.max(0.5, Number(years) || 2));
  const res = await pool(symbols.map((s) => () => cached(`h:${s}:${y}`, 45 * 60e3, async () => {
    const d = await daily(s, y, fetchImpl);
    return { closes: d.bars.map((b) => [b[0], b[4]]), name: d.meta.name, currency: d.meta.currency };
  })), 3);
  const out = {}, failed = [];
  symbols.forEach((s, k) => { if (res[k].ok) out[s] = res[k].v; else failed.push(s); });
  return { series: out, failed, years: y };
}

// ── the full macro dashboard from FRED ──
export function macro() {
  return cached('macro', 6 * H, async () => {
    const ids = Object.keys(MACRO);
    const res = await pool(ids.map((id) => () => get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=2005-01-01`).then(parseFredCsv)), 6);
    const series = {}, missing = [];
    ids.forEach((id, k) => {
      if (!res[k].ok || !res[k].v.length) { missing.push(id); return; }
      const [name, section, unit, show, lag, hot] = MACRO[id];
      let pts = res[k].v;
      if (id === 'WALCL') pts = pts.map(([d, v]) => [d, v / 1000]); // millions -> billions
      const daily = pts.length > 1 && (Date.parse(pts.at(-1)[0]) - Date.parse(pts.at(-2)[0])) / 864e5 < 4;
      series[id] = { name, section, unit, show, lag, hot, freq: daily ? 'd' : null, points: daily ? toWeekly(pts) : pts, last: pts.at(-1) };
    });
    if (missing.length > ids.length / 2) throw new Error(`FRED: ${missing.length} of ${ids.length} series failed`);
    return { series, missing };
  });
}

// ── CFTC positioning for many futures ──
const FIELDS = {
  dis: ['m_money_positions_long_all', 'm_money_positions_short_all', 'open_interest_all'],
  tff: ['lev_money_positions_long', 'lev_money_positions_short', 'asset_mgr_positions_long', 'asset_mgr_positions_short', 'dealer_positions_long_all', 'dealer_positions_short_all', 'open_interest_all'],
};
export function cot() {
  return cached('cot', 12 * H, async () => {
    const res = await pool(COT.map(([, , ds, code, type]) => () => {
      const q = new URLSearchParams({ cftc_contract_market_code: code, $select: ['report_date_as_yyyy_mm_dd', ...FIELDS[type]].join(','), $where: "report_date_as_yyyy_mm_dd >= '2016-01-01'", $order: 'report_date_as_yyyy_mm_dd', $limit: '2000' });
      return get(`https://publicreporting.cftc.gov/resource/${ds}.json?${q}`, 'json').then((rows) => parseCot(rows, FIELDS[type]));
    }), 4);
    const markets = [], missing = [];
    COT.forEach(([key, name, , , type], k) => { if (res[k].ok && res[k].v.length) markets.push({ key, name, type, fields: FIELDS[type], rows: res[k].v }); else missing.push(name); });
    if (!markets.length) throw new Error('CFTC did not answer');
    return { markets, missing };
  });
}

// ── market breadth from a basket of large stocks ──
const ema = (xs, n) => { const k = 2 / (n + 1); let e = null; return xs.map((x) => (e = e == null ? x : e + (x - e) * k)); };
/**
 * Breadth from a basket of daily closes. syms (optional) names each series, so every day also lists
 * the stocks that made a new 52-week high or low, and `latest` gives each stock's state on the last day.
 */
export function breadthFrom(seriesList, days = 260, syms = []) {
  // align on the union of dates
  const dates = [...new Set(seriesList.flatMap((s) => s.map((r) => r[0])))].sort();
  const idx = seriesList.map((s) => new Map(s.map((r, i) => [r[0], i])));
  const out = [];
  let adLine = 0;
  const start = Math.max(1, dates.length - days);
  for (let di = start; di < dates.length; di++) {
    const d = dates[di];
    let adv = 0, dec = 0, a50 = 0, a200 = 0, n50 = 0, n200 = 0, nh = 0, nl = 0, n = 0;
    const hiS = [], loS = [];
    seriesList.forEach((s, k) => {
      const i = idx[k].get(d); if (i == null || i < 1) return;
      n++;
      const c = s[i][1], p = s[i - 1][1];
      if (c > p) adv++; else if (c < p) dec++;
      if (i >= 49) { n50++; let sum = 0; for (let j = i - 49; j <= i; j++) sum += s[j][1]; if (c > sum / 50) a50++; }
      if (i >= 199) { n200++; let sum = 0; for (let j = i - 199; j <= i; j++) sum += s[j][1]; if (c > sum / 200) a200++; }
      if (i >= 251) { let hi = -Infinity, lo = Infinity; for (let j = i - 251; j < i; j++) { hi = Math.max(hi, s[j][1]); lo = Math.min(lo, s[j][1]); } if (c > hi) { nh++; if (syms[k]) hiS.push(syms[k]); } if (c < lo) { nl++; if (syms[k]) loS.push(syms[k]); } }
    });
    if (!n) continue;
    adLine += adv - dec;
    out.push({ d, n, adv, dec, net: adv - dec, adLine, pct50: n50 ? (a50 / n50) * 100 : null, pct200: n200 ? (a200 / n200) * 100 : null, nh, nl, ...(syms.length && { hiS, loS }) });
  }
  // McClellan oscillator on the ratio-adjusted net advances (so a smaller basket scales like a full index)
  const rana = out.map((r) => (r.adv + r.dec ? ((r.adv - r.dec) / (r.adv + r.dec)) * 1000 : 0));
  const e19 = ema(rana, 19), e39 = ema(rana, 39);
  let sum = 0;
  out.forEach((r, i) => { r.mco = e19[i] - e39[i]; sum += r.mco; r.mcs = sum; });
  return out;
}

/** Each stock on its last day: change, vs 50/200-day averages, distance from its 52-week high and low */
export function breadthLatest(seriesList, syms) {
  return seriesList.map((s, k) => {
    const n = s.length, c = s[n - 1][1], p = n > 1 ? s[n - 2][1] : c;
    const avg = (len) => (n >= len ? s.slice(-len).reduce((a, r) => a + r[1], 0) / len : null);
    const yr = s.slice(-253, -1).map((r) => r[1]), hi = yr.length ? Math.max(...yr) : null, lo = yr.length ? Math.min(...yr) : null;
    const m50 = avg(50), m200 = avg(200);
    return { s: syms[k], d: s[n - 1][0], c, chp: p ? (c / p - 1) * 100 : null, a50: m50 == null ? null : c > m50, a200: m200 == null ? null : c > m200, offHi: hi ? (c / hi - 1) * 100 : null, offLo: lo ? (c / lo - 1) * 100 : null, nh: n > 252 && c > hi, nl: n > 252 && c < lo };
  }).filter((x) => x.s);
}
const building = new Map(), progress = new Map();
async function buildBreadth(basket) {
  const list = basket === 'in' ? IN_BASKET : US_BASKET;
  progress.set(basket, { done: 0, total: list.length });
  // 2 years of daily closes, 20 stocks per request; any stock missing from a batch is fetched on its own
  const got = new Map();
  for (let i = 0; i < list.length; i += 20) {
    const chunk = list.slice(i, i + 20);
    try { const m = closesFromSpark(await yget(sparkDailyUrl(chunk, '2y'), fetchImpl)); for (const s of chunk) { const c = m.get(s); if (c?.length > 60) got.set(s, c); } } catch { /* fall back below */ }
    const p = progress.get(basket); if (p) p.done = got.size;
  }
  const missing = list.filter((s) => !got.has(s));
  const res1 = await pool(missing.map((s) => () => cached(`h:${s}:2`, 45 * 60e3, async () => { const d = await daily(s, 2, fetchImpl); return { closes: d.bars.map((b) => [b[0], b[4]]) }; })
    .finally(() => { const p = progress.get(basket); if (p) p.done++; })), 3);
  missing.forEach((s, k) => { if (res1[k].ok && res1[k].v.closes.length > 60) got.set(s, res1[k].v.closes); });
  const res = list.map((s) => (got.has(s) ? { ok: true, v: { closes: got.get(s) } } : { ok: false }));
  const keep = res.map((r, k) => [r, list[k]]).filter(([r]) => r.ok);
  const ok = keep.map(([r]) => r.v.closes), syms = keep.map(([, sym]) => sym);
  if (ok.length < list.length * 0.5) throw new Error(`only ${ok.length} of ${list.length} stocks loaded`);
  const data = { basket, used: ok.length, total: list.length, history: breadthFrom(ok, 260, syms), latest: breadthLatest(ok, syms), failed: list.filter((_, k) => !res[k].ok) };
  cache.set(`breadth:${basket}`, { at: Date.now(), data });
  return data;
}
/** Returns the last breadth result at once; (re)builds in the background when missing or older than 2 hours */
export function breadth(basket = 'us') {
  const key = `breadth:${basket}`, hit = cache.get(key);
  const fresh = hit && Date.now() - hit.at < 2 * H;
  if (!fresh && !building.has(basket)) {
    building.set(basket, buildBreadth(basket).catch((e) => { progress.set(basket, { ...(progress.get(basket) || {}), error: e.message }); }).finally(() => building.delete(basket)));
  }
  if (hit) return { ...hit.data, cachedAt: hit.at, refreshing: !fresh };
  return { building: true, progress: progress.get(basket) || null };
}
export const _breadthBuild = (basket) => building.get(basket);

// ── one instrument: daily bars, plus SEC fundamentals for US companies ──
export async function equity(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9^.\-=&_]{1,25}$/.test(sym)) throw Object.assign(new Error('Enter a valid symbol, e.g. AAPL, RELIANCE.NS, ^NSEI'), { status: 400 });
  return cached(`eq:${sym}`, 15 * 60e3, async () => {
    const d = await daily(sym, 10, fetchImpl, { priority: true });
    if (d.bars.length < 30) throw Object.assign(new Error(`No price history found for ${sym}`), { status: 404 });
    const usListed = !/[.=^]/.test(sym) && d.meta.type === 'EQUITY';
    let fund = null, fundError = null;
    if (usListed) { try { fund = await fundamentals(sym, fetchImpl); } catch (e) { fundError = e.message; } }
    return { symbol: sym, meta: d.meta, bars: d.bars, fundamentals: fund, fundError, usListed };
  });
}

// ── candles for the chart drawer and the chart wall ──
const INTERVALS = { '5m': ['range=5d&interval=5m', 60e3], '15m': ['range=5d&interval=15m', 60e3], '1h': ['range=6mo&interval=1h', 5 * 60e3], '4h': ['range=1y&interval=1h', 10 * 60e3], '1d': [null, 15 * 60e3], '1wk': ['range=20y&interval=1wk', 6 * H] };
/**
 * Four-hour candles from hourly ones: each trading day (exchange time) is cut into blocks of 4 hourly bars
 * from its first bar, as charting platforms do (stocks: 09:30 and 13:30; 24-hour markets: 00:00, 04:00, …).
 */
export function to4h(bars, gmtoffsetSec = 0) {
  const out = []; let day = null, k = 0, cur = null;
  for (const b of bars) {
    const d = Math.floor((b[0] + gmtoffsetSec * 1000) / 864e5);
    if (d !== day) { day = d; k = 0; }
    if (k % 4 === 0) { cur = [b[0], b[1], b[2], b[3], b[4], b[5] || 0]; out.push(cur); }
    else { cur[2] = Math.max(cur[2], b[2]); cur[3] = Math.min(cur[3], b[3]); cur[4] = b[4]; cur[5] += b[5] || 0; }
    k++;
  }
  return out;
}
export async function bars(symbol, interval = '1d', years = 5) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9^.\-=&_]{1,25}$/.test(sym)) throw Object.assign(new Error('Enter a valid symbol'), { status: 400 });
  if (!INTERVALS[interval]) throw Object.assign(new Error('interval must be 5m, 15m, 1h, 4h, 1d or 1wk'), { status: 400 });
  const [q, ttl] = INTERVALS[interval];
  const y = Math.min(25, Math.max(1, Number(years) || 5));
  return cached(`bars:${sym}:${interval}:${interval === '1d' ? y : ''}`, ttl, async () => {
    const d = interval === '1d' ? await daily(sym, y, fetchImpl, { priority: true })
      : interval === '1wk' ? dailyFromChart(await yget(chartUrl(sym, q), fetchImpl, { priority: true }))
        : intradayFromChart(await yget(chartUrl(sym, q), fetchImpl, { priority: true }));
    if (interval === '4h') d.bars = to4h(d.bars, d.meta?.gmtoffset || 0);
    if (d.bars.length < 5) throw Object.assign(new Error(`No ${interval} data for ${sym}`), { status: 404 });
    return { symbol: sym, interval, bars: d.bars, meta: d.meta };
  });
}

// ── calendar: this week and next (all currencies), official US release dates, Treasury auctions ──
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
export function parseAuctions(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    type: r.securityType, term: r.securityTerm, date: String(r.auctionDate || '').slice(0, 10), issue: String(r.issueDate || '').slice(0, 10), cusip: r.cusip,
    highYield: num(r.highYield) ?? num(r.highDiscountRate) ?? num(r.highInvestmentRate), bidToCover: num(r.bidToCoverRatio), amount: num(r.offeringAmount),
    indirect: num(r.indirectBidderAccepted), total: num(r.totalAccepted), tips: r.tips === 'Yes',
  })).filter((r) => r.type && r.date);
}
export function calendar() {
  return cached('calendar', 30 * 60e3, async () => {
    const [w1, w2, done, next] = await Promise.allSettled([
      getNews('thisweek', fetchImpl), getNews('nextweek', fetchImpl),
      get('https://www.treasurydirect.gov/TA_WS/securities/auctioned?format=json&days=21', 'json'),
      get('https://www.treasurydirect.gov/TA_WS/securities/upcoming?format=json', 'json'),
    ]);
    const events = [w1, w2].flatMap((w) => (w.status === 'fulfilled' ? w.value.events : []));
    const now = Date.now();
    return {
      events, official: EVENTS.filter((e) => e.at > now - 7 * 24 * H).slice(0, 30),
      auctions: done.status === 'fulfilled' ? parseAuctions(done.value) : [], upcomingAuctions: next.status === 'fulfilled' ? parseAuctions(next.value) : [],
      errors: { calendar: events.length ? null : (w1.reason?.message || 'unavailable'), auctions: done.status === 'rejected' ? done.reason.message : null },
    };
  });
}

export const _resetData = () => { cache.clear(); inflight.clear(); building.clear(); progress.clear(); };

// ── currency strength: drawn exactly as currency-strength.com's chart feed gives it (already cumulative) ──
export const CCYS = ['USD', 'EUR', 'JPY', 'GBP', 'AUD', 'CHF', 'CAD', 'NZD'];
const STRENGTH_FEED = 'https://currency-strength.com/php/chart1d.json';
/**
 * The feed is [{ key: 'USD', values: [[ms, value], ...] }, ...]: today's values every 5 minutes from the 17:00 New York
 * close (03:30 IST in winter), already summed through the day. Nothing is recalculated here: values pass through as given,
 * only lined up on one shared list of times (a currency missing a time keeps its previous value).
 * Returns { t: [ms], series: { USD: [...] }, breaks: [0], days: [day start], last, mom1h, unit, source }.
 */
export function parseStrengthFeed(json) {
  const rows = typeof json === 'string' ? JSON.parse(json) : json;
  if (!Array.isArray(rows)) throw new Error('Unexpected reply from currency-strength.com');
  const by = {};
  for (const r of rows) {
    const c = String(r?.key || '').toUpperCase();
    if (!c || !Array.isArray(r.values)) continue;
    by[c] = new Map(r.values.filter((v) => Array.isArray(v) && v[0] != null && v[1] != null && Number.isFinite(+v[0]) && Number.isFinite(+v[1])).map((v) => [+v[0], +v[1] + 0]));
  }
  const have = [...CCYS, ...Object.keys(by).filter((c) => !CCYS.includes(c))].filter((c) => by[c]?.size);
  if (!have.length) throw Object.assign(new Error('currency-strength.com has no values yet'), { status: 503 });
  const t = [...new Set(have.flatMap((c) => [...by[c].keys()]))].sort((x, y) => x - y);
  const series = Object.fromEntries(have.map((c) => { let v = null; return [c, t.map((x) => (v = by[c].has(x) ? by[c].get(x) : v))]; }));
  return strengthOut(t, series);
}
/** Trade date (New York) of the FX day that starts at `start` (17:00 New York): 22:00 UTC on 29 Nov -> 2026-11-30 */
export const tradeDate = (start) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(+start + 7 * 3600e3));
/** The chart's shape from aligned times and values (live feed or a saved day) */
export function strengthOut(t, series) {
  const have = Object.keys(series), n = t.length - 1, hAgo = Math.max(0, t.findIndex((x) => x >= t[n] - 3600e3));
  const at = (c, i) => series[c][i] ?? 0;
  return {
    day: tradeDate(t[0]), t, series, breaks: [0], days: [t[0]], unit: '', source: 'currency-strength.com',
    last: Object.fromEntries(have.map((c) => [c, at(c, n)])),
    mom1h: Object.fromEntries(have.map((c) => [c, +(at(c, n) - at(c, hAgo)).toFixed(2)])),
  };
}

// ── every day's values are saved to MongoDB (one document per trade date) ──
const dbReady = () => mongoose.connection.readyState === 1;
const savedTo = new Map(); // day -> last time saved, to skip writes when nothing changed
export async function saveStrengthDay(out) {
  if (!dbReady() || !out?.t?.length || savedTo.get(out.day) === out.t.at(-1)) return false;
  try {
    // never replace a saved day with a shorter copy (e.g. a feed hiccup)
    await StrengthDay.updateOne({ day: out.day, points: { $lte: out.t.length } }, { $set: { start: new Date(out.t[0]), t: out.t, series: out.series, points: out.t.length, source: 'currency-strength.com' } }, { upsert: true });
  } catch (e) { if (e?.code !== 11000) throw e; } // 11000: a longer copy is already saved
  savedTo.set(out.day, out.t.at(-1));
  return true;
}
const fromDoc = (doc, extra = {}) => ({ window: '1d', interval: '5m', ...strengthOut(doc.t, doc.series), saved: true, savedAt: doc.updatedAt, ...extra });
/** Days saved so far, newest first */
export async function strengthDays() {
  if (!dbReady()) return { days: [] };
  const docs = await StrengthDay.find({}, { day: 1, start: 1, points: 1, updatedAt: 1 }).sort({ day: -1 }).limit(120).lean();
  return { days: docs.map((d) => ({ day: d.day, start: +d.start, points: d.points, savedAt: d.updatedAt })) };
}
/**
 * Today's chart from currency-strength.com (they update every 5 minutes; we ask at most once a minute) and saved to MongoDB;
 * with `day` (YYYY-MM-DD), a saved day from MongoDB. If their site is down, today's saved copy is shown instead.
 */
export async function fxStrength(day) {
  if (day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Object.assign(new Error('day must be YYYY-MM-DD'), { status: 400 });
    if (!dbReady()) throw Object.assign(new Error('The database is not connected'), { status: 503 });
    const doc = await StrengthDay.findOne({ day }).lean();
    if (!doc) throw Object.assign(new Error(`No saved currency strength for ${day}`), { status: 404 });
    return fromDoc(doc);
  }
  return cached('fxs:cs', 60e3, async () => {
    let out;
    try { out = { window: '1d', interval: '5m', ...parseStrengthFeed(await get(STRENGTH_FEED, 'text')) }; }
    catch (e) {
      const doc = dbReady() ? await StrengthDay.findOne({}).sort({ day: -1 }).lean() : null;
      if (doc) return fromDoc(doc, { stale: true, error: e.message });
      throw e;
    }
    await saveStrengthDay(out).catch((e) => console.warn('currency strength not saved:', e.message));
    return out;
  });
}

// ── symbol search across every market Yahoo lists ──
const SEARCH_TYPES = { EQUITY: 'Stock', ETF: 'ETF', INDEX: 'Index', CURRENCY: 'Currency', FUTURE: 'Futures', CRYPTOCURRENCY: 'Crypto', MUTUALFUND: 'Fund' };
export function parseSearch(json) {
  return (json?.quotes || []).filter((q) => q.symbol && SEARCH_TYPES[q.quoteType]).map((q) => ({ s: q.symbol, n: q.shortname || q.longname || q.symbol, ex: q.exchDisp || q.exchange || '', type: SEARCH_TYPES[q.quoteType] })).slice(0, 12);
}
export async function search(q) {
  const term = String(q || '').trim().slice(0, 40);
  if (term.length < 1) return { results: [] };
  return cached(`search:${term.toLowerCase()}`, 30 * 60e3, async () => ({ results: parseSearch(await yget(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(term)}&quotesCount=12&newsCount=0&listsCount=0`, fetchImpl, { priority: true })) }));
}

// ── quotes for any symbols (watchlists with markets outside the live feed) ──
export async function quotes(list) {
  const syms = [...new Set(String(list || '').split(',').map((x) => x.trim().toUpperCase()).filter((x) => /^[A-Z0-9^.\-=&_]{1,25}$/.test(x)))].slice(0, 40);
  if (!syms.length) return { quotes: [] };
  const out = [];
  for (let i = 0; i < syms.length; i += 20) {
    const chunk = syms.slice(i, i + 20);
    out.push(...await cached(`q:${chunk.join(',')}`, 30e3, async () => quotesFromSpark(await yget(sparkUrl(chunk), fetchImpl, { priority: true }))));
  }
  return { quotes: out };
}
