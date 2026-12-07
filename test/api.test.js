// Runs without a database: covers routing, auth guards and validation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const app = createApp();
const token = jwt.sign({ sub: '64b000000000000000000001', u: 'tester' }, config.jwtSecret); // admin
const userToken = jwt.sign({ sub: '64b000000000000000000002', u: 'friend' }, config.jwtSecret); // normal user
// No database in these tests: roles come from this stub
const { roles } = await import('../src/middleware/auth.js');
const ACCESS = {
  '64b000000000000000000001': { role: 'admin' }, // admin with full access (no list saved)
  '64b000000000000000000002': { role: 'user' },
  '64b000000000000000000003': { role: 'admin', perms: ['terminal:GLOBE', 'terminal:MON', 'notes'] }, // limited admin
  '64b000000000000000000004': { role: 'superadmin' },
};
roles.lookup = async (id) => ACCESS[id] || null;
const limitedToken = jwt.sign({ sub: '64b000000000000000000003', u: 'helper' }, config.jwtSecret);
const superToken = jwt.sign({ sub: '64b000000000000000000004', u: 'hari1234' }, config.jwtSecret);

test('health + firms', async () => {
  assert.equal((await request(app).get('/api/health')).body.ok, true);
  const f = await request(app).get('/api/firms');
  assert.ok(f.body.firms.length >= 10);
});

test('protected routes need a token', async () => {
  for (const p of ['/api/trades', '/api/accounts', '/api/plans/2026-11-21', '/api/auth/me']) {
    assert.equal((await request(app).get(p)).status, 401, p);
  }
  assert.equal((await request(app).get('/api/trades').set('Authorization', 'Bearer junk')).status, 401);
});

test('register validates username and password', async () => {
  const a = await request(app).post('/api/auth/register').send({ username: 'a', password: 'secret1' });
  assert.equal(a.status, 400);
  const b = await request(app).post('/api/auth/register').send({ username: 'hari', password: '123' });
  assert.equal(b.status, 400);
  assert.match(b.body.error, /password/);
});

test('trade input is validated before touching the db', async () => {
  const r = await request(app).post('/api/trades').set('Authorization', `Bearer ${token}`).send({ date: '21/11/2026' });
  assert.equal(r.status, 400);
  const r2 = await request(app).post('/api/trades').set('Authorization', `Bearer ${token}`).send({ date: '2026-11-21', direction: 'up' });
  assert.equal(r2.status, 400);
});

test('unknown route is 404 json', async () => {
  const r = await request(app).get('/api/nope');
  assert.equal(r.status, 404);
  assert.equal(r.body.error, 'Not found');
});

test('notes and quiz are protected and validated', async () => {
  assert.equal((await request(app).get('/api/notes')).status, 401);
  assert.equal((await request(app).get('/api/quiz')).status, 401);
  const bad = await request(app).post('/api/notes').set('Authorization', `Bearer ${token}`).send({ title: '' });
  assert.equal(bad.status, 400);
  const badq = await request(app).post('/api/quiz').set('Authorization', `Bearer ${token}`).send({ score: 3 });
  assert.equal(badq.status, 400);
});

test('market routes are protected and validated', async () => {
  for (const p of ['/api/options/history?key=NIFTY&expiry=2026-11-25', '/api/options/ticks?key=NIFTY&expiry=2026-11-25', '/api/options/live?key=NIFTY&expiry=2026-11-25', '/api/options/recorders', '/api/options/strike-series?key=NIFTY&expiry=2026-11-25&strikes=1', '/api/stocks/scan', '/api/watchlist']) {
    assert.equal((await request(app).get(p)).status, 401, p);
  }
  assert.equal((await request(app).post('/api/options/chain').send({})).status, 401);
  const bad = await request(app).post('/api/options/chain').set('Authorization', `Bearer ${token}`).send({ cookie: 'access_token=x; y=z', underlying: 'NIFTY', expiry: 'tomorrow' });
  assert.equal(bad.status, 400);
  assert.equal((await request(app).put('/api/options/recorders').send({})).status, 401);
  const badRec = await request(app).put('/api/options/recorders').set('Authorization', `Bearer ${token}`).send({ underlying: 'NIFTY', expiry: 'soon' });
  assert.equal(badRec.status, 400);
});

