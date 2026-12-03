import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Activity } from '../models/Activity.js';
import { User, roleFor } from '../models/User.js';
import { parse } from '../lib/http.js';
import { requireSuper } from '../middleware/auth.js';

const r = Router();
const KEEP_DAYS = 90;
const event = z.object({
  type: z.enum(['visit', 'signin', 'feature']),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hour: z.coerce.number().int().min(0).max(23),
  feature: z.string().trim().max(40).regex(/^[\w ./&-]*$/).optional(),
});

// Record one event for the signed-in person
r.post('/', async (req, res) => {
  const e = parse(event, req.body);
  const inc = { [`hours.${e.hour}`]: 1 };
  if (e.type === 'visit') inc.visits = 1;
  if (e.type === 'signin') inc.signIns = 1;
  if (e.type === 'feature' && e.feature) inc[`features.${e.feature.replace(/\./g, '_')}`] = 1;
  const expireAt = new Date(Date.now() + KEEP_DAYS * 864e5);
  await Activity.updateOne(
    { user: new mongoose.Types.ObjectId(req.userId), day: e.day },
    { $inc: inc, $set: { expireAt } },
    { upsert: true, setDefaultsOnInsert: false }
  );
  res.json({ ok: true });
});

// Super admin: everyone's activity for the last N days
r.get('/summary', requireSuper, async (req, res) => {
  const days = Math.min(KEEP_DAYS, Math.max(1, Number(req.query.days) || 30));
  const from = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const rows = await Activity.find({ day: { $gte: from } }).lean();
  const users = await User.find({ _id: { $in: [...new Set(rows.map((x) => String(x.user)))] } }).select('username displayName role').lean();
  const who = new Map(users.map((u) => [String(u._id), { id: String(u._id), username: u.username, displayName: u.displayName || u.username, role: roleFor(u) }]));
  res.json({
    from, days,
    rows: rows.map((x) => ({ user: String(x.user), day: x.day, visits: x.visits || 0, signIns: x.signIns || 0, features: Object.fromEntries(Object.entries(x.features || {})), hours: Array.from({ length: 24 }, (_, h) => Number((x.hours || {})[h] || 0)) })),
    users: [...who.values()],
  });
});

export default r;
