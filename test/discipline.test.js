// Indian trades, to-dos, monk mode, learning log and the Gemini food/review endpoints. No database needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const { roles } = await import('../src/middleware/auth.js');
const { tradeInput } = await import('../src/routes/trades.js');
const { _setFetch, tidyFood, tidyReview } = await import('../src/lib/gemini.js');
const app = createApp();
const ACCESS = { '64b000000000000000000011': { role: 'admin' }, '64b000000000000000000012': { role: 'user' } };
roles.lookup = async (id) => ACCESS[id] || null;
const admin = `Bearer ${jwt.sign({ sub: '64b000000000000000000011', u: 'ak' }, config.jwtSecret)}`;
const user = `Bearer ${jwt.sign({ sub: '64b000000000000000000012', u: 'friend' }, config.jwtSecret)}`;
const as = (m, p, who = admin) => request(app)[m](p).set('Authorization', who);

test('Indian trades need segment details and valid fields', () => {
  const base = { date: '2026-12-09', symbol: 'NIFTY', pnl: -1200 };
  assert.equal(tradeInput.safeParse({ ...base, market: 'IN' }).success, false);
  assert.equal(tradeInput.safeParse({ ...base, market: 'IN', india: { segment: 'options', optionType: 'XX' } }).success, false);
  const ok = tradeInput.safeParse({ ...base, market: 'IN', india: { segment: 'options', product: 'NRML', underlying: 'nifty', expiry: '2026-12-16', strike: 24500, optionType: 'CE', lots: 2, lotSize: 65, qty: 130 } });
  assert.equal(ok.success, true);
  assert.equal(ok.data.india.underlying, 'NIFTY');
  assert.equal(tradeInput.safeParse({ ...base, market: 'IN', noTrade: true }).success, true);
  assert.equal(tradeInput.safeParse(base).success, true); // the usual USD journal is unchanged
});

test('new lifestyle routes are admin-only and validate input', async () => {
  for (const p of ['/api/me/life/todos', '/api/me/life/challenges', '/api/me/life/learn']) {
    assert.equal((await request(app).get(p)).status, 401, p);
    assert.equal((await as('get', p, user)).status, 403, p);
  }
  assert.equal((await as('post', '/api/me/life/todos').send({ title: '' })).status, 400);
  assert.equal((await as('post', '/api/me/life/todos').send({ title: 'Backtest', time: '25:00' })).status, 400);
  assert.equal((await as('post', '/api/me/life/todos').send({ title: 'Backtest', repeat: 'hourly' })).status, 400);
  assert.equal((await as('post', '/api/me/life/challenges').send({ days: 45, start: '2026-12-09', rules: [{ id: 'a', label: 'Wake 5am' }] })).status, 400);
  assert.equal((await as('post', '/api/me/life/challenges').send({ days: 30, start: '2026-12-09', rules: [] })).status, 400);
  assert.equal((await as('put', '/api/me/life/challenges/nope/days/2026-12-09').send({ kept: [] })).status, 404);
  assert.equal((await as('put', '/api/me/life/challenges/64b000000000000000000099/days/today').send({ kept: [] })).status, 400);
  assert.equal((await as('post', '/api/me/life/learn').send({ date: '2026-12-09', minutes: 0 })).status, 400);
  assert.equal((await as('put', '/api/me/life/days/2026-12-09').send({ foods: [{ name: 'Dosa', kcal: -5 }] })).status, 400);
});

test('food AI: needs text or a photo, and a key', async () => {
  const keep = config.geminiKey;
  config.geminiKey = '';
  assert.equal((await as('post', '/api/me/life/food-ai').send({})).status, 400);
  assert.equal((await as('post', '/api/me/life/food-ai').send({ text: '2 idli' })).status, 503);
  config.geminiKey = keep;
});

test('food AI: Gemini answer is cleaned into safe numbers', async () => {
  const keep = config.geminiKey;
  config.geminiKey = 'test-key';
  let sent;
  _setFetch(async (url, opts) => {
    sent = { url, opts };
    const text = '```json\n{"items":[{"name":"Masala dosa","qty":"1 plate","meal":"breakfast","kcal":420.44,"protein":9,"carbs":60,"fat":"16"},{"name":"x","kcal":-3}],"note":"Assumed ghee"}\n```';
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  });
  const r = await as('post', '/api/me/life/food-ai').send({ text: '1 masala dosa and chutney', meal: 'breakfast' });
  assert.equal(r.status, 200);
  assert.equal(r.body.items.length, 2);
  assert.equal(r.body.items[0].kcal, 420.4);
  assert.equal(r.body.items[0].fat, 16);
  assert.equal(r.body.items[1].kcal, 0);
  assert.equal(r.body.items[0].src, 'ai');
  assert.match(sent.url, /models\/gemini-[\w.-]+:generateContent$/);
  assert.equal(sent.opts.headers['x-goog-api-key'], 'test-key');
  // A photo goes up as inline data
  await as('post', '/api/me/life/food-ai').send({ image: 'data:image/jpeg;base64,AAAA' });
  assert.equal(JSON.parse(sent.opts.body).contents[0].parts[1].inlineData.mimeType, 'image/jpeg');
  assert.equal((await as('post', '/api/me/life/food-ai').send({ image: 'http://example.com/a.jpg' })).status, 400);
  // Gemini errors come back as a readable message
  _setFetch(async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'quota' } }) }));
  const q = await as('post', '/api/me/life/food-ai').send({ text: 'rice' });
  assert.equal(q.status, 429);
  assert.match(q.body.error, /quota/);
  _setFetch(null);
  config.geminiKey = keep;
});