test('roles: normal users are kept out of admin-only areas', async () => {
  const asUser = (m, p) => request(app)[m](p).set('Authorization', `Bearer ${userToken}`);
  for (const p of ['/api/me/money/entries', '/api/me/money/emis', '/api/me/props/purchases', '/api/me/props/payouts', '/api/me/life/days', '/api/admin/users', '/api/notes', '/api/quiz', '/api/options/recorders', '/api/stocks/scan', '/api/watchlist', '/api/markets/goldbach?symbol=XAUUSD', '/api/markets/bars?symbol=XAUUSD', '/api/markets/macro', '/api/terminal/snapshot', '/api/terminal/stream', '/api/terminal/macro', '/api/terminal/equity?symbol=AAPL']) {
    const r = await asUser('get', p);
    assert.equal(r.status, 403, p);
    assert.match(r.body.error, /admins only/);
  }
  assert.equal((await asUser('post', '/api/options/chain').send({})).status, 403);
  assert.equal((await asUser('patch', '/api/admin/users/64b000000000000000000001/role').send({ role: 'user' })).status, 403);
  // Only the super admin changes roles (then hits validation)
  assert.equal((await request(app).patch('/api/admin/users/64b000000000000000000002/role').set('Authorization', `Bearer ${token}`).send({ role: 'admin' })).status, 403);
  const a = await request(app).patch('/api/admin/users/64b000000000000000000002/access').set('Authorization', `Bearer ${superToken}`).send({ role: 'boss' });
  assert.equal(a.status, 400);
  // Signed-out still gets 401
  assert.equal((await request(app).get('/api/admin/users')).status, 401);
});

test('personal tracking validates input (admin)', async () => {
  const as = (m, p) => request(app)[m](p).set('Authorization', `Bearer ${token}`);
  assert.equal((await as('post', '/api/me/money/entries').send({ kind: 'expense', date: '23-11-2026', amount: 100 })).status, 400);
  assert.equal((await as('post', '/api/me/money/entries').send({ kind: 'gift', date: '2026-11-23', amount: 100 })).status, 400);
  assert.equal((await as('post', '/api/me/money/emis').send({ name: 'Bike', amount: 3000, start: '2026-01', months: 0 })).status, 400);
  assert.equal((await as('post', '/api/me/props/payouts').send({ date: '2026-10-22', firm: 'FundingPips', gross: 503 })).status, 400);
  assert.equal((await as('put', '/api/me/life/days/yesterday').send({})).status, 400);
  assert.equal((await as('put', '/api/me/life/days/2026-11-23').send({ sleep: 'lots' })).status, 400);
  assert.equal((await as('post', '/api/me/money/holdings').send({ kind: 'loan', name: 'Car', principal: 500000, rate: 250, start: '2026-01-01' })).status, 400);
  assert.equal((await as('post', '/api/me/money/holdings').send({ kind: 'stock', name: 'X', principal: 1, rate: 1, start: '2026-01-01' })).status, 400);
});

test('permissions: each admin opens only the sections they were given', async () => {
  const as = (t, m, p) => request(app)[m](p).set('Authorization', `Bearer ${t}`);
  // limited admin: Notes and two Terminal screens
  for (const p of ['/api/me/money/entries', '/api/me/props/payouts', '/api/me/life/days', '/api/quiz', '/api/options/recorders', '/api/stocks/scan', '/api/markets/goldbach?symbol=XAUUSD', '/api/terminal/equity?symbol=AAPL', '/api/terminal/cot', '/api/terminal/breadth', '/api/admin/users', '/api/admin/users/64b000000000000000000002', '/api/admin/access/catalog', '/api/admin/review-copies']) {
    const r = await as(limitedToken, 'get', p);
    assert.equal(r.status, 403, p);
    assert.match(r.body.error, /access|super admin/);
  }
  assert.notEqual((await as(limitedToken, 'post', '/api/notes').send({ title: '' })).status, 403); // has Notes (fails validation instead)
  assert.equal((await as(limitedToken, 'get', '/api/terminal/status')).status, 200); // has some Terminal screens
  assert.notEqual((await as(limitedToken, 'get', '/api/terminal/calendar')).status, 403); // the market monitor uses the calendar
  // full admin is not the super admin
  for (const p of ['/api/admin/access/catalog', '/api/admin/review-copies']) assert.equal((await as(token, 'get', p)).status, 403, p);
  assert.equal((await as(token, 'post', '/api/me/props/import-review')).status, 403);
  const copy = await as(token, 'post', '/api/me/props/import').send({ payouts: [{ date: '2026-10-22', firm: 'X', gross: 10, net: 10, src: 'Funded Account Payout vs Purchase Review, Oct 2026' }] });
  assert.equal(copy.status, 403);
  // super admin sees the catalogue of sections
  const cat = await as(superToken, 'get', '/api/admin/access/catalog');
  assert.equal(cat.status, 200);
  assert.ok(cat.body.terminal.includes('GLOBE') && cat.body.journal.some(([k]) => k === 'payouts'));
  assert.ok(cat.body.levels.find((l) => l.key === 'terminal').perms.every((p) => p.startsWith('terminal:')));
});

