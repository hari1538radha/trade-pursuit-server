import { contractInput, contractDocument } from '../lib/contracts.js';
import { Router } from 'express';
import { z } from 'zod';
import { Trade } from '../models/Trade.js';
import { HttpError, parse, isObjectId } from '../lib/http.js';

const r = Router();
const num = z.coerce.number().finite().optional().nullable();
const strs = z.array(z.string().max(60)).max(30).optional();
const leg = z.array(z.object({ price: num, size: num })).max(20).optional();

const tradeBase = z.object({
  mode: z.enum(['live', 'paper']).optional(),
  noTrade: z.boolean().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  symbol: z.string().max(20).optional(),
  assetClass: z.string().max(20).optional(),
  tradeType: z.string().max(20).optional(),
  direction: z.enum(['long', 'short']).optional(),
  session: z.string().max(20).optional(),
  followedPlan: z.boolean().optional(),
  accounts: z.array(z.string().refine(isObjectId, 'bad account id')).max(50).optional(),
  entry: num, exit: num, pnl: num, size: num, plannedRR: num, realizedRR: num,
  entryTime: z.string().max(10).optional().nullable(),
  exitTime: z.string().max(10).optional().nullable(),
  stopLoss: num, target: num, mae: num, mfe: num,
  partials: leg, addOns: leg,
  exitReason: z.string().max(80).optional().nullable(),
  exitHow: z.enum(['', 'sl', 'tp', 'manual', 'be']).optional(),
  slMoved: z.enum(['', 'no', 'tighter', 'wider']).optional(),
  playbook: z.string().max(60).optional().nullable(),
  targets: strs, confluences: strs, confirmations: strs, bonus: strs, emotionsPos: strs, emotionsNeg: strs,
  postLoss: z.string().max(60).optional(),
  grade: z.enum(['A+', 'A', 'B', 'C', 'F', '']).optional(),
  notes: z.string().max(5000).optional().nullable(),
  images: z.array(z.string().max(1_500_000)).max(6).optional(),
  checklist: z.array(z.boolean()).max(20).optional(),
  market: z.enum(['GLOBAL', 'IN']).optional(),
  india: z.object({
    segment: z.enum(['equity', 'futures', 'options']),
    product: z.enum(['MIS', 'CNC', 'NRML']).optional(),
    exchange: z.enum(['NSE', 'BSE']).optional(),
    underlying: z.string().trim().toUpperCase().max(30).optional(),
    expiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    strike: num, optionType: z.enum(['CE', 'PE']).optional().nullable(),
    lots: num, lotSize: num, qty: num, gross: num,
    charges: z.object({ brokerage: num, stt: num, exchange: num, sebi: num, stamp: num, gst: num, total: num }).optional(),
    broker: z.string().max(30).optional(),
  }).optional().nullable(),
  ruleBreak: z.string().max(300).optional(),
});
export const tradeInput = tradeBase.refine((t) => t.market !== 'IN' || t.noTrade || t.india, { message: 'Indian trades need segment details', path: ['india'] });

r.get('/', async (req, res) => {
  const q = { user: req.userId };
  // Older clients only understand executed global and Indian trades.
  if (req.query.includeContracts !== '1') {
    q.market = { $ne: 'US' };
    q['contract.status'] = { $ne: 'planned' };
  }
  const { from, to, mode, account } = req.query;
  if (mode === 'live' || mode === 'paper') q.mode = mode;
  if (from || to) q.date = { ...(from && { $gte: String(from) }), ...(to && { $lte: String(to) }) };
  if (account && isObjectId(String(account))) q.accounts = account;
  const limit = Math.max(1, Math.min(Math.trunc(Number(req.query.limit)) || 5000, 5000));
  const skip = Math.max(0, Math.min(Math.trunc(Number(req.query.skip)) || 0, Number.MAX_SAFE_INTEGER));
  const [trades, total] = await Promise.all([
    Trade.find(q).sort({ date: -1, createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    Trade.countDocuments(q),
  ]);
  res.json({ trades, total });
});

r.post('/', async (req, res) => {
  const data = parse(tradeInput, req.body);
  const trade = await Trade.create({ ...data, user: req.userId });
  res.status(201).json({ trade });
});

// CSV import / bulk create
r.post('/bulk', async (req, res) => {
  const { trades } = parse(z.object({ trades: z.array(tradeInput).min(1).max(2000) }), req.body);
  const docs = await Trade.insertMany(trades.map((t) => ({ ...t, user: req.userId })));
  res.status(201).json({ inserted: docs.length });
});

// A dedicated endpoint prevents older servers from silently accepting a plan as a trade.
r.post('/contracts', async (req, res) => {
  const data = contractDocument(parse(contractInput,req.body));
  const trade = await Trade.create({ ...data, user: req.userId });
  res.status(201).json({ trade });
});

r.put('/contracts/:id', async (req, res) => {
  if (!isObjectId(req.params.id)) throw new HttpError(400, 'Invalid contract ID');
  const data = parse(contractInput, req.body);
  const query = { _id: req.params.id, user: req.userId, market: data.market, mode: data.mode };
  const prior = await Trade.findOne({ ...query, 'contract.status': { $exists: true } }).lean();
  if (!prior) throw new HttpError(404, 'Contract not found');
  if (prior.contract.status === 'closed' && data.contract.status !== 'closed')
    throw new HttpError(409,'A closed trade cannot be converted back into a plan');
  const trade = await Trade.findOneAndUpdate(
    { ...query, updatedAt: prior.updatedAt, 'contract.status': prior.contract.status },
    { $set: contractDocument(data,prior) }, { new: true, runValidators: true });
  if (!trade) throw new HttpError(409,'The trade changed. Refresh and try again.');
  res.json({ trade });
});

r.get('/:id', async (req, res) => {
  const trade = await Trade.findOne({ _id: req.params.id, user: req.userId });
  if (!trade) throw new HttpError(404, 'Trade not found');
  res.json({ trade });
});

r.put('/:id', async (req, res) => {
  const data = parse(tradeBase.partial(), req.body);
  const trade = await Trade.findOneAndUpdate({ _id: req.params.id, user: req.userId, contract: { $exists: false } }, { $set: data }, { new: true, runValidators: true });
  if (!trade) throw new HttpError(404, 'Trade not found');
  res.json({ trade });
});

r.delete('/:id', async (req, res) => {
  const out = await Trade.deleteOne({ _id: req.params.id, user: req.userId });
  if (!out.deletedCount) throw new HttpError(404, 'Trade not found');
  res.json({ ok: true });
});

export default r;
