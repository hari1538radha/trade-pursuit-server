// Yahoo Finance access for the Terminal, behind one shared request budget so the Terminal
// can never get the server rate-limited (which would also break Daily levels and Macro).
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; TradePursuit/1.0)', Accept: 'application/json,*/*' };
const BUDGET = 60;          // requests per minute
const CONCURRENCY = 3;
const COOLDOWN = 2 * 60e3;  // after a 429

let stamps = [], active = 0, pausedUntil = 0;
const queue = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pump() {
  while (queue.length && active < CONCURRENCY) {
    const now = Date.now();
    stamps = stamps.filter((t) => now - t < 60e3);
    if (now < pausedUntil) { setTimeout(pump, pausedUntil - now); return; }
    if (stamps.length >= BUDGET) { setTimeout(pump, 60e3 - (now - stamps[0]) + 5); return; }
    const job = queue.shift();
    stamps.push(now); active++;
    job.run().then(job.ok, job.fail).finally(() => { active--; pump(); });
  }
}
/** Queue a Yahoo request under the shared budget */
export function limited(run, { priority = false } = {}) {
  return new Promise((ok, fail) => { const job = { run, ok, fail }; priority ? queue.unshift(job) : queue.push(job); pump(); });
}
export const budget = () => ({ queued: queue.length, active, usedLastMinute: stamps.filter((t) => Date.now() - t < 60e3).length, limit: BUDGET, paused: Date.now() < pausedUntil });

export async function yget(url, fetchImpl = fetch, opts) {
  return limited(async () => {
    const r = await fetchImpl(url, { headers: UA, signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { pausedUntil = Date.now() + COOLDOWN; throw Object.assign(new Error('Yahoo is rate-limiting, pausing for 2 minutes'), { status: 429 }); }
    if (!r.ok) throw Object.assign(new Error(`Yahoo HTTP ${r.status}`), { status: r.status });
    return r.json();
  }, opts);
}
const Q = (s) => encodeURIComponent(s);
export const chartUrl = (sym, q) => `https://query1.finance.yahoo.com/v8/finance/chart/${Q(sym)}?${q}`;
/** Daily closes for up to 20 symbols in one request (used to build breadth quickly) */
export const sparkDailyUrl = (syms, range = '2y') => `https://query1.finance.yahoo.com/v8/finance/spark?symbols=${syms.map(Q).join(',')}&range=${range}&interval=1d`;
export const sparkUrl = (syms) => `https://query1.finance.yahoo.com/v8/finance/spark?symbols=${syms.map(Q).join(',')}&range=1d&interval=5m`;

const fin = (x) => Number.isFinite(x);
/** ^TNX-style yield indices are sometimes quoted ×10 */
const yieldFix = (sym, v) => (v != null && /^\^(IRX|FVX|TNX|TYX)$/.test(sym) && v > 20 ? v / 10 : v);

/** One quote from a chart response (range=1d) */
export function quoteFromChart(sym, json) {
  const res = json?.chart?.result?.[0];
  if (!res) throw new Error(json?.chart?.error?.description || `no data for ${sym}`);
  const m = res.meta || {}, closes = res.indicators?.quote?.[0]?.close || [], ts = res.timestamp || [];
  const spark = [];
  closes.forEach((c, i) => { if (fin(c)) spark.push([ts[i] * 1000, yieldFix(sym, c)]); });
  const p = yieldFix(sym, fin(m.regularMarketPrice) ? m.regularMarketPrice : spark.at(-1)?.[1]);
  const pc = yieldFix(sym, fin(m.chartPreviousClose) ? m.chartPreviousClose : m.previousClose);
  if (!fin(p)) throw new Error(`no price for ${sym}`);
  return mk(sym, p, pc, (m.regularMarketTime ? m.regularMarketTime * 1000 : spark.at(-1)?.[0]) || Date.now(), spark, { cur: m.currency, name: m.shortName || m.longName, ex: m.exchangeName, type: m.instrumentType, vol: fin(m.regularMarketVolume) ? m.regularMarketVolume : null, hi: fin(m.regularMarketDayHigh) ? m.regularMarketDayHigh : null, lo: fin(m.regularMarketDayLow) ? m.regularMarketDayLow : null });
}

/** Quotes from a spark response; accepts both the v8 map shape and the v7 { spark: { result } } shape */
export function quotesFromSpark(json) {
  const out = [];
  const one = (sym, ts, closes, pc, meta = {}) => {
    const spark = [];
    (closes || []).forEach((c, i) => { if (fin(c)) spark.push([ts[i] * 1000, yieldFix(sym, c)]); });
    const p = yieldFix(sym, fin(meta.regularMarketPrice) ? meta.regularMarketPrice : spark.at(-1)?.[1]);
    if (!fin(p)) return;
    out.push(mk(sym, p, yieldFix(sym, pc), (meta.regularMarketTime ? meta.regularMarketTime * 1000 : spark.at(-1)?.[0]) || Date.now(), spark, { cur: meta.currency, name: meta.shortName, vol: fin(meta.regularMarketVolume) ? meta.regularMarketVolume : null }));
  };
  if (json?.spark?.result) {
    for (const r of json.spark.result) {
      const c = r.response?.[0]; if (!c) continue;
      one(r.symbol, c.timestamp || [], c.indicators?.quote?.[0]?.close, c.meta?.chartPreviousClose ?? c.meta?.previousClose, c.meta);
    }
  } else if (json && typeof json === 'object') {
    for (const [sym, v] of Object.entries(json)) if (v && Array.isArray(v.close)) one(v.symbol || sym, v.timestamp || [], v.close, v.chartPreviousClose ?? v.previousClose);
  }
  return out;
}

/** symbol -> [[YYYY-MM-DD, close]] from a spark response (both response shapes) */
export function closesFromSpark(json) {
  const out = new Map();
  const one = (sym, ts, closes) => { const rows = []; (closes || []).forEach((c, i) => { if (fin(c) && ts[i]) rows.push([new Date(ts[i] * 1000).toISOString().slice(0, 10), c]); }); const dedup = rows.filter((r, i) => i === rows.length - 1 || r[0] !== rows[i + 1][0]); if (dedup.length) out.set(sym, dedup); };
  if (json?.spark?.result) for (const r of json.spark.result) { const c = r.response?.[0]; if (c) one(r.symbol, c.timestamp || [], c.indicators?.quote?.[0]?.close); }
  else if (json && typeof json === 'object') for (const [sym, v] of Object.entries(json)) if (v && Array.isArray(v.close)) one(v.symbol || sym, v.timestamp || [], v.close);
  return out;
}

function mk(s, p, pc, t, spark, extra) {
  const ch = fin(pc) ? p - pc : null;
  // keep the sparkline small: at most 80 points
  const step = Math.max(1, Math.ceil(spark.length / 80));
  return { s, p: +p.toFixed(5), pc: fin(pc) ? +pc.toFixed(5) : null, ch: ch == null ? null : +ch.toFixed(5), chp: ch == null || !pc ? null : +((ch / pc) * 100).toFixed(3), t, spark: spark.filter((_, i) => i % step === 0 || i === spark.length - 1).map(([a, b]) => [a, +b.toFixed(5)]), ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v != null)) };
}

