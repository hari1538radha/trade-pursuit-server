// Turn reminder notifications on or off for this device, and send a test
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { PushSub } from '../models/PushSub.js';
import { HttpError, parse } from '../lib/http.js';
import jwt from 'jsonwebtoken';
import { pushReady, sendToUser, sendLater, payloadFor, localNow, actionToken } from '../lib/push.js';
import { Todo } from '../models/Personal.js';
import { isObjectId } from '../lib/http.js';

const r = Router();
const tz = z.string().max(60).refine((v) => { try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; } }, 'unknown time zone');
const subSchema = z.object({
  endpoint: z.string().url().max(1000).refine((u) => u.startsWith('https://'), 'must be https'),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
  tz: tz.optional(),
  device: z.string().max(120).optional(),
});

r.get('/key', (_req, res) => res.json({ key: pushReady() ? config.vapidPublic : null }));

r.post('/subscribe', async (req, res) => {
  if (!pushReady()) throw new HttpError(503, 'Reminders are not set up on the server yet: add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY');
  const b = parse(subSchema, req.body);
  await PushSub.findOneAndUpdate({ endpoint: b.endpoint }, { $set: { ...b, user: req.userId } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  res.json({ ok: true, devices: await PushSub.countDocuments({ user: req.userId }) });
});

r.post('/unsubscribe', async (req, res) => {
  const { endpoint } = parse(z.object({ endpoint: z.string().max(1000) }), req.body);
  await PushSub.deleteOne({ endpoint, user: req.userId });
  res.json({ ok: true });
});

r.post('/test', async (req, res) => {
  if (!pushReady()) throw new HttpError(503, 'Reminders are not set up on the server yet');
  const out = await sendToUser(req.userId, JSON.stringify({ title: 'Trade Pursuit', body: 'Reminders are on. This is how they will look.', url: '/todos', tag: 'test' }));
  if (!out.devices) throw new HttpError(404, 'No device has reminders on. Tap Enable reminders first.');
  res.json(out);
});

// Snooze a reminder for 5, 9 or 10 minutes (from the app's snooze sheet)
const SNOOZE = [5, 9, 10];
async function snooze(userId, todoId, minutes) {
  if (!isObjectId(todoId)) throw new HttpError(404, 'Reminder not found');
  const t = await Todo.findOne({ _id: todoId, user: userId }).lean();
  if (!t) throw new HttpError(404, 'Reminder not found');
  const at = new Date(Date.now() + minutes * 60_000);
  const p = JSON.parse(payloadFor(t, { userId }));
  p.title = `${p.title.replace(/ · \d{2}:\d{2}$/, '')} · snoozed ${minutes} min`;
  await sendLater(userId, at, JSON.stringify(p), `snooze:${todoId}`);
  return { at };
}
r.post('/snooze', async (req, res) => {
  const b = parse(z.object({ id: z.string(), minutes: z.union(SNOOZE.map((m) => z.literal(m))) }), req.body);
  res.json(await snooze(req.userId, b.id, b.minutes));
});

// Schedule a one-off note for later (e.g. "cool-down over"), up to 24 hours ahead
r.post('/later', async (req, res) => {
  const b = parse(z.object({
    at: z.string().datetime(), title: z.string().min(1).max(80), body: z.string().max(300).optional(),
    url: z.string().regex(/^\/[\w\-/?=&]*$/).max(120).optional(), key: z.string().max(40).optional(),
  }), req.body);
  const at = new Date(b.at);
  if (at < Date.now() - 60_000 || at > Date.now() + 864e5) throw new HttpError(400, 'at: must be within the next 24 hours');
  await sendLater(req.userId, at, JSON.stringify({ title: b.title, body: b.body || '', url: b.url || '/today', tag: b.key || 'note' }), b.key ? `note:${b.key}` : '');
  res.json({ ok: true });
});
r.post('/later/cancel', async (req, res) => {
  const { key } = parse(z.object({ key: z.string().max(40) }), req.body);
  const { PushLater } = await import('../models/PushSub.js');
  await PushLater.deleteMany({ user: req.userId, key: `note:${key}`, sentAt: null });
  res.json({ ok: true });
});

/**
 * Buttons on the notification (desktop and Android show them; iPhone opens the app's snooze sheet).
 * Mounted without sign-in: the signed token from the notification is the permission.
 */
export async function pushAction(req, res) {
  const b = parse(z.object({ token: z.string().max(1000), action: z.enum(['done', ...SNOOZE.map((m) => `snooze-${m}`)]) }), req.body);
  let p;
  try { p = jwt.verify(b.token, config.jwtSecret); } catch { throw new HttpError(401, 'This notification has expired'); }
  if (p.k !== 'pa') throw new HttpError(401, 'Bad token');
  if (b.action === 'done') {
    const t = await Todo.findOne({ _id: p.todo, user: p.sub });
    if (!t) throw new HttpError(404, 'Reminder not found');
    const { PushSub } = await import('../models/PushSub.js');
    const tz = (await PushSub.findOne({ user: p.sub }).sort({ updatedAt: -1 }).lean())?.tz || 'Asia/Kolkata';
    const { day } = localNow(tz);
    if (t.repeat && t.repeat !== 'none') { if (!t.doneOn.includes(day)) t.doneOn.push(day); } else t.done = true;
    await t.save();
    return res.json({ ok: true, done: true });
  }
  res.json({ ok: true, ...(await snooze(p.sub, p.todo, +b.action.split('-')[1])) });
}
export { actionToken };

export default r;
