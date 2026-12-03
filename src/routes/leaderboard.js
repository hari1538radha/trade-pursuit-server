import { Router } from 'express';
import { Account } from '../models/Account.js';
import { Trade } from '../models/Trade.js';
import { User, roleFor } from '../models/User.js';
import { leaderboard } from '../lib/leaderboard.js';

const r = Router();

// Funded (master) account standings across every user and admin. Open to everyone signed in.
r.get('/', async (req, res) => {
  const accounts = await Account.find({ kind: 'funded' }).select('user name firmName size status purchasedAt createdAt failedAt payouts').lean();
  const ids = accounts.map((a) => a._id);
  const [trades, users] = await Promise.all([
    Trade.find({ accounts: { $in: ids }, noTrade: { $ne: true }, mode: { $ne: 'paper' } }).select('user accounts date pnl symbol entryTime exitTime').lean(),
    User.find({ _id: { $in: [...new Set(accounts.map((a) => String(a.user)))] } }).select('username displayName role settings.country').lean(),
  ]);
  const norm = (x) => ({ ...x, id: String(x._id), user: String(x.user), accounts: (x.accounts || []).map(String) });
  res.json(leaderboard({
    accounts: accounts.map(norm),
    trades: trades.map(norm),
    users: users.map((u) => ({ id: String(u._id), username: u.username, displayName: u.displayName || u.username, role: roleFor(u), country: u.settings?.country || '' })),
    me: req.userId,
    query: req.query,
  }));
});

export default r;
