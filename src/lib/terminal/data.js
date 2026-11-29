// Snapshot data for the Terminal panels. Every loader caches on its own and serves its last
// good copy (marked stale) when a source fails, so one dead source never blanks the screen.
import { MACRO, COT, US_BASKET, IN_BASKET } from './universe.js';
import { daily, yget, chartUrl, intradayFromChart, dailyFromChart } from './yahoo.js';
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
export function breadthFrom(seriesList, days = 260) {
  // align on the union of dates
  const dates = [...new Set(seriesList.flatMap((s) => s.map((r) => r[0])))].sort();
  const idx = seriesList.map((s) => new Map(s.map((r, i) => [r[0], i])));
  const out = [];
  let adLine = 0;
  const start = Math.max(1, dates.length - days);
  for (let di = start; di < dates.length; di++) {
    const d = dates[di];
    let adv = 0, dec = 0, a50 = 0, a200 = 0, n50 = 0, n200 = 0, nh = 0, nl = 0, n = 0;
    seriesList.forEach((s, k) => {
      const i = idx[k].get(d); if (i == null || i < 1) return;
      n++;
      const c = s[i][1], p = s[i - 1][1];
      if (c > p) adv++; else if (c < p) dec++;
      if (i >= 49) { n50++; let sum = 0; for (let j = i - 49; j <= i; j++) sum += s[j][1]; if (c > sum / 50) a50++; }
      if (i >= 199) { n200++; let sum = 0; for (let j = i - 199; j <= i; j++) sum += s[j][1]; if (c > sum / 200) a200++; }
      if (i >= 251) { let hi = -Infinity, lo = Infinity; for (let j = i - 251; j < i; j++) { hi = Math.max(hi, s[j][1]); lo = Math.min(lo, s[j][1]); } if (c > hi) nh++; if (c < lo) nl++; }
    });
    if (!n) continue;
    adLine += adv - dec;
    out.push({ d, n, adv, dec, net: adv - dec, adLine, pct50: n50 ? (a50 / n50) * 100 : null, pct200: n200 ? (a200 / n200) * 100 : null, nh, nl });
  }
  // McClellan oscillator on the ratio-adjusted net advances (so a smaller basket scales like a full index)
  const rana = out.map((r) => (r.adv + r.dec ? ((r.adv - r.dec) / (r.adv + r.dec)) * 1000 : 0));
  const e19 = ema(rana, 19), e39 = ema(rana, 39);
  let sum = 0;
  out.forEach((r, i) => { r.mco = e19[i] - e39[i]; sum += r.mco; r.mcs = sum; });
  return out;
}
const building = new Map(), progress = new Map();
async function buildBreadth(basket) {
  const list = basket === 'in' ? IN_BASKET : US_BASKET;
  progress.set(basket, { done: 0, total: list.length });
  const res = await pool(list.map((s) => () => cached(`h:${s}:2`, 45 * 60e3, async () => { const d = await daily(s, 2, fetchImpl); return { closes: d.bars.map((b) => [b[0], b[4]]) }; })
    .finally(() => { const p = progress.get(basket); if (p) p.done++; })), 3);
  const ok = res.filter((r) => r.ok && r.v.closes.length > 60).map((r) => r.v.closes);
  if (ok.length < list.length * 0.5) throw new Error(`only ${ok.length} of ${list.length} stocks loaded`);
  const data = { basket, used: ok.length, total: list.length, history: breadthFrom(ok), failed: list.filter((_, k) => !res[k].ok) };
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
const INTERVALS = { '15m': ['range=5d&interval=15m', 60e3], '1h': ['range=3mo&interval=1h', 5 * 60e3], '1d': [null, 15 * 60e3], '1wk': ['range=20y&interval=1wk', 6 * H] };
export async function bars(symbol, interval = '1d', years = 5) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9^.\-=&_]{1,25}$/.test(sym)) throw Object.assign(new Error('Enter a valid symbol'), { status: 400 });
  if (!INTERVALS[interval]) throw Object.assign(new Error('interval must be 15m, 1h, 1d or 1wk'), { status: 400 });
  const [q, ttl] = INTERVALS[interval];
  const y = Math.min(25, Math.max(1, Number(years) || 5));
  return cached(`bars:${sym}:${interval}:${interval === '1d' ? y : ''}`, ttl, async () => {
    const d = interval === '1d' ? await daily(sym, y, fetchImpl, { priority: true })
      : interval === '1wk' ? dailyFromChart(await yget(chartUrl(sym, q), fetchImpl, { priority: true }))
        : intradayFromChart(await yget(chartUrl(sym, q), fetchImpl, { priority: true }));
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
