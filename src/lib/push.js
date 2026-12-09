// Reminder notifications through Web Push (works on iPhone Home Screen web apps, iOS 16.4+).
// Every minute: find to-dos with "remind" whose time has come in the owner's time zone and send them.
import * as webpush from 'web-push';
import jwt from 'jsonwebtoken';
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

const LIST_ICON = { Trading: '📈', Learning: '📚', Health: '💪', Personal: '🌿', Work: '💼' };
const REPEAT_TXT = { daily: 'every day', weekdays: 'weekdays', weekly: 'weekly' };
const PRIO_TXT = ['', 'Important', 'Must do'];

/** A signed token the notification buttons use (the service worker has no sign-in) */
export const actionToken = (userId, todoId) => jwt.sign({ sub: String(userId), todo: String(todoId), k: 'pa' }, config.jwtSecret, { expiresIn: '2d' });

/**
 * The reminder as it shows on the phone:
 *   📈 Trading · 19:00
 *   Backtest gold S&D, 20 trades
 *   Note line · ⚑ Must do · every day · 2 more today
 */
export function payloadFor(t, { userId, more = 0 } = {}) {
  const icon = t.kind === 'reminder' ? '⏰' : LIST_ICON[t.list] || '✅';
  const extra = [t.priority ? `⚑ ${PRIO_TXT[t.priority]}` : '', REPEAT_TXT[t.repeat] || '', more ? `${more} more today` : ''].filter(Boolean).join(' · ');
  const id = String(t._id || t.id);
  return JSON.stringify({
    title: `${icon} ${t.kind === 'reminder' ? 'Reminder' : t.list || 'To-do'}${t.time ? ` · ${t.time}` : ''}`,
    body: [t.title, t.note, extra].filter(Boolean).join('\n'),
    url: `/todos?remind=${id}`, tag: `todo-${id}`,
    ...(userId && { token: actionToken(userId, id), actions: [{ action: 'done', title: '✓ Done' }, { action: 'snooze-5', title: 'Snooze 5 min' }, { action: 'snooze-10', title: 'Snooze 10 min' }] }),
  });
}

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
/** One pass (every minute while the server is awake): due to-dos, snoozed and scheduled items, morning and evening notes */
export async function sendDueReminders(now = new Date()) {
  if (!pushReady() || running) return 0;
  running = true;
  try {
    const { PushSub, PushLater } = await import('../models/PushSub.js');
    const { Todo } = await import('../models/Personal.js');
    const users = await PushSub.aggregate([{ $sort: { updatedAt: -1 } }, { $group: { _id: '$user', tz: { $first: '$tz' } } }]);
    let n = 0;
    for (const u of users) {
      const todos = await Todo.find({ user: u._id, remind: true, time: { $ne: '' } }).lean();
      const due = dueTodos(todos, u.tz, now);
      const { day } = localNow(u.tz, now);
      for (const { t, stamp } of due) {
        // Mark first so two overlapping passes can't double-send
        const claimed = await Todo.updateOne({ _id: t._id, pushedAt: { $ne: stamp } }, { $set: { pushedAt: stamp } });
        if (!claimed.modifiedCount) continue;
        const more = todos.filter((x) => x !== t && todoOn(x, day) && !todoDone(x, day) && x.time > t.time).length;
        await sendToUser(u._id, payloadFor(t, { userId: u._id, more }));
        n++;
      }
      n += await sendBriefs(u, now);
    }
    // Snoozed reminders, "cool-down over" and other one-off notes
    const later = await PushLater.find({ sentAt: null, at: { $lte: now, $gte: new Date(now - CATCH_UP * 60_000) } }).limit(200);
    for (const p of later) {
      const c = await PushLater.updateOne({ _id: p._id, sentAt: null }, { $set: { sentAt: now } });
      if (!c.modifiedCount) continue;
      await sendToUser(p.user, p.payload);
      n++;
    }
    return n;
  } finally { running = false; }
}

