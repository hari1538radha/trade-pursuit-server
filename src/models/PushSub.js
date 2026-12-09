// A browser or Home Screen web app that asked for reminder notifications
import mongoose from 'mongoose';

const pushSub = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  endpoint: { type: String, required: true, unique: true },
  keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
  tz: { type: String, default: 'Asia/Kolkata' }, // the phone's time zone, so 19:00 means 19:00 where you are
  device: { type: String, default: '', maxlength: 120 },
}, { timestamps: true });

export const PushSub = mongoose.model('PushSub', pushSub);

// A one-off notification for later: a snoozed reminder, "cool-down over", etc.
const pushLater = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  at: { type: Date, required: true, index: true },
  key: { type: String, default: '' }, // one pending item per key (e.g. snooze:<todo id>)
  payload: { type: String, required: true },
  sentAt: { type: Date, default: null },
}, { timestamps: true });
pushLater.index({ user: 1, key: 1 });
export const PushLater = mongoose.model('PushLater', pushLater);

// Notifications sent once a day (morning brief, evening check-in): one row per user and day
const pushLog = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  key: { type: String, required: true }, // e.g. morning:2026-12-10
}, { timestamps: true });
pushLog.index({ user: 1, key: 1 }, { unique: true });
pushLog.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 14 });
export const PushLog = mongoose.model('PushLog', pushLog);