test('permissions: allows() rules', async () => {
  const { allows, cleanPerms } = await import('../src/lib/permissions.js');
  assert.equal(allows('superadmin', [], 'money'), true);
  assert.equal(allows('admin', undefined, 'money'), true);
  assert.equal(allows('admin', ['notes'], 'money'), false);
  assert.equal(allows('user', undefined, 'notes'), false);
  assert.deepEqual(cleanPerms(['notes', 'notes', 'hack', 'terminal:EQ']), ['notes', 'terminal:EQ']);
});

test('super admin review sync: adds new statement rows and fixes corrected ones in place', async () => {
  const { PropPurchase, PropPayout } = await import('../src/models/Personal.js');
  const { REVIEW_PURCHASES, REVIEW_PAYOUTS } = await import('../src/data/payoutReview.js');
  const as = (t, m, p) => request(app)[m](p).set('Authorization', `Bearer ${t}`);
  // An in-memory store standing in for MongoDB, holding what the earlier (Oct 2026) import saved
  const buys = REVIEW_PURCHASES.filter((p) => p.date < '2026-10-02').map(({ was, ...p }) => ({ ...p, ...(was || {}), user: 'me' }))
    .concat(REVIEW_PURCHASES.filter((p) => p.was).map(({ was, ...p }) => ({ ...p, ...was, user: 'me' }))) // the two October rows, as first saved
    .filter((p, i, a) => a.findIndex((x) => x === p) === i);
  const pays = REVIEW_PAYOUTS.filter((p) => p.was).map(({ was, ...p }) => ({ ...p, ...was, user: 'me' })); // payouts as first saved
  const saved = { buys: buys.filter((p) => !REVIEW_PURCHASES.some((r) => r.was && r.date === p.date && r.firm === p.firm)), pays };
  const orig = { f: PropPurchase.find, o: PropPurchase.findOne, u: PropPurchase.updateOne, i: PropPurchase.insertMany, pf: PropPayout.find, po: PropPayout.findOne, pu: PropPayout.updateOne, pi: PropPayout.insertMany };
  PropPurchase.find = () => ({ lean: async () => saved.buys });
  const stub = (list, amt) => ({
    findOne: (q) => ({ lean: async () => list().find((p) => p.firm === q.firm && p.date === q.date && p[amt] === q[amt]) || null }),
    updateOne: async (q, { $set }) => { Object.assign(q._id, $set); }, // _id is the row itself in this stub
  });
  const sb = stub(() => saved.buys, 'fee'), sp = stub(() => saved.pays, 'net');
  PropPurchase.findOne = (q) => ({ lean: async () => { const x = await sb.findOne(q).lean(); return x && Object.assign(x, { _id: x }) && x; } });
  PropPurchase.updateOne = sb.updateOne;
  PropPurchase.insertMany = async (xs) => { saved.buys.push(...xs); return xs; };
  PropPayout.find = () => ({ lean: async () => saved.pays });
  PropPayout.findOne = (q) => ({ lean: async () => { const x = await sp.findOne(q).lean(); return x && Object.assign(x, { _id: x }) && x; } });
  PropPayout.updateOne = sp.updateOne;
  PropPayout.insertMany = async (xs) => { saved.pays.push(...xs); return xs; };
  try {
    const before = saved.buys.length;
    const r1 = await as(superToken, 'post', '/api/me/props/import-review');
    assert.equal(r1.status, 200);
    assert.equal(r1.body.updated, 2 + REVIEW_PAYOUTS.filter((p) => p.was).length); // October purchases + payouts corrected in place
    assert.equal(r1.body.payouts, 1); // the new Nov payout
    assert.equal(saved.pays.length, REVIEW_PAYOUTS.length);
    assert.ok(saved.pays.every((p) => !('was' in p)) && saved.pays.find((p) => p.date === '2026-10-13').charges.rise === 10);
    assert.ok(!saved.pays.some((p) => p.date === '2026-05-15'));
    assert.equal(saved.buys.length, REVIEW_PURCHASES.length); // nothing doubled
    assert.equal(r1.body.purchases, REVIEW_PURCHASES.length - before);
    assert.ok(!saved.buys.some((p) => p.date === '2026-10-01'));
    assert.ok(saved.buys.some((p) => p.date === '2026-10-14' && p.fee === 76 && p.status === 'breached'));
    const r2 = await as(superToken, 'post', '/api/me/props/import-review'); // running it again changes nothing
    assert.deepEqual([r2.body.purchases, r2.body.payouts, r2.body.updated], [0, 0, 0]);
    assert.equal(saved.buys.length, REVIEW_PURCHASES.length);
  } finally {
    Object.assign(PropPurchase, { find: orig.f, findOne: orig.o, updateOne: orig.u, insertMany: orig.i });
    Object.assign(PropPayout, { find: orig.pf, findOne: orig.po, updateOne: orig.pu, insertMany: orig.pi });
  }
});
