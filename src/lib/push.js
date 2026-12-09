// Reminder notifications through Web Push (works on iPhone Home Screen web apps, iOS 16.4+).
// Every minute: find to-dos with "remind" whose time has come in the owner's time zone and send them.
import * as webpush from 'web-push';
import { config } from '../config.js';

export const pushReady = () => !!(config.vapidPublic && config.vapidPrivate);
let set = false;
const setup = () => { if (!set && pushReady()) { webpush.setVapidDetails(config.vapidSubject, config.vapidPublic, config.vapidPrivate); set = true; } };

let sender = (sub, payload) => { setup(); return webpush.sendNotification(sub, payload, { TTL: 60 * 60, urgency: 'high' }); };
/** Tests swap the network call out */
export const _setSender = (f) => { sender = f || ((sub, payload) => { setup(); return webpush.sendNotification(sub, payload, { TTL: 3600, urgency: 'high' }); }); };

/** Local date and minute-of-day in a time zone */
export function localNow(tz, now = new Date()) {
  let parts;
  try { parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now); }
  catch { return localNow('Asia/Kolkata', now); }
  const g = (t) => parts.find((p) => p.type === t)?.value;
  return { day: `${g('year')}-${g('month')}-${g('day')}`, min: +g('hour') * 60 + +g('minute') };
}
const dow = (ymd) => new Date(`${ymd}T00:00:00Z`).getUTCDay();

/** Same rules as the app: does this to-do show on that day, and is it done there? */
export function todoOn(t, day) {
  if (t.repeat === 'daily') return t.date ? day >= t.date : true;
  if (t.repeat === 'weekdays') { const d = dow(day); return d > 0 && d < 6 && (!t.date || day >= t.date); }
  if (t.repeat === 'weekly') return t.date ? day >= t.date && dow(t.date) === dow(day) : true;
  return !t.date || t.date === day;
}
export const todoDone = (t, day) => (t.repeat && t.repeat !== 'none' ? (t.doneOn || []).includes(day) : !!t.done);

const CATCH_UP = 15; // minutes: a server that was asleep still sends what it missed

/** The reminders that should go out now for one user's to-dos */
export function dueTodos(todos, tz, now = new Date()) {
  const { day, min } = localNow(tz, now);
  return todos.filter((t) => {
    if (!t.remind || !/^\d{2}:\d{2}$/.test(t.time || '')) return false;
    const at = +t.time.slice(0, 2) * 60 + +t.time.slice(3, 5);
    return at <= min && min - at <= CATCH_UP && todoOn(t, day) && !todoDone(t, day) && t.pushedAt !== `${day} ${t.time}`;
  }).map((t) => ({ t, stamp: `${day} ${t.time}` }));
}

export const payloadFor = (t) => JSON.stringify({
  title: t.kind === 'reminder' ? '⏰ Reminder' : `To-do · ${t.list || 'Personal'}`,
  body: t.title + (t.note ? `\n${t.note}` : ''),
  url: '/todos', tag: `todo-${t._id || t.id}`,
});

/** Send one payload to every device a user has; forget devices the push service says are gone */
export async function sendToUser(userId, payload) {
  const { PushSub } = await import('../models/PushSub.js');
  const subs = await PushSub.find({ user: userId });
  let sent = 0;
  for (const s of subs) {
    try { await sender({ endpoint: s.endpoint, keys: s.keys }, payload); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await PushSub.deleteOne({ _id: s._id }); }
  }
  return { sent, devices: subs.length };
}

let running = false;
/** One pass of the reminder sender (runs every minute while the server is awake) */
export async function sendDueReminders(now = new Date()) {
  if (!pushReady() || running) return 0;
  running = true;
  try {
    const { PushSub } = await import('../models/PushSub.js');
    const { Todo } = await import('../models/Personal.js');
    const users = await PushSub.aggregate([{ $sort: { updatedAt: -1 } }, { $group: { _id: '$user', tz: { $first: '$tz' } } }]);
    let n = 0;
    for (const u of users) {
      const todos = await Todo.find({ user: u._id, remind: true, time: { $ne: '' } }).lean();
      for (const { t, stamp } of dueTodos(todos, u.tz, now)) {
        // Mark first so two overlapping passes can't double-send
        const claimed = await Todo.updateOne({ _id: t._id, pushedAt: { $ne: stamp } }, { $set: { pushedAt: stamp } });
        if (!claimed.modifiedCount) continue;
        await sendToUser(u._id, payloadFor(t));
        n++;
      }
    }
    return n;
  } finally { running = false; }
}
