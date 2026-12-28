import test from 'node:test';
import assert from 'node:assert/strict';
import { contractDocument, contractInput, progressGoals } from '../src/lib/contracts.js';
import { Trade } from '../src/models/Trade.js';
const base = {
  market: 'US',
  mode: 'paper',
  date: '2025-02-11',
  symbol: 'xyz',
  direction: 'long',
  entry: 2.15,
  exit: 3.1,
  stopLoss: 1.5,
  target: 3,
  entryTime: '09:43',
  exitTime: '',
  playbook: 'Range',
  notes: 'Review after close',
  followedPlan: true,
  contract: {
    status: 'closed',
    segment: 'options',
    expiry: '2025-02-21',
    strike: 100,
    right: 'call',
    contracts: 2,
    multiplier: 100,
    fees: 1.25,
    exchange: 'US',
    feeSource: 'manual',
  },
};
const withContract = (patch) => ({ ...base, contract: { ...base.contract, ...patch } });
test('Server computes contract result and persists option fields', async () => {
  const doc = contractDocument({ ...base, pnl: 12345, user: 'bad', accounts: ['bad'] });
  assert.equal(doc.pnl, 188.75);
  assert.equal(doc.contract.gross, 190);
  assert.deepEqual(doc.accounts, []);
  assert.equal(doc.symbol, 'XYZ');
  const saved = new Trade({ ...doc, user: '64b000000000000000000001' });
  await saved.validate();
  assert.equal(saved.contract.multiplier, 100);
  assert.equal(saved.contract.right, 'call');
});
test('India futures use lot size, side and total costs', () => {
  const doc = contractDocument({
    ...withContract({ exchange: 'NSE', segment: 'futures', strike: null, right: null, multiplier: 25 }),
    market: 'IN',
    entry: 150,
    exit: 145,
    direction: 'short',
  });
  assert.equal(doc.pnl, 248.75);
  assert.equal(doc.india.qty, 50);
  assert.equal(doc.india.charges.total, 1.25);
});
test('Planning has no P&L and a conversion retains the original levels and thesis', () => {
  const plan = contractDocument({ ...withContract({ status: 'planned' }), exit: null });
  assert.equal(plan.pnl, null);
  const closed = contractDocument({ ...base, entry: 2.3, notes: 'After' }, plan);
  assert.equal(closed.contract.original.entry, 2.15);
  assert.equal(closed.contract.original.notes, base.notes);
  assert.equal(contractDocument(base, closed).contract.original.entry, 2.15);
});
test('Reject inconsistent, expired, incomplete and non-finite contract fields', () => {
  for (const data of [
    { ...base, exit: null },
    withContract({ fees: -1 }),
    withContract({ multiplier: 0 }),
    withContract({ contracts: 1.5 }),
    withContract({ expiry: '2025-02-30' }),
    withContract({ expiry: '2025-01-02' }),
    withContract({ segment: 'futures' }),
    withContract({ right: null }),
    withContract({ exchange: 'BSE' }),
    withContract({ fees: Infinity }),
    withContract({ status: 'planned' }),
    { ...withContract({ status: 'planned' }), exit: null, target: 0 },
  ])
    assert.equal(contractInput.safeParse(data).success, false);
});
test('Progress targets are scoped by ledger and mode', () => {
  const target = { amount: 100, start: '2025-02-01', discipline: 85 };
  assert.equal(progressGoals.safeParse({ 'paper-US': target, 'live-IN': target }).success, true);
  assert.equal(progressGoals.safeParse({ 'live-any': target }).success, false);
  assert.equal(progressGoals.safeParse({ 'live-IN': { ...target, amount: -1 } }).success, false);
});
test('Journal signals persist from a plan to a closed contract with execution fields', async () => {
  const plan = contractDocument({ ...withContract({status:'planned'}), exit:null, confluences:['1m BOS','15m bias aligned'] });
  const closed = contractDocument({ ...base, confluences:plan.confluences, emotionsPos:['Calm'], emotionsNeg:[], mae:12, mfe:200, exitHow:'manual' }, plan);
  const saved = new Trade({ ...closed, user:'012345678901234567890123' });
  await saved.validate();
  assert.deepEqual([...saved.confluences], ['1m BOS','15m bias aligned']);
  assert.equal(saved.mfe,200);
  assert.equal(saved.exitHow,'manual');
  assert.equal(saved.pnl,188.75);
  assert.equal(contractInput.safeParse({...base,mae:-1}).success,false);
  assert.equal(contractInput.safeParse({...base,confluences:Array(31).fill('tag')}).success,false);
});
