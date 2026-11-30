import test from 'node:test';
import assert from 'node:assert/strict';
import { quotesFromSpark, quoteFromChart, dailyFromChart, closesFromSpark, _resetYahoo } from '../src/lib/terminal/yahoo.js';
import * as hub from '../src/lib/terminal/hub.js';
import { quarterize, reduceFacts, recentFilings } from '../src/lib/terminal/sec.js';
import { breadthFrom, breadthLatest, parseAuctions } from '../src/lib/terminal/data.js';

const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });

test('terminal: Yahoo quote parsers', () => {
  { const y = quoteFromChart('AAPL', { chart: { result: [{ meta: { regularMarketPrice: 200, chartPreviousClose: 198, regularMarketVolume: 51e6, regularMarketDayHigh: 201, regularMarketDayLow: 197 }, timestamp: [1], indicators: { quote: [{ close: [200] }] } }] } }); assert.equal(y.vol, 51e6); assert.equal(y.hi, 201); assert.equal(y.lo, 197); }
  // v8 spark map shape
  const v8 = quotesFromSpark({ AAPL: { symbol: 'AAPL', timestamp: [1, 2, 3], close: [100, null, 102], chartPreviousClose: 98 } });
  assert.equal(v8.length, 1);
  assert.deepEqual([v8[0].s, v8[0].p, v8[0].pc, v8[0].ch, v8[0].chp], ['AAPL', 102, 98, 4, 4.082]);
  assert.equal(v8[0].spark.length, 2);
  // v7 shape with meta price and time
  const v7 = quotesFromSpark({ spark: { result: [{ symbol: '^NSEI', response: [{ meta: { regularMarketPrice: 26000, chartPreviousClose: 25800, regularMarketTime: 1700000000, currency: 'INR' }, timestamp: [1], indicators: { quote: [{ close: [25990] }] } }] }] } });
  assert.deepEqual([v7[0].s, v7[0].p, v7[0].t, v7[0].cur], ['^NSEI', 26000, 1700000000000, 'INR']);
  // chart response, and ^TNX quoted x10 gets fixed
  const q = quoteFromChart('^TNX', { chart: { result: [{ meta: { regularMarketPrice: 42.5, chartPreviousClose: 42.0 }, timestamp: [1], indicators: { quote: [{ close: [42.5] }] } }] } });
  assert.deepEqual([q.p, q.pc], [4.25, 4.2]);
  assert.throws(() => quoteFromChart('X', { chart: { result: null, error: { description: 'No data found' } } }), /No data found/);
  const d = dailyFromChart({ chart: { result: [{ meta: { gmtoffset: 19800, currency: 'INR', instrumentType: 'EQUITY', longName: 'Reliance' }, timestamp: [1764000000, 1764086400], indicators: { quote: [{ open: [1, 2], high: [1, 2], low: [1, 2], close: [1, 2], volume: [10, null] }] } }] } });
  assert.equal(d.bars.length, 2);
  assert.equal(d.bars[1][5], 0);
  assert.equal(d.meta.name, 'Reliance');
});

test('terminal: live hub refreshes in batches, switches to single symbols, streams changes', async () => {
  _resetYahoo(); hub._resetHub();
  let calls = 0, mode = 'spark';
  hub._setFetch(async (url) => {
    calls++;
    if (url.includes('/spark')) return mode === 'spark' ? ok(Object.fromEntries(new URL(url).searchParams.get('symbols').split(',').map((s) => [s, { symbol: s, timestamp: [1], close: [10 + calls], chartPreviousClose: 10 }]))) : { ok: false, status: 404, json: async () => ({}) };
    if (url.includes('/chart/')) { const s = decodeURIComponent(url.split('/chart/')[1].split('?')[0]); return ok({ chart: { result: [{ meta: { regularMarketPrice: 50, chartPreviousClose: 49, regularMarketTime: 1 }, timestamp: [1], indicators: { quote: [{ close: [50] }] } }] } }); }
    return ok('<rss></rss>');
  });
  // a fake subscriber collects what is streamed
  const written = [];
  const res = { status() { return this; }, setHeader() {}, flushHeaders() {}, write: (x) => written.push(x) };
  const req = { on: (ev, f) => { req.close = f; } };
  hub.subscribe(req, res);
  assert.match(written.join(''), /event: hello/);
  await new Promise((r) => setTimeout(r, 50));
  const changed = await hub.step();
  assert.ok(changed.length >= 10);
  assert.match(written.join(''), /event: quotes/);
  // batch endpoint goes away: after 3 failures the hub switches to per-symbol requests
  mode = 'gone';
  for (let i = 0; i < 3; i++) await hub.step();
  assert.equal(hub.status().mode, 'single');
  const single = await hub.step();
  assert.equal(single.length > 0, true);
  assert.equal(single[0].p, 50);
  req.close(); // last viewer leaves: polling stops
  assert.equal(hub.status().clients, 0);
  hub._resetHub();
});

