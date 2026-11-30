// Live hub for the Terminal. While at least one Terminal is open it keeps the quote board
// and the headline feed fresh, and pushes only what changed to every open Terminal over a
// streamed HTTP response (server-sent events). Nothing polls when nobody is watching.
import { WORLD, US_SECTORS, STYLE, IN_SECTORS, FEEDS, US_STOCKS, IN_STOCKS } from './universe.js';
import { yget, sparkUrl, chartUrl, quotesFromSpark, quoteFromChart, budget } from './yahoo.js';
import { parseRss } from '../macro/index.js';

const NAMES = new Map([...US_STOCKS, ...IN_STOCKS, ...IN_SECTORS.map(([s, n]) => [s, `NIFTY ${n}`]), ...US_SECTORS, ...STYLE, ...WORLD].map(([s, n]) => [s, n])); // the monitor's names win
const STOCK = new Set([...US_STOCKS, ...IN_STOCKS].map((x) => x[0])); // index constituents: streamed without sparklines to keep updates small
const GROUP = new Map([...US_STOCKS.map(([s]) => [s, 'US stocks']), ...IN_STOCKS.map(([s]) => [s, 'India stocks']), ...US_SECTORS.map(([s]) => [s, 'US sectors']), ...IN_SECTORS.map(([s]) => [s, 'India sectors']), ...STYLE.map(([s]) => [s, 'Style']), ...WORLD.map(([s, , g]) => [s, g])]);
const SECTOR = new Map([...US_STOCKS, ...IN_STOCKS].map(([s, , sec]) => [s, sec]));
export const LIVE_SYMBOLS = [...new Set([...WORLD.map((w) => w[0]), ...US_SECTORS.map((x) => x[0]), ...STYLE.map((x) => x[0]), ...IN_SECTORS.map((x) => x[0]), ...STOCK])];
const TAPE = ['^GSPC', '^NDX', '^DJI', '^NSEI', '^BSESN', '^NSEBANK', '^GDAXI', '^FTSE', '^N225', '^HSI', 'GC=F', 'SI=F', 'CL=F', 'DX-Y.NYB', 'EURUSD=X', 'USDJPY=X', 'USDINR=X', '^TNX', '^VIX', 'BTC-USD'];

const SINGLE = (() => {
  const rest = LIVE_SYMBOLS.filter((s) => !TAPE.includes(s)), out = [];
  for (let i = 0, j = 0; i < rest.length; i += 10, j += 5) out.push(...TAPE.slice(j % TAPE.length, (j % TAPE.length) + 5), ...rest.slice(i, i + 10));
  return out;
})();
const STEP_MS = 2500;     // one batch every 2.5 seconds (24 requests a minute, under half the Yahoo budget)
const BATCH = 20;         // symbols per batch request
const NEWS_MS = 60e3;     // headlines every minute
const H = 3600e3;

const state = {
  quotes: new Map(), headlines: [], seenTitles: new Set(), clients: new Set(), timer: null, newsTimer: null,
  cursor: 0, single: 0, mode: 'batch', batchFails: 0, lastFull: null, lastError: null, news: { at: null, ok: 0, failed: 0 },
};
let fetchImpl = fetch;
export const _setFetch = (f) => { fetchImpl = f; };

const order = () => {
  // tape symbols are refreshed twice as often as the rest
  const rest = LIVE_SYMBOLS.filter((s) => !TAPE.includes(s));
  const out = [];
  // headline markets every third batch (about every 7.5 s); everything else in between (a full sweep in about 1.5 minutes)
  for (let i = 0; i < rest.length; i += 2 * BATCH) { out.push(TAPE); out.push(rest.slice(i, i + BATCH)); if (i + BATCH < rest.length) out.push(rest.slice(i + BATCH, i + 2 * BATCH)); }
  return out;
};

function merge(list) {
  const changed = [];
  for (const q of list) {
    const prev = state.quotes.get(q.s);
    const next = { ...q, n: NAMES.get(q.s) || q.name || q.s, g: GROUP.get(q.s) || null, at: Date.now(), ...(STOCK.has(q.s) && { spark: undefined, sec: SECTOR.get(q.s) }) };
    state.quotes.set(q.s, next);
    if (!prev || prev.p !== next.p || prev.pc !== next.pc || prev.t !== next.t) changed.push(next);
  }
  return changed;
}

