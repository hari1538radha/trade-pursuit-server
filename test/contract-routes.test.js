import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const { roles } = await import('../src/middleware/auth.js');
const { Trade } = await import('../src/models/Trade.js');
roles.lookup = async () => ({ role: 'user' });
const app = createApp();
const uid = '64b000000000000000000000';
const token = 'Bearer ' + jwt.sign({ sub: uid, u: 'sample' }, config.jwtSecret);
const url = '/api/trades/contracts';
const body = {
  market: 'US',
  mode: 'paper',
  date: '2025-04-10',
  symbol: 'XYZ',
  direction: 'short',
  entry: 30,
  exit: null,
  stopLoss: 32,
  target: 26,
  playbook: 'Session',
  notes: 'Original idea',
  followedPlan: true,
  contract: {
    status: 'planned',
    segment: 'futures',
    expiry: '2025-06-20',
    strike: null,
    right: null,
    contracts: 2,
    multiplier: 10,
    fees: 4,
    exchange: 'US',
    feeSource: 'manual',
  },
};
test('Contract endpoint requires authentication and validates the complete record', async () => {
  assert.equal((await request(app).post(url).send(body)).status, 401);
  const r = await request(app)
    .post(url)
    .set('Authorization', token)
    .send({ ...body, stopLoss: 22 });
  assert.equal(r.status, 400);
  const invalid = await request(app)
    .patch('/api/auth/me')
    .set('Authorization', token)
    .send({
      settings: { progressGoals: { 'paper-IN': { start: '2025-06-12', amount: -1, discipline: 90 } } },
    });
  assert.equal(invalid.status, 400);
});
test('Routes scope reads and updates to the current user and keep plans out of legacy lists', async (t) => {
  const queries = [];
  t.mock.method(Trade, 'countDocuments', async () => 0);
  t.mock.method(Trade, 'find', (q) => {
    queries.push(q);
    return {
      sort() {
        return this;
      },
      skip() {
        return this;
      },
      limit() {
        return [];
      },
    };
  });
  for (const suffix of ['', '?includeContracts=1']) {
    const res = await request(app)
      .get('/api/trades' + suffix)
      .set('Authorization', token);
    assert.equal(res.status, 200);
  }
  assert.deepEqual(queries[0]['contract.status'], { $ne: 'planned' });
  assert.deepEqual(queries[1], { user: uid });
  t.mock.method(Trade, 'create', async (data) => new Trade(data));
  const r = await request(app).post(url).set('Authorization', token).send(body);
  assert.equal(r.status, 201);
  assert.equal(r.body.trade.pnl, null);
  const { id } = r.body.trade;
  const prior = { ...r.body.trade, user: uid, updatedAt: new Date() };
  t.mock.method(Trade, 'findOne', (q) => {
    assert.deepEqual([q._id, q.market, q.mode, q.user], [id, body.market, body.mode, uid]);
    return { lean: async () => prior };
  });
  t.mock.method(Trade, 'findOneAndUpdate', async (q, patch) => {
    assert.deepEqual(
      [q._id, q.user, q['contract.status'], q.updatedAt],
      [id, uid, 'planned', prior.updatedAt],
    );
    return new Trade(patch.$set);
  });
  const result = await request(app)
    .put(url + '/' + id)
    .set('Authorization', token)
    .send({ ...body, notes: 'Closed', exit: 29, contract: { ...body.contract, status: 'closed' } });
  assert.equal(result.status, 200);
  assert.equal(result.body.trade.pnl, 16);
  assert.equal(result.body.trade.contract.original.notes, body.notes);
});
