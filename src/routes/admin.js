// Admin: see every trader's journey (read-only) and manage roles.
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { User, isAdminName, isSuperName, roleFor } from '../models/User.js';
import { PropPurchase, PropPayout } from '../models/Personal.js';
import { Trade } from '../models/Trade.js';
import { Account } from '../models/Account.js';
import { DailyPlan } from '../models/DailyPlan.js';
import { SbRecorder } from '../models/SbRecorder.js';
import { roles, requirePerm, requireSuper } from '../middleware/auth.js';
import { JOURNAL_PERMS, TERMINAL_MODULES, LEVELS, cleanPerms } from '../lib/permissions.js';
import { REVIEW_SOURCE } from '../data/payoutReview.js';
import { HttpError, parse, isObjectId } from '../lib/http.js';
import { config } from '../config.js';

const r = Router();

const traders = requirePerm('traders');

// All traders with headline stats (Traders page, and the super admin's Access page)
r.get('/users', async (req, res, next) => (req.role === 'superadmin' ? next() : traders(req, res, next)), async (_req, res) => {
  const [users, stats] = await Promise.all([
    User.find().sort({ createdAt: 1 }).lean(),
    Trade.aggregate([
      { $match: { noTrade: { $ne: true }, market: { $ne: 'IN' }, 'contract.status': { $ne: 'planned' } } },
      { $group: {
        _id: { user: '$user', mode: '$mode' },
        trades: { $sum: 1 }, pnl: { $sum: '$pnl' },
        wins: { $sum: { $cond: [{ $gt: ['$pnl', 0] }, 1, 0] } },
        losses: { $sum: { $cond: [{ $lt: ['$pnl', 0] }, 1, 0] } },
        offPlan: { $sum: { $cond: [{ $eq: ['$followedPlan', false] }, 1, 0] } },
        first: { $min: '$date' }, last: { $max: '$date' },
      } },
    ]),
  ]);
  const by = new Map();
  for (const s of stats) {
    const k = String(s._id.user);
    const cur = by.get(k) || {};
    cur[s._id.mode || 'live'] = { trades: s.trades, pnl: s.pnl, wins: s.wins, losses: s.losses, offPlan: s.offPlan, first: s.first, last: s.last };
    by.set(k, cur);
  }
  res.json({
    users: users.map((u) => ({
      id: String(u._id), username: u.username, displayName: u.displayName || u.username,
      role: roleFor(u), fixedAdmin: isAdminName(u.username) || isSuperName(u.username),
      perms: roleFor(u) === 'admin' ? u.perms ?? null : null, accessLevel: u.accessLevel || null,
      joined: u.createdAt, stats: by.get(String(u._id)) || {},
    })),
  });
});

// One trader's journey: profile, accounts, all trades, recent plans
r.get('/users/:id', traders, async (req, res) => {
  if (!isObjectId(req.params.id)) throw new HttpError(404, 'Trader not found');
  const id = new mongoose.Types.ObjectId(req.params.id);
  const user = await User.findById(id).lean();
  if (!user) throw new HttpError(404, 'Trader not found');
  const [accounts, trades, plans] = await Promise.all([
    Account.find({ user: id }).sort({ createdAt: 1 }).lean(),
    Trade.find({ user: id, 'contract.status': { $ne: 'planned' } }).sort({ date: -1, entryTime: -1, createdAt: -1 }).limit(5000).select('-images').lean(),
    DailyPlan.find({ user: id }).sort({ date: -1 }).limit(30).select('-images').lean(),
  ]);
  const clean = (x) => { const { _id, __v, user: _u, ...rest } = x; return { id: String(_id), ...rest }; };
  res.json({
    user: { id: String(user._id), username: user.username, displayName: user.displayName || user.username, role: roleFor(user), joined: user.createdAt, bio: user.bio, goals: user.goals, settings: { breakEven: user.settings?.breakEven || 0, donts: user.settings?.donts || [], guardrails: user.settings?.guardrails } },
    accounts: accounts.map(clean),
    // Keep the previous USD payload safe for clients that predate separate currency books.
    trades: trades.filter(t => t.market !== 'IN').map((t) => ({ ...clean(t), accounts: (t.accounts || []).map(String) })),
    indiaTrades: trades.filter(t => t.market === 'IN').map(clean),
    plans: plans.map(clean),
  });
});

// ---- Super admin: who is an admin, and what each admin can open ----
r.get('/access/catalog', requireSuper, (_req, res) => res.json({
  journal: JOURNAL_PERMS, terminal: TERMINAL_MODULES, levels: Object.entries(LEVELS).map(([k, v]) => ({ key: k, label: v.label, perms: v.perms })),
}));

async function setAccess(req, res) {
  const b = parse(z.object({ role: z.enum(['user', 'admin']).optional(), perms: z.array(z.string().max(40)).max(200).nullable().optional(), accessLevel: z.string().max(20).nullable().optional() }), req.body);
  if (!isObjectId(req.params.id)) throw new HttpError(404, 'Trader not found');
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'Trader not found');
  if (isSuperName(user.username)) throw new HttpError(400, 'The super admin always has full access');
  if (b.role === 'user' && isAdminName(user.username)) throw new HttpError(400, `${user.username} is an admin through ADMIN_USERNAMES on the server; remove it there first`);
  if (b.role) user.role = b.role;
  if (b.perms !== undefined) user.perms = b.perms === null ? undefined : cleanPerms(b.perms);
  if (b.accessLevel !== undefined) user.accessLevel = b.accessLevel || undefined;
  if (roleFor(user) === 'user') { user.perms = undefined; user.accessLevel = undefined; }
  await user.save();
  // Users (and admins without Options) can't use the option-chain tools: stop their server recording
  if (roleFor(user) === 'user' || (Array.isArray(user.perms) && !user.perms.includes('options'))) await SbRecorder.deleteMany({ user: user._id });
  roles.clear(user._id);
  const role = roleFor(user);
  res.json({ ok: true, role, perms: role === 'admin' ? user.perms ?? null : null, accessLevel: user.accessLevel || null });
}
r.patch('/users/:id/access', requireSuper, setAccess);
// (older clients) promote / demote
r.patch('/users/:id/role', requireSuper, (req, res, next) => setAccess({ ...req, body: { role: req.body?.role } }, res).catch(next));

// Copies of the owner's Oct 2026 payout review that other admins imported (the old shared import button)
const copies = async () => {
  const supers = (await User.find({ username: { $in: config.superAdmins } }).select('_id').lean()).map((u) => u._id);
  return { user: { $nin: supers }, src: REVIEW_SOURCE };
};
r.get('/review-copies', requireSuper, async (_req, res) => {
  const q = await copies();
  const [purchases, payouts, owners] = await Promise.all([PropPurchase.countDocuments(q), PropPayout.countDocuments(q), PropPayout.distinct('user', q)]);
  const buyOwners = await PropPurchase.distinct('user', q);
  const ids = [...new Set([...owners, ...buyOwners].map(String))];
  const names = ids.length ? (await User.find({ _id: { $in: ids } }).select('username displayName').lean()).map((u) => u.displayName || u.username) : [];
  res.json({ purchases, payouts, admins: names });
});
r.delete('/review-copies', requireSuper, async (_req, res) => {
  const q = await copies();
  const [a, b] = await Promise.all([PropPurchase.deleteMany(q), PropPayout.deleteMany(q)]);
  res.json({ purchases: a.deletedCount, payouts: b.deletedCount });
});

export default r;
