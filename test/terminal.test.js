import test from 'node:test';
import assert from 'node:assert/strict';
import { quotesFromSpark, quoteFromChart, dailyFromChart, _resetYahoo } from '../src/lib/terminal/yahoo.js';
import * as hub from '../src/lib/terminal/hub.js';
import { quarterize, reduceFacts, recentFilings } from '../src/lib/terminal/sec.js';
import { breadthFrom, parseAuctions } from '../src/lib/terminal/data.js';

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
  const a = parseAuctions([{ securityType: 'Note', securityTerm: '10-Year', auctionDate: '2026-11-10T00:00:00', highYield: '4.125', bidToCoverRatio: '2.51', offeringAmount: '42000000000' }, { foo: 1 }]);
  assert.deepEqual(a, [{ type: 'Note', term: '10-Year', date: '2026-11-10', issue: '', cusip: undefined, highYield: 4.125, bidToCover: 2.51, amount: 42000000000, indirect: null, total: null, tips: false }]);
});

test('terminal: constituents stream without sparklines; candles endpoint validates and parses', async () => {
  const { US_STOCKS, IN_STOCKS } = await import('../src/lib/terminal/universe.js');
  assert.equal(US_STOCKS.length, 98);
  assert.equal(IN_STOCKS.length, 50);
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
