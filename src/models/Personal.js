// Admin-only personal tracking: money (expenses, income, EMIs), prop-firm purchases & payouts, lifestyle.
import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
const own = { user: { type: ObjectId, ref: 'User', required: true, index: true } };
const json = (schema) => schema.set('toJSON', { transform: (_d, r) => { r.id = String(r._id); delete r._id; delete r.__v; delete r.user; return r; } });

// Expenses and income (₹ by default)
export const FinEntry = mongoose.model('FinEntry', json(new mongoose.Schema({
  ...own,
  kind: { type: String, enum: ['expense', 'income'], required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  category: { type: String, default: 'Other', maxlength: 40 },
  method: { type: String, default: '', maxlength: 40 }, // card, UPI, cash…
  note: { type: String, default: '', maxlength: 300 },
}, { timestamps: true })));

// Loans / EMIs: monthly amount, due day, tenure, months paid
export const Emi = mongoose.model('Emi', json(new mongoose.Schema({
  ...own,
  name: { type: String, required: true, maxlength: 60 },
  lender: { type: String, default: '', maxlength: 60 },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  dueDay: { type: Number, min: 1, max: 31, default: 5 },
  start: { type: String, required: true }, // YYYY-MM (first instalment)
  months: { type: Number, min: 1, max: 600, required: true },
  paid: { type: [String], default: [] }, // YYYY-MM marked paid
  note: { type: String, default: '', maxlength: 300 },
}, { timestamps: true })));

// Prop-firm account purchases (USD fee) and payouts
export const PropPurchase = mongoose.model('PropPurchase', json(new mongoose.Schema({
  ...own,
  date: { type: String, required: true },
  firm: { type: String, required: true, maxlength: 60 },
  fee: { type: Number, required: true }, // USD
  inr: Number, // amount debited in ₹, if known
  program: { type: String, default: '', maxlength: 60 },
  size: Number,
  status: { type: String, default: '', maxlength: 30 }, // active | passed | funded | breached | failed
  note: { type: String, default: '', maxlength: 300 },
  src: { type: String, default: '' },
}, { timestamps: true })));

export const PropPayout = mongoose.model('PropPayout', json(new mongoose.Schema({
  ...own,
  date: { type: String, required: true },
  firm: { type: String, required: true, maxlength: 60 },
  gross: { type: Number, required: true },
  fee: { type: Number, default: 0 }, // total charges
  charges: { rise: Number, bank: Number, other: Number }, // what makes up fee, when known
  net: { type: Number, required: true },
  inr: Number,
  account: { type: String, default: '', maxlength: 60 },
  ref: { type: String, default: '', maxlength: 60 },
  note: { type: String, default: '', maxlength: 300 },
  src: { type: String, default: '' },
}, { timestamps: true })));

// Payouts you expect but haven't received: confirmed (moved to payouts), rescheduled or denied after the date
export const PropUpcoming = mongoose.model('PropUpcoming', json(new mongoose.Schema({
  ...own,
  date: { type: String, required: true }, // expected date
  firm: { type: String, required: true, maxlength: 60 },
  expected: { type: Number, required: true }, // USD you expect to receive
  split: Number, // %
  method: { type: String, default: '', maxlength: 30 }, // Rise, crypto, bank…
  accountId: { type: String, default: '' }, // funded account on the Propfirm page, if any
  account: { type: String, default: '', maxlength: 60 },
  status: { type: String, enum: ['pending', 'received', 'denied'], default: 'pending' },
  received: Number, // USD actually received
  receivedAt: String,
  reason: { type: String, default: '', maxlength: 200 }, // why it was denied
  firstDate: String, // the date first expected (kept when rescheduled)
  note: { type: String, default: '', maxlength: 300 },
}, { timestamps: true })));

// One lifestyle log per day
const dayLog = new mongoose.Schema({
  ...own,
  date: { type: String, required: true },
  habits: { type: Map, of: Boolean, default: {} },
  sleep: Number, workout: Number, steps: Number, water: Number, meditation: Number, screen: Number,
  mood: Number, energy: Number, weight: Number, calories: Number, protein: Number,
  junk: Boolean,
  meals: { breakfast: String, lunch: String, dinner: String, snacks: String },
  note: { type: String, default: '', maxlength: 1000 },
  // Food log: each item typed or photographed; AI fills the numbers and you can correct them
  foods: { type: [{ name: String, qty: String, meal: String, kcal: Number, protein: Number, carbs: Number, fat: Number, src: String, _id: false }], default: [] },
  carbs: Number, fat: Number,
  // From Apple Health (or typed): energy burned by moving and walking distance
  activeKcal: Number, distance: Number, healthAt: String,
  // Body measurements (cm) and body fat % from a smart scale, if you have one
  waist: Number, neck: Number, hip: Number, bodyFat: Number,
}, { timestamps: true });
dayLog.index({ user: 1, date: 1 }, { unique: true });
export const DayLog = mongoose.model('DayLog', json(dayLog));

// Investments (money put in, growing at a rate) and loans (money borrowed, charged at a rate)
export const Holding = mongoose.model('Holding', json(new mongoose.Schema({
  ...own,
  kind: { type: String, enum: ['investment', 'loan'], required: true },
  name: { type: String, required: true, maxlength: 60 },
  where: { type: String, default: '', maxlength: 60 }, // bank, app, lender
  principal: { type: Number, required: true },
  rate: { type: Number, required: true }, // % per year
  compounding: { type: String, enum: ['simple', 'yearly', 'quarterly', 'monthly'], default: 'yearly' },
  start: { type: String, required: true }, // YYYY-MM-DD
  months: Number, // tenure (loans: repaid by EMI over this many months; investments: maturity)
  closed: { type: Boolean, default: false },
  note: { type: String, default: '', maxlength: 300 },
}, { timestamps: true })));

// To-dos and reminders. Repeating items keep the days they were done.
export const Todo = mongoose.model('Todo', json(new mongoose.Schema({
  ...own,
  title: { type: String, required: true, maxlength: 120 },
  note: { type: String, default: '', maxlength: 500 },
  kind: { type: String, enum: ['todo', 'reminder'], default: 'todo' },
  list: { type: String, default: 'Personal', maxlength: 30 }, // Trading, Learning, Health, Personal…
  date: { type: String, default: '' }, // YYYY-MM-DD, '' = no date
  time: { type: String, default: '' }, // HH:MM, '' = any time
  repeat: { type: String, enum: ['none', 'daily', 'weekdays', 'weekly'], default: 'none' },
  priority: { type: Number, min: 0, max: 2, default: 0 },
  remind: { type: Boolean, default: false },
  done: { type: Boolean, default: false },
  doneOn: { type: [String], default: [] },
  order: { type: Number, default: 0 },
  pushedAt: { type: String, default: '' }, // 'YYYY-MM-DD HH:MM' of the last phone notification sent
}, { timestamps: true })));

// Monk mode: a 21, 30 or 90 day run of daily rules
export const Challenge = mongoose.model('Challenge', json(new mongoose.Schema({
  ...own,
  name: { type: String, default: 'Monk mode', maxlength: 60 },
  days: { type: Number, enum: [21, 30, 90], required: true },
  start: { type: String, required: true }, // YYYY-MM-DD
  rules: { type: [{ id: String, label: String, _id: false }], default: [] },
  checks: { type: Map, of: [String], default: {} }, // date → ids of rules kept
  notes: { type: Map, of: String, default: {} }, // date → a line about the day
  why: { type: String, default: '', maxlength: 500 },
  status: { type: String, enum: ['active', 'done', 'stopped'], default: 'active' },
}, { timestamps: true })));

// Learning: backtesting, study, courses, reading, chart review
export const LearnLog = mongoose.model('LearnLog', json(new mongoose.Schema({
  ...own,
  date: { type: String, required: true },
  kind: { type: String, enum: ['backtest', 'study', 'course', 'reading', 'review', 'other'], default: 'backtest' },
  minutes: { type: Number, required: true },
  topic: { type: String, default: '', maxlength: 120 },
  trades: Number, wins: Number, r: Number, // backtest sample
  note: { type: String, default: '', maxlength: 1000 },
}, { timestamps: true })));