/** Schedule a one-off notification; a key keeps one pending item (a new snooze replaces the old) */
export async function sendLater(userId, at, payload, key = '') {
  const { PushLater } = await import('../models/PushSub.js');
  if (key) await PushLater.deleteMany({ user: userId, key, sentAt: null });
  return PushLater.create({ user: userId, at, payload, key });
}

/** Morning brief and evening check-in, at the times set in the app (once a day each) */
async function sendBriefs(u, now) {
  const { User } = await import('../models/User.js');
  const user = await User.findById(u._id).select('settings.notify').lean();
  const cfg = { morning: '08:30', evening: '21:30', brief: false, checkin: false, ...(user?.settings?.notify || {}) };
  const { day, min } = localNow(u.tz, now);
  const at = (hm) => (/^\d{2}:\d{2}$/.test(hm || '') ? +hm.slice(0, 2) * 60 + +hm.slice(3, 5) : -1);
  const { PushLog } = await import('../models/PushSub.js');
  const claim = async (key) => { try { await PushLog.create({ user: u._id, key }); return true; } catch { return false; } };
  let n = 0;
  for (const [kind, on, hm] of [['morning', cfg.brief, cfg.morning], ['evening', cfg.checkin, cfg.evening]]) {
    const t = at(hm);
    if (!on || t < 0 || min < t || min - t > CATCH_UP) continue;
    if (!(await claim(`${kind}:${day}`))) continue;
    const payload = kind === 'morning' ? await morningBrief(u._id, day, u.tz) : await eveningCheckin(u._id, day);
    await sendToUser(u._id, payload);
    n++;
  }
  return n;
}

async function dayContext(userId, day) {
  const { Todo, Challenge } = await import('../models/Personal.js');
  const todos = (await Todo.find({ user: userId }).lean()).filter((t) => todoOn(t, day) && (t.repeat !== 'none' || !t.done || t.date === day));
  const open = todos.filter((t) => !todoDone(t, day)).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const ch = await Challenge.findOne({ user: userId, status: 'active' }).lean();
  let monk = null;
  if (ch) {
    const dayNo = Math.floor((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${ch.start}T00:00:00Z`)) / 864e5) + 1;
    const kept = (ch.checks?.[day] || []).length;
    if (dayNo >= 1 && dayNo <= ch.days) monk = { dayNo, days: ch.days, kept, rules: ch.rules.length };
  }
  return { todos, open, monk };
}

export async function morningBrief(userId, day, tz) {
  const { open, monk } = await dayContext(userId, day);
  let news = [];
  try {
    const { getNews } = await import('./news.js');
    news = ((await getNews('thisweek')).events || []).filter((e) => e.impact === 'high' && localNow(tz, new Date(e.date)).day === day)
      .map((e) => { const m = localNow(tz, new Date(e.date)).min; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} ${e.currency} ${e.title}`; });
  } catch { /* calendar unavailable: brief without it */ }
  const lines = [
    open.length ? `📋 ${open.length} to-do${open.length > 1 ? 's' : ''}: ${open.slice(0, 3).map((t) => `${t.time ? `${t.time} ` : ''}${t.title}`).join(' · ')}` : '📋 Nothing planned yet. Plan the day before the open.',
    monk && `🔥 Monk mode day ${monk.dayNo} of ${monk.days}`,
    news.length ? `⚠️ High impact: ${news.slice(0, 3).join(' · ')}` : '📰 No high-impact news today',
  ].filter(Boolean);
  return JSON.stringify({ title: '☀️ Good morning · today', body: lines.join('\n'), url: '/today', tag: `morning-${day}` });
}

export async function eveningCheckin(userId, day) {
  const { open, monk } = await dayContext(userId, day);
  const lines = [
    monk ? `🔥 Monk rules kept: ${monk.kept} of ${monk.rules}. Tick the rest before bed.` : '🌙 How did today go? One line in Discipline.',
    open.length ? `📋 ${open.length} to-do${open.length > 1 ? 's' : ''} still open` : '✅ Every to-do done',
    '📈 Log your trades and journal while it’s fresh',
  ];
  return JSON.stringify({ title: '🌙 Evening check-in', body: lines.join('\n'), url: '/discipline', tag: `evening-${day}` });
}