/** Daily bars: [[ymd, o, h, l, c, v]] using the exchange's own calendar date */
export function dailyFromChart(json) {
  const res = json?.chart?.result?.[0];
  if (!res) throw new Error(json?.chart?.error?.description || 'no data');
  const q = res.indicators?.quote?.[0] || {}, off = (res.meta?.gmtoffset || 0) * 1000, out = [];
  (res.timestamp || []).forEach((t, i) => {
    const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close?.[i];
    if (![o, h, l, c].every((x) => fin(x) && x > 0)) return;
    const d = new Date(t * 1000 + off).toISOString().slice(0, 10);
    const row = [d, +o.toFixed(4), +h.toFixed(4), +l.toFixed(4), +c.toFixed(4), fin(q.volume?.[i]) ? q.volume[i] : 0];
    if (out.length && out.at(-1)[0] === d) out[out.length - 1] = row; else out.push(row);
  });
  const m = res.meta || {};
  return { bars: out, meta: { symbol: m.symbol, name: m.longName || m.shortName, currency: m.currency, exchange: m.exchangeName, fullExchange: m.fullExchangeName, type: m.instrumentType, tz: m.exchangeTimezoneName, price: m.regularMarketPrice, time: m.regularMarketTime ? m.regularMarketTime * 1000 : null, high52: m.fiftyTwoWeekHigh, low52: m.fiftyTwoWeekLow } };
}

/** Intraday bars: [[t(ms), o, h, l, c, v]] */
export function intradayFromChart(json) {
  const res = json?.chart?.result?.[0];
  if (!res) throw new Error(json?.chart?.error?.description || 'no data');
  const q = res.indicators?.quote?.[0] || {}, out = [];
  (res.timestamp || []).forEach((t, i) => {
    const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close?.[i];
    if ([o, h, l, c].every((x) => fin(x) && x > 0)) out.push([t * 1000, +o.toFixed(4), +h.toFixed(4), +l.toFixed(4), +c.toFixed(4), fin(q.volume?.[i]) ? q.volume[i] : 0]);
  });
  const m = res.meta || {};
  return { bars: out, meta: { symbol: m.symbol, name: m.longName || m.shortName, currency: m.currency, exchange: m.exchangeName, type: m.instrumentType, price: m.regularMarketPrice, time: m.regularMarketTime ? m.regularMarketTime * 1000 : null, gmtoffset: Number.isFinite(m.gmtoffset) ? m.gmtoffset : 0 } };
}
export async function daily(sym, years = 2, fetchImpl = fetch, opts) {
  const p2 = Math.floor(Date.now() / 1000), p1 = p2 - Math.round(years * 365.25 * 86400);
  return dailyFromChart(await yget(chartUrl(sym, `interval=1d&period1=${p1}&period2=${p2}`), fetchImpl, opts));
}
export const _resetYahoo = () => { stamps = []; active = 0; pausedUntil = 0; queue.length = 0; };
export { sleep };