test('terminal: headlines are de-duplicated and only new ones are pushed', async () => {
  hub._resetHub();
  const now = new Date().toUTCString();
  hub._setFetch(async () => ok(`<rss><item><title>Fed holds rates</title><link>https://a.com/1</link><pubDate>${now}</pubDate></item></rss>`));
  const first = await hub.pollNews();
  assert.equal(first.length, 1); // same headline from every feed counted once
  const again = await hub.pollNews();
  assert.equal(again.length, 0);
  hub._resetHub();
});

test('terminal: SEC quarters from year-to-date filings, ratios inputs, filings list', () => {
  // cash flow reported year to date: Q1, H1, 9M, FY
  const ytd = [
    { start: '2025-01-01', end: '2025-03-31', val: 10 }, { start: '2025-01-01', end: '2025-06-30', val: 25 },
    { start: '2025-01-01', end: '2025-09-30', val: 45 }, { start: '2025-01-01', end: '2025-12-31', val: 70 },
  ];
  assert.deepEqual(quarterize(ytd).map((q) => [q.end, q.val]), [['2025-03-31', 10], ['2025-06-30', 15], ['2025-09-30', 20], ['2025-12-31', 25]]);
  const f = (tag, rows, unit = 'USD') => ({ [tag]: { units: { [unit]: rows.map(([start, end, val, form = '10-Q', filed = '2026-01-01']) => ({ start, end, val, form, filed })) } } });
  const doc = { cik: 1, entityName: 'Sample Co', facts: { 'us-gaap': {
    ...f('Revenues', [['2025-01-01', '2025-03-31', 100], ['2025-04-01', '2025-06-30', 110], ['2025-07-01', '2025-09-30', 120], ['2025-01-01', '2025-12-31', 460, '10-K']]),
    ...f('NetIncomeLoss', [['2025-01-01', '2025-03-31', 10], ['2025-04-01', '2025-06-30', 11], ['2025-07-01', '2025-09-30', 12], ['2025-01-01', '2025-12-31', 50, '10-K']]),
    ...f('Assets', [[undefined, '2025-12-31', 1000, '10-K']]),
  }, dei: { EntityCommonStockSharesOutstanding: { units: { shares: [{ end: '2026-01-20', val: 500 }] } } } } };
  const r = reduceFacts(doc);
  assert.deepEqual(r.quarters.map((q) => [q.end, q.revenue, q.netIncome]), [['2025-03-31', 100, 10], ['2025-06-30', 110, 11], ['2025-09-30', 120, 12], ['2025-12-31', 130, 17]]);
  assert.equal(r.balance[0].assets, 1000);
  assert.equal(r.shares, 500);
  const fl = recentFilings({ filings: { recent: { form: ['4', '10-Q', '8-K'], filingDate: [new Date().toISOString().slice(0, 10), '2026-10-30', '2026-10-01'], accessionNumber: ['0001-26-1', '0001-26-2', '0001-26-3'], primaryDocument: ['a.xml', 'q.htm', 'k.htm'], reportDate: ['', '2026-09-30', ''] } } }, '0000000001');
  assert.equal(fl.insider90, 1);
  assert.equal(fl.filings[0].url, 'https://www.sec.gov/Archives/edgar/data/1/0001262/q.htm');
  assert.equal(fl.filings.length, 2); // Form 4s are counted, not listed
});

test('terminal: breadth from a basket and Treasury auctions', () => {
  const mk = (f) => Array.from({ length: 300 }, (_, i) => [new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10), f(i)]);
  const up = mk((i) => 100 + i), down = mk((i) => 400 - i);
  const b = breadthFrom([up, down, up], 50);
  const last = b.at(-1);
  assert.deepEqual([last.adv, last.dec, last.pct50, last.pct200, last.nh, last.nl], [2, 1, (2 / 3) * 100, (2 / 3) * 100, 2, 1]);
  assert.equal(b.length, 50);
  assert.equal(b.at(-1).adLine - b.at(-2).adLine, 1);
  // with names: who made the new highs and lows
  const named = breadthFrom([up, down, up], 50, ['AAA', 'BBB', 'CCC']).at(-1);
  assert.deepEqual([named.hiS, named.loS], [['AAA', 'CCC'], ['BBB']]);
  assert.equal(last.hiS, undefined); // not sent when no names are given
  const L = breadthLatest([up, down], ['AAA', 'BBB']);
  assert.equal(L[0].s, 'AAA'); assert.equal(L[0].a50, true); assert.equal(L[0].nh, true); assert.equal(L[1].nl, true); assert.equal(L[1].a200, false);
  assert.ok(Math.abs(L[0].chp - (399 / 398 - 1) * 100) < 1e-9);
  const a = parseAuctions([{ securityType: 'Note', securityTerm: '10-Year', auctionDate: '2026-11-10T00:00:00', highYield: '4.125', bidToCoverRatio: '2.51', offeringAmount: '42000000000' }, { foo: 1 }]);
  assert.deepEqual(a, [{ type: 'Note', term: '10-Year', date: '2026-11-10', issue: '', cusip: undefined, highYield: 4.125, bidToCover: 2.51, amount: 42000000000, indirect: null, total: null, tips: false }]);
});

