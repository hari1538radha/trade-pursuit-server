// Admin-only personal tracking API (mounted behind requireAdmin).
import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { FinEntry, Emi, PropPurchase, PropPayout, PropUpcoming, DayLog, Holding, Todo, Challenge, LearnLog } from '../models/Personal.js';
import { askJSON, FOOD_PROMPT, tidyFood, REVIEW_PROMPT, tidyReview, aiStatus } from '../lib/gemini.js';
import { HttpError, parse, isObjectId } from '../lib/http.js';
import { requireSuper } from '../middleware/auth.js';
import { REVIEW_SOURCE, REVIEW_PURCHASES, REVIEW_PAYOUTS } from '../data/payoutReview.js';

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ym = z.string().regex(/^\d{4}-\d{2}$/);
const str = (n) => z.string().trim().max(n);
const num = z.number().finite();

/** Standard list / create / update / delete for one model */
function crud(r, path, Model, schema, sort = { date: -1, createdAt: -1 }) {
  r.get(path, async (req, res) => {
    const q = { user: req.userId };
    if (req.query.from || req.query.to) q.date = { ...(req.query.from && { $gte: String(req.query.from) }), ...(req.query.to && { $lte: String(req.query.to) }) };
    res.json({ items: (await Model.find(q).sort(sort).limit(5000)).map((d) => d.toJSON()) });
  });
  r.post(path, async (req, res) => {
    const b = parse(schema, req.body);
    res.status(201).json({ item: (await Model.create({ ...b, user: req.userId })).toJSON() });
  });
  r.put(`${path}/:id`, async (req, res) => {
    if (!isObjectId(req.params.id)) throw new HttpError(404, 'Not found');
    const b = parse(schema.partial(), req.body);
    const d = await Model.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: b }, { new: true });
    if (!d) throw new HttpError(404, 'Not found');
    res.json({ item: d.toJSON() });
  });
  r.delete(`${path}/:id`, async (req, res) => {
    if (!isObjectId(req.params.id)) throw new HttpError(404, 'Not found');
    await Model.deleteOne({ _id: req.params.id, user: req.userId });
    res.json({ ok: true });
  });
}

const r = Router();

export const entrySchema = z.object({
  kind: z.enum(['expense', 'income']), date: ymd, amount: num.positive(), currency: str(3).optional(),
  category: str(40).optional(), method: str(40).optional(), note: str(300).optional(),
});
export const emiSchema = z.object({
  name: str(60).min(1), lender: str(60).optional(), amount: num.positive(), currency: str(3).optional(),
  dueDay: z.number().int().min(1).max(31).optional(), start: ym, months: z.number().int().min(1).max(600),
  paid: z.array(ym).max(600).optional(), note: str(300).optional(),
});
export const purchaseSchema = z.object({
  date: ymd, firm: str(60).min(1), fee: num.nonnegative(), inr: num.nonnegative().nullable().optional(),
  program: str(60).optional(), size: num.nonnegative().nullable().optional(), status: str(30).optional(), note: str(300).optional(), src: str(80).optional(),
});
export const payoutSchema = z.object({
  date: ymd, firm: str(60).min(1), gross: num.nonnegative(), fee: num.nonnegative().optional(), net: num.nonnegative(),
  charges: z.object({ rise: num.nonnegative().optional(), bank: num.nonnegative().optional(), other: num.nonnegative().optional() }).nullable().optional(),
  inr: num.nonnegative().nullable().optional(), account: str(60).optional(), ref: str(60).optional(), note: str(300).optional(), src: str(80).optional(),
});
const n0 = num.nullable().optional();
export const daySchema = z.object({
  habits: z.record(z.string().max(40), z.boolean()).optional(),
  sleep: n0, workout: n0, steps: n0, water: n0, meditation: n0, screen: n0, mood: n0, energy: n0, weight: n0, calories: n0, protein: n0,
  junk: z.boolean().nullable().optional(),
  meals: z.object({ breakfast: str(300).optional(), lunch: str(300).optional(), dinner: str(300).optional(), snacks: str(300).optional() }).optional(),
  note: str(1000).optional(),
  foods: z.array(z.object({
    name: str(80), qty: str(60).optional(), meal: z.enum(['breakfast', 'lunch', 'dinner', 'snacks']).optional(),
    kcal: num.min(0).max(5000), protein: num.min(0).max(400).optional(), carbs: num.min(0).max(800).optional(), fat: num.min(0).max(400).optional(),
    src: z.enum(['ai', 'manual']).optional(),
  })).max(60).optional(),
  carbs: n0, fat: n0, activeKcal: n0, distance: n0, healthAt: str(30).optional(),
  waist: n0, neck: n0, hip: n0, bodyFat: n0,
});

