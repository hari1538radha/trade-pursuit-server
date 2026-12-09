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