test('tidy helpers cap and trim', () => {
  const f = tidyFood({ items: Array.from({ length: 30 }, () => ({ name: 'a'.repeat(200), kcal: 99999 })) }, 'dinner');
  assert.equal(f.items.length, 20);
  assert.equal(f.items[0].name.length, 80);
  assert.equal(f.items[0].kcal, 5000);
  assert.equal(f.items[0].meal, 'dinner');
  const r = tidyReview({ headline: 'Good', wins: ['a', 'b', 'c', 'd'], fixes: 'nope', tomorrow: [''] });
  assert.deepEqual(r, { headline: 'Good', wins: ['a', 'b', 'c'], fixes: [], tomorrow: [] });
});

test('Gemini: finds another Flash model when the set one is gone or has no free quota', async () => {
  const { _resetModel, aiStatus } = await import('../src/lib/gemini.js');
  const keep = config.geminiKey;
  config.geminiKey = 'k';
  _resetModel();
  const calls = [];
  const ok = (text) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });
  _setFetch(async (url) => {
    calls.push(url.replace('https://generativelanguage.googleapis.com/v1beta/', ''));
    if (url.includes('/models?')) return { ok: true, status: 200, json: async () => ({ models: [
      { name: 'models/gemini-9.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9.1-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9.0-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9.1-flash-image', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/text-embedding-9', supportedGenerationMethods: ['embedContent'] },
    ] }) };
    if (url.includes('gemini-flash-latest')) return { ok: false, status: 404, json: async () => ({ error: { message: 'models/gemini-flash-latest is not found' } }) };
    if (url.includes('gemini-9.1-flash:')) return { ok: false, status: 429, json: async () => ({ error: { message: 'Quota exceeded, limit: 0', status: 'RESOURCE_EXHAUSTED' } }) };
    if (url.includes('gemini-9.0-flash:')) return ok('{"ok":true}');
    throw new Error('unexpected ' + url);
  });
  const s = await aiStatus();
  assert.equal(s.ok, true);
  assert.equal(s.model, 'gemini-9.0-flash');
  assert.ok(calls.some((c) => c.startsWith('models?')));
  // Next call goes straight to the model that worked
  calls.length = 0;
  await aiStatus();
  assert.deepEqual(calls, ['models/gemini-9.0-flash:generateContent']);
  // A bad key is explained in plain words
  _resetModel();
  _setFetch(async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'API key not valid. Please pass a valid API key.' } }) }));
  const bad = await aiStatus();
  assert.equal(bad.ok, false);
  assert.match(bad.error, /not valid/);
  config.geminiKey = '';
  assert.match((await aiStatus()).error, /GEMINI_API_KEY/);
  _setFetch(null); _resetModel();
  config.geminiKey = keep;
});

test('account settings keep the new keys (page toggles, guard, broker, notify, profile)', async () => {
  const { User } = await import('../src/models/User.js');
  const u = new User({ username: 'ak', passwordHash: 'x', settings: {
    hiddenPages: ['news'], home: { order: ['news'] }, india: { broker: { perOrder: 20 } }, learnGoal: 90,
    notify: { morning: '08:30' }, tagline: 'Gold scalper', avatar: 'data:image/jpeg;base64,AA',
    guardrails: { enabled: true, lock: false, inLossLimit: 5000, inMaxTrades: 3, maxLossStreak: 3, cooldownMin: 45 },
  } });
  const s = u.toObject().settings;
  assert.deepEqual(s.hiddenPages, ['news']);
  assert.equal(s.learnGoal, 90);
  assert.equal(s.india.broker.perOrder, 20);
  assert.equal(s.notify.morning, '08:30');
  assert.equal(s.tagline, 'Gold scalper');
  assert.deepEqual({ ...s.guardrails }, { enabled: true, dailyLossLimit: 0, maxTradesPerDay: 0, lock: false, inLossLimit: 5000, inMaxTrades: 3, maxLossStreak: 3, cooldownMin: 45 });
});