crud(r, '/money/entries', FinEntry, entrySchema);
crud(r, '/money/emis', Emi, emiSchema, { start: 1, createdAt: 1 });
export const holdingSchema = z.object({
  kind: z.enum(['investment', 'loan']), name: str(60).min(1), where: str(60).optional(), principal: num.positive(),
  rate: num.min(0).max(100), compounding: z.enum(['simple', 'yearly', 'quarterly', 'monthly']).optional(), start: ymd,
  months: z.number().int().min(1).max(600).nullable().optional(), closed: z.boolean().optional(), note: str(300).optional(),
});
crud(r, '/money/holdings', Holding, holdingSchema, { start: -1 });
crud(r, '/props/purchases', PropPurchase, purchaseSchema);
crud(r, '/props/payouts', PropPayout, payoutSchema);
export const upcomingSchema = z.object({
  date: ymd, firm: str(60).min(1), expected: num.nonnegative(), split: num.min(0).max(100).nullable().optional(), method: str(30).optional(),
  accountId: str(40).optional(), account: str(60).optional(), status: z.enum(['pending', 'received', 'denied']).optional(),
  received: num.nonnegative().nullable().optional(), receivedAt: ymd.nullable().optional(), reason: str(200).optional(), firstDate: ymd.nullable().optional(), note: str(300).optional(),
});
crud(r, '/props/upcoming', PropUpcoming, upcomingSchema, { date: 1, createdAt: 1 });

// Bulk import (e.g. a statement or CSV); skips rows already present (same date, firm and amount)
async function importRows(userId, b) {
  const key = (x, amt) => `${x.date}|${x.firm}|${amt}`;
  const have = new Map();
  for (const p of await PropPurchase.find({ user: userId }).lean()) { const k = key(p, p.fee); have.set(k, (have.get(k) || 0) + 1); }
  const seen = new Map(); let added = 0;
  const toAdd = [];
  for (const p of b.purchases) {
    const k = key(p, p.fee); seen.set(k, (seen.get(k) || 0) + 1);
    if (seen.get(k) > (have.get(k) || 0)) toAdd.push({ ...p, user: userId });
  }
  if (toAdd.length) { await PropPurchase.insertMany(toAdd); added += toAdd.length; }
  const havePay = new Set((await PropPayout.find({ user: userId }).lean()).map((p) => key(p, p.net)));
  const pays = b.payouts.filter((p) => !havePay.has(key(p, p.net))).map((p) => ({ ...p, user: userId }));
  if (pays.length) await PropPayout.insertMany(pays);
  return { purchases: toAdd.length, payouts: pays.length, skipped: b.purchases.length - toAdd.length + b.payouts.length - pays.length };
}
const importBody = z.object({ purchases: z.array(purchaseSchema).max(2000).default([]), payouts: z.array(payoutSchema).max(500).default([]) });
r.post('/props/import', async (req, res) => {
  const b = parse(importBody, req.body);
  // the owner's review can't be copied in by other admins (older versions of the page offered it to everyone)
  if (req.role !== 'superadmin' && [...b.purchases, ...b.payouts].some((x) => x.src === REVIEW_SOURCE)) throw new HttpError(403, "That review is the owner's own history and can't be imported here. Add your own purchases and payouts instead.");
  res.json(await importRows(req.userId, b));
});
// Corrects one row imported earlier (found by its old key) when anything in it differs; returns 1 if it changed
async function correct(Model, q, set) {
  const x = await Model.findOne(q).lean();
  if (!x || Object.entries(set).every(([k, v]) => JSON.stringify(x[k] ?? null) === JSON.stringify(v ?? null))) return 0;
  await Model.updateOne({ _id: x._id }, { $set: set });
  return 1;
}
// The owner's review: super admin only (it is the owner's own history).
// Running it again syncs: new statement rows are added, and a row with `was` corrects the one imported earlier
// (found by its old date and amount) in place, so a purchase or payout that was fixed isn't counted twice.
r.post('/props/import-review', requireSuper, async (req, res) => {
  let updated = 0;
  for (const { was, ...p } of REVIEW_PURCHASES.filter((x) => x.was)) {
    updated += await correct(PropPurchase, { user: req.userId, firm: p.firm, date: was.date, fee: was.fee }, { date: p.date, fee: p.fee, inr: p.inr ?? null, note: p.note, src: REVIEW_SOURCE });
  }
  for (const { was, ...p } of REVIEW_PAYOUTS.filter((x) => x.was)) {
    updated += await correct(PropPayout, { user: req.userId, firm: p.firm, date: was.date, net: was.net }, { ...p, src: REVIEW_SOURCE });
  }
  const out = await importRows(req.userId, {
    purchases: REVIEW_PURCHASES.map(({ was, ...p }) => ({ ...p, inr: p.inr ?? null, src: REVIEW_SOURCE })),
    payouts: REVIEW_PAYOUTS.map(({ was, ...p }) => ({ ...p, src: REVIEW_SOURCE })),
  });
  res.json({ ...out, updated, skipped: Math.max(0, out.skipped - updated) });
});