test('terminal: constituents stream without sparklines; candles endpoint validates and parses', async () => {
  const { US_STOCKS, IN_STOCKS } = await import('../src/lib/terminal/universe.js');
  assert.ok(US_STOCKS.length >= 250, String(US_STOCKS.length));
  assert.ok(IN_STOCKS.length >= 100, String(IN_STOCKS.length));
  assert.equal(new Set(US_STOCKS.map((x) => x[0])).size, US_STOCKS.length); // no duplicates
  assert.deepEqual(US_STOCKS.find((x) => x[0] === 'PSX'), ['PSX', 'Phillips 66', 'Energy', 55]); // names ending in capitals parse
  assert.ok(US_STOCKS.every(([s, n, sec, cap]) => s && n && sec && cap > 0));
  assert.ok(IN_STOCKS.every(([s]) => s.endsWith('.NS')));
  _resetYahoo(); hub._resetHub();
  hub._setFetch(async (url) => (url.includes('/spark') ? ok(Object.fromEntries(new URL(url).searchParams.get('symbols').split(',').map((s) => [s, { symbol: s, timestamp: [1, 2], close: [10, 11], chartPreviousClose: 10 }]))) : ok('<rss></rss>')));
  assert.ok(hub.LIVE_SYMBOLS.includes('AAPL') && hub.LIVE_SYMBOLS.includes('RELIANCE.NS') && hub.LIVE_SYMBOLS.includes('^BVSP'));
  let got = [];
  for (let i = 0; i < 30 && !got.some((q) => q.s === 'AAPL'); i++) got = got.concat(await hub.step());
  const aapl = got.find((q) => q.s === 'AAPL'), spx = hub.snapshot().quotes.find((q) => q.s === '^GSPC');
  assert.equal(aapl.n, 'Apple');
  assert.equal(aapl.spark, undefined);
  assert.equal(spx.spark.length, 2);
  assert.equal(aapl.g, 'US stocks');
  assert.equal(aapl.sec, 'Technology');
  assert.equal(spx.g, 'US');
  assert.equal(spx.sec, undefined);
  hub._resetHub();
  const { bars, _setFetch, _resetData } = await import('../src/lib/terminal/data.js');
  _resetData();
  await assert.rejects(bars('AAPL', '5m'), /interval must be/);
  await assert.rejects(bars('A A', '1d'), /valid symbol/);
  _setFetch(async () => ok({ chart: { result: [{ meta: { regularMarketPrice: 5 }, timestamp: Array.from({ length: 10 }, (_, i) => 1764000000 + i * 900), indicators: { quote: [{ open: Array(10).fill(1), high: Array(10).fill(2), low: Array(10).fill(0.5), close: Array(10).fill(1.5), volume: Array(10).fill(100) }] } }] } }));
  const b = await bars('AAPL', '15m');
  assert.equal(b.bars.length, 10);
  assert.equal(b.bars[0][0], 1764000000000);
  _resetData();
});

test('terminal: four-hour candles are built per trading day from hourly ones', async () => {
  const { to4h } = await import('../src/lib/terminal/data.js');
  // a stock day 09:30-16:00 New York (UTC-5): 7 hourly bars -> 2 four-hour bars (4 + 3); next day starts a new block
  const day = (d0) => Array.from({ length: 7 }, (_, k) => [d0 + k * 3600e3, 10 + k, 11 + k, 9 + k, 10.5 + k, 100]);
  const t0 = Date.UTC(2026, 10, 23, 14, 30), t1 = Date.UTC(2026, 10, 24, 14, 30);
  const out = to4h([...day(t0), ...day(t1)], -5 * 3600);
  assert.equal(out.length, 4);
  assert.deepEqual(out[0], [t0, 10, 14, 9, 13.5, 400]);
  assert.deepEqual(out[1], [t0 + 4 * 3600e3, 14, 17, 13, 16.5, 300]);
  assert.equal(out[2][0], t1);
  // 24-hour market: blocks of four from the day's first bar
  const fx = Array.from({ length: 24 }, (_, k) => [Date.UTC(2026, 10, 23, k), 1, 2, 0.5, 1.5, 0]);
  assert.equal(to4h(fx, 0).length, 6);
});

