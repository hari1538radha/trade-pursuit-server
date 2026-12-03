import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leaderboard, shortName } from '../src/lib/leaderboard.js';

const now = new Date('2026-12-03T10:00:00');
const accounts = [
  { id: 'a1', user: 'u1', name: 'FP 50K', firmName: 'Funding Pips', size: 50000, purchasedAt: '2026-01-01', payouts: [{ amount: 1000, date: '2026-11-20' }, { amount: 2500, date: '2026-12-01' }] },
  { id: 'a2', user: 'u1', name: 'FP 50K b', firmName: 'Funding Pips', size: 50000, purchasedAt: '2026-06-01', payouts: [] },
  { id: 'b1', user: 'u2', name: 'Apex', firmName: 'Apex', size: 100000, purchasedAt: '2026-11-01', failedAt: '2026-11-20', payouts: [] },
];
const trades = [
  { id: 't1', user: 'u1', accounts: ['a1', 'a2'], date: '2026-12-02', pnl: 500, symbol: 'XAUUSD', entryTime: '09:30', exitTime: '10:00' },
  { id: 't2', user: 'u1', accounts: ['a1'], date: '2026-11-10', pnl: -200, symbol: 'XAUUSD' },
  { id: 't3', user: 'u2', accounts: ['b1'], date: '2026-11-15', pnl: 300, symbol: 'NQ' },
  { id: 't4', user: 'u2', accounts: ['zzz'], date: '2026-11-15', pnl: 9999, symbol: 'NQ' }, // not a funded account
];
const users = [{ id: 'u1', displayName: 'Akshay Krishna', country: 'IN' }, { id: 'u2', displayName: 'Hari', role: 'admin' }];

test('copied trades count on each account, payouts and records add up', () => {
  const r = leaderboard({ accounts, trades, users, me: 'u1', query: {}, now });
  const a = r.rows.find((x) => x.user === 'u1');
  assert.equal(a.profit, 800); // 500 × 2 accounts − 200
  assert.equal(a.trades, 2);
  assert.equal(a.rewards, 3500);
  assert.equal(a.name, 'Akshay K');
  assert.equal(a.me, true);
  assert.equal(a.avgMinutes, 30);
  assert.equal(r.rows[0].user, 'u1');
  assert.equal(r.rows.find((x) => x.user === 'u2').profit, 300);
  assert.equal(r.records.biggestReward.value, 2500);
  assert.equal(r.records.longestMaster.name, 'Akshay K'); // 336 days vs 19
});

test('period and size filters', () => {
  const m = leaderboard({ accounts, trades, users, me: 'u1', query: { period: 'month' }, now });
  assert.equal(m.rows.find((x) => x.user === 'u1').profit, 1000);
  assert.equal(m.rows.find((x) => x.user === 'u1').rewards, 2500);
  assert.equal(m.rows.some((x) => x.user === 'u2'), false); // no December trades or payouts
  const s = leaderboard({ accounts, trades, users, me: 'u1', query: { size: '100000' }, now });
  assert.deepEqual(s.rows.map((x) => x.user), ['u2']);
});

test('short names', () => {
  assert.equal(shortName('Tim'), 'Tim');
  assert.equal(shortName('vadim t tester'), 'vadim T');
});