// Lifestyle: one log per day
r.get('/life/days', async (req, res) => {
  const q = { user: req.userId };
  if (req.query.from) q.date = { $gte: String(req.query.from) };
  res.json({ items: (await DayLog.find(q).sort({ date: -1 }).limit(800)).map((d) => d.toJSON()) });
});
r.put('/life/days/:date', async (req, res) => {
  const date = parse(ymd, req.params.date);
  const b = parse(daySchema, req.body);
  const set = {};
  for (const [k, v] of Object.entries(b)) {
    if (k === 'habits' || k === 'meals') for (const [hk, hv] of Object.entries(v)) set[`${k}.${hk}`] = hv;
    else set[k] = v;
  }
  const d = await DayLog.findOneAndUpdate({ user: req.userId, date }, { $set: set }, { new: true, upsert: true, setDefaultsOnInsert: true });
  res.json({ item: d.toJSON() });
});

// To-dos and reminders
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const todoSchema = z.object({
  title: str(120).min(1), note: str(500).optional(), kind: z.enum(['todo', 'reminder']).optional(), list: str(30).optional(),
  date: z.union([ymd, z.literal('')]).optional(), time: z.union([hm, z.literal('')]).optional(),
  repeat: z.enum(['none', 'daily', 'weekdays', 'weekly']).optional(), priority: z.number().int().min(0).max(2).optional(),
  remind: z.boolean().optional(), done: z.boolean().optional(), doneOn: z.array(ymd).max(4000).optional(), order: num.optional(),
});
crud(r, '/life/todos', Todo, todoSchema, { done: 1, order: 1, date: 1, time: 1, createdAt: 1 });

// Monk mode challenges
const ruleSchema = z.object({ id: str(20).min(1), label: str(80).min(1) });
export const challengeSchema = z.object({
  name: str(60).optional(), days: z.union([z.literal(21), z.literal(30), z.literal(90)]), start: ymd,
  rules: z.array(ruleSchema).min(1).max(15), why: str(500).optional(), status: z.enum(['active', 'done', 'stopped']).optional(),
});
crud(r, '/life/challenges', Challenge, challengeSchema, { createdAt: -1 });
// Tick one day: which rules you kept, and a line about the day
r.put('/life/challenges/:id/days/:date', async (req, res) => {
  if (!isObjectId(req.params.id)) throw new HttpError(404, 'Not found');
  const date = parse(ymd, req.params.date);
  const b = parse(z.object({ kept: z.array(str(20)).max(15).optional(), note: str(500).optional() }), req.body);
  const set = {};
  if (b.kept) set[`checks.${date}`] = [...new Set(b.kept)];
  if (b.note != null) set[`notes.${date}`] = b.note;
  const d = await Challenge.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: set }, { new: true });
  if (!d) throw new HttpError(404, 'Not found');
  res.json({ item: d.toJSON() });
});

// Learning log: backtesting, study and screen time spent getting better
export const learnSchema = z.object({
  date: ymd, kind: z.enum(['backtest', 'study', 'course', 'reading', 'review', 'other']).optional(),
  minutes: num.min(1).max(1440), topic: str(120).optional(),
  trades: num.min(0).max(10000).nullable().optional(), wins: num.min(0).max(10000).nullable().optional(), r: num.nullable().optional(),
  note: str(1000).optional(),
});
crud(r, '/life/learn', LearnLog, learnSchema);

// AI (Gemini): at most 60 calls an hour each
const aiLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 60, keyGenerator: (req) => String(req.userId), standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'That is a lot of AI calls this hour. Try again later.' } });
r.post('/life/food-ai', aiLimit, async (req, res) => {
  const b = parse(z.object({ text: str(600).optional(), image: z.string().max(4_000_000).optional(), meal: z.enum(['breakfast', 'lunch', 'dinner', 'snacks']).optional() })
    .refine((x) => x.text || x.image, 'Type the meal or add a photo'), req.body);
  res.json(tidyFood(await askJSON(FOOD_PROMPT(b.text) + (b.meal ? `\nThis was ${b.meal}.` : ''), b.image), b.meal));
});
r.get('/life/ai-status', aiLimit, async (_req, res) => res.json(await aiStatus()));
r.post('/life/ai-review', aiLimit, async (req, res) => {
  const b = parse(z.object({ stats: z.record(z.string(), z.any()) }), req.body);
  if (JSON.stringify(b.stats).length > 20000) throw new HttpError(400, 'stats: too large');
  res.json(tidyReview(await askJSON(REVIEW_PROMPT(b.stats))));
});

export default r;