/** One refresh step: a batch request, or per-symbol requests if batching isn't available */
export async function step() {
  const batches = order();
  const syms = batches[state.cursor % batches.length];
  state.cursor++;
  let got = [];
  try {
    if (state.mode === 'batch') {
      got = quotesFromSpark(await yget(sparkUrl(syms), fetchImpl, { priority: true }));
      if (!got.length) throw new Error('empty batch response');
      state.batchFails = 0;
    } else {
      // fallback: 4 symbols per step, round robin with the tape symbols coming up twice as often
      const pick = Array.from({ length: 4 }, (_, k) => SINGLE[(state.single + k) % SINGLE.length]);
      state.single += 4;
      const res = await Promise.allSettled(pick.map((s) => yget(chartUrl(s, 'range=1d&interval=5m'), fetchImpl, { priority: true }).then((j) => quoteFromChart(s, j))));
      got = res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    }
    state.lastError = null;
  } catch (e) {
    state.lastError = e.message;
    if (state.mode === 'batch' && ++state.batchFails >= 3) state.mode = 'single'; // batch endpoint unavailable: switch
  }
  const changed = merge(got);
  if (state.cursor % batches.length === 0) state.lastFull = Date.now();
  if (changed.length) broadcast('quotes', changed);
  return changed;
}

export async function pollNews() {
  const res = await Promise.allSettled(FEEDS.map(([, , url]) => fetchImpl(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TradePursuit/1.0)' }, signal: AbortSignal.timeout(8000) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); }).then(parseRss)));
  const since = Date.now() - 7 * 24 * H, fresh = [];
  res.forEach((r, k) => {
    if (r.status !== 'fulfilled') return;
    const [source, region] = FEEDS[k];
    for (const it of r.value) {
      const key = it.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (it.at == null || it.at < since || it.at > Date.now() + H || state.seenTitles.has(key)) continue;
      state.seenTitles.add(key);
      fresh.push({ ...it, source, region, id: `${source}-${it.at}-${key.slice(0, 40)}` });
    }
  });
  state.news = { at: Date.now(), ok: res.filter((r) => r.status === 'fulfilled').length, failed: res.filter((r) => r.status === 'rejected').length };
  if (fresh.length) {
    const first = state.headlines.length === 0;
    state.headlines = [...fresh, ...state.headlines].sort((a, b) => b.at - a.at).slice(0, 400);
    if (!first) broadcast('news', fresh.sort((a, b) => b.at - a.at));
  }
  return fresh;
}

export function status() {
  return { mode: state.mode, quotes: state.quotes.size, symbols: LIVE_SYMBOLS.length, lastFull: state.lastFull, lastError: state.lastError, clients: state.clients.size, news: state.news, budget: budget(), stepSeconds: STEP_MS / 1000 };
}
export const snapshot = () => ({ quotes: [...state.quotes.values()], headlines: state.headlines.slice(0, 150), status: status(), serverTime: Date.now() });

function write(res, event, data) {
  try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); res.flush?.(); } catch { /* client gone */ }
}
function broadcast(event, data) { for (const c of state.clients) write(c, event, data); }

function start() {
  if (state.timer) return;
  const run = () => step().catch(() => {});
  run();
  state.timer = setInterval(run, STEP_MS);
  const news = () => pollNews().catch(() => {});
  news();
  state.newsTimer = setInterval(news, NEWS_MS);
}
function stop() { clearInterval(state.timer); clearInterval(state.newsTimer); state.timer = state.newsTimer = null; }

/** Attach an HTTP response as a live subscriber */
export function subscribe(req, res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform'); // no-transform also stops compression buffering
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write('retry: 3000\n\n');
  state.clients.add(res);
  write(res, 'hello', snapshot());
  start();
  const beat = setInterval(() => write(res, 'status', { ...status(), serverTime: Date.now() }), 15000);
  req.on('close', () => { clearInterval(beat); state.clients.delete(res); if (!state.clients.size) stop(); });
}

export const _resetHub = () => { stop(); state.quotes.clear(); state.headlines = []; state.seenTitles.clear(); state.clients.clear(); state.cursor = 0; state.single = 0; state.mode = 'batch'; state.batchFails = 0; state.lastFull = null; state.lastError = null; };