test('terminal: daily closes from a batch spark response', () => {
  const ts = [Date.UTC(2026, 10, 24, 14, 30) / 1000, Date.UTC(2026, 10, 25, 14, 30) / 1000];
  const m = closesFromSpark({ AAPL: { symbol: 'AAPL', timestamp: ts, close: [270, null] }, MSFT: { timestamp: ts, close: [500, 505] } });
  assert.deepEqual(m.get('AAPL'), [['2026-11-24', 270]]);
  assert.deepEqual(m.get('MSFT'), [['2026-11-24', 500], ['2026-11-25', 505]]);
  const v7 = closesFromSpark({ spark: { result: [{ symbol: 'RELIANCE.NS', response: [{ timestamp: ts, indicators: { quote: [{ close: [1500, 1510] }] } }] }] } });
  assert.equal(v7.get('RELIANCE.NS').length, 2);
});

test('terminal: currency strength from the USD pairs', async () => {
  const { currencyStrength, fxDayStart, parseSearch } = await import('../src/lib/terminal/data.js');
  const h = 3600e3, roll = Date.UTC(2026, 10, 30, 22); // 17:00 New York on 30 Nov = 03:30 IST on 1 Dec
  const bar = (t, v) => [t, v, v, v, v, 0];
  const flat = (v, ts) => ts.map((t) => bar(t, v));
  // day 1: two bars before the roll; day 2: two bars after it
  const ts = [roll - 2 * h, roll - h, roll, roll + h];
  const eur = [bar(roll - 3 * h, 1.1), bar(roll - 2 * h, 1.1), bar(roll - h, 1.111), bar(roll, 1.111), bar(roll + h, 1.1)];
  const others = { 'GBPUSD=X': 1.3, 'AUDUSD=X': 0.65, 'NZDUSD=X': 0.58, 'USDJPY=X': 155, 'USDCHF=X': 0.8, 'USDCAD=X': 1.4 };
  const pairs = { 'EURUSD=X': eur, ...Object.fromEntries(Object.entries(others).map(([k, v]) => [k, flat(v, [roll - 3 * h, ...ts])])) };
  const r = currencyStrength(pairs, roll - 2 * h, roll + 10 * h);
  assert.equal(r.unit, 'pts');
  assert.deepEqual(r.days, [Date.UTC(2026, 10, 29, 22), roll]);
  assert.deepEqual(r.breaks, [0, 3]); // each day starts with a zero point
  assert.deepEqual(r.t, [roll - 2 * h, roll - h, roll, roll, roll + h, roll + 2 * h]);
  const up = Math.log(1.111 / 1.1) * 1e4; // EUR +1%: ≈ 99.5 points against each of the other seven
  assert.ok(Math.abs(r.series.EUR[2] - up) < 1e-2, String(r.series.EUR[2])); // day 1 ends up
  for (const c of Object.keys(r.series)) assert.equal(r.series[c][3], 0); // the roll resets everyone to 0
  assert.ok(Math.abs(r.series.EUR[4]) < 1e-9); // flat first bar of day 2
  assert.ok(Math.abs(r.last.EUR + Math.log(1.111 / 1.1) * 1e4) < 1e-2); // day 2 only counts day 2's fall
  assert.ok(Math.abs(r.last.USD - up / 7) < 1e-2);
  assert.ok(Math.abs(r.mom1h.EUR - r.last.EUR) < 1e-9); // last hour never reaches back past the roll
  // FX day starts 17:00 New York: 22:00 UTC in winter, 21:00 UTC in summer
  assert.equal(new Date(fxDayStart(Date.UTC(2026, 11, 1, 9, 30))).toISOString(), '2026-11-30T22:00:00.000Z');
  assert.equal(new Date(fxDayStart(Date.UTC(2026, 6, 1, 9, 30))).toISOString(), '2026-06-30T21:00:00.000Z');
  assert.equal(new Date(fxDayStart(Date.UTC(2026, 11, 1, 22, 30))).toISOString(), '2026-12-01T22:00:00.000Z');
  // search results keep tradable types only
  const sr = parseSearch({ quotes: [{ symbol: 'TATASTEEL.NS', shortname: 'TATA STEEL', exchDisp: 'NSE', quoteType: 'EQUITY' }, { symbol: 'X', quoteType: 'OPTION' }, { symbol: 'GC=F', shortname: 'Gold', quoteType: 'FUTURE', exchDisp: 'COMEX' }] });
  assert.deepEqual(sr.map((x) => [x.s, x.type]), [['TATASTEEL.NS', 'Stock'], ['GC=F', 'Futures']]);
});
