// Turn reminder notifications on or off for this device, and send a test
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { PushSub } from '../models/PushSub.js';
import { HttpError, parse } from '../lib/http.js';
import { pushReady, sendToUser } from '../lib/push.js';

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

export default r;
