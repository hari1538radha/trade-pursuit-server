import mongoose from 'mongoose';

// One document per FX trading day: currency-strength.com's values every 5 minutes from the 17:00 New York close
// (03:30 IST in winter), kept as the feed gave them. `day` is the trade date: the day that starts 17:00 New York
// on the 29th (03:30 IST on the 30th) is 2026-11-30.
const s = new mongoose.Schema({
  day: { type: String, required: true, unique: true },
  start: { type: Date, required: true },
  source: { type: String, default: 'currency-strength.com' },
  t: { type: [Number], default: [] },
  series: { type: mongoose.Schema.Types.Mixed, default: {} },
  points: { type: Number, default: 0 },
}, { timestamps: true, minimize: false });

export const StrengthDay = mongoose.model('StrengthDay', s);
