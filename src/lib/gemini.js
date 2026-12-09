// Google Gemini, used for two things: reading meals (typed or photographed) into calories and
// macros, and a short coach review of your discipline numbers. The key stays on the server.
import { config } from '../config.js';
import { HttpError } from './http.js';

let fetcher = (...a) => fetch(...a);
/** Tests swap the network call out */
export const _setFetch = (f) => { fetcher = f || ((...a) => fetch(...a)); };

const clean = (t) => String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
let working = null; // the model that last answered, so later calls go straight to it

/** Readable reason from a Gemini error body */
const reason = (status, data) => {
  const m = data?.error?.message || `error ${status}`;
  if (/API key not valid|API_KEY_INVALID/i.test(m)) return 'the API key is not valid. Copy it again from aistudio.google.com/apikey into GEMINI_API_KEY on Render.';
  if (status === 403) return `access denied (${m}). Check the key isn't restricted to other APIs, and that the Generative Language API is on for its project.`;
  return m;
};
const notFound = (status, data) => status === 404 || (status === 400 && /not found|is not supported|unknown name|model/i.test(data?.error?.message || ''));
const noFreeQuota = (status, data) => status === 429 && /limit: ?0|free_tier|FreeTier/i.test(JSON.stringify(data?.error || {}));

/** Flash models this key can use, newest first (Flash before Flash-Lite) */
export async function flashModels() {
  const res = await fetcher(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': config.geminiKey }, signal: AbortSignal.timeout(15_000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(res.status === 429 ? 429 : 502, `Gemini: ${reason(res.status, data)}`);
  const ver = (n) => (n.match(/(\d+(?:\.\d+)?)/) || [0, 0])[1] * 1;
  return (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /flash/.test(n) && !/image|tts|audio|live|embedding|thinking-exp|preview-\d{2}-\d{2}$/.test(n))
    .sort((a, b) => Number(/lite/.test(a)) - Number(/lite/.test(b)) || ver(b) - ver(a) || a.length - b.length);
}

async function call(model, parts, json) {
  try {
    const res = await fetcher(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], ...(json && { generationConfig: { responseMimeType: 'application/json' } }) }),
      signal: AbortSignal.timeout(45_000),
    });
    return { res, data: await res.json().catch(() => ({})) };
  } catch (e) {
    throw new HttpError(502, `Couldn't reach Gemini (${e.name === 'TimeoutError' ? 'timed out' : e.message})`);
  }
}

/**
 * Ask Gemini for JSON. image: a data URL (jpeg/png/webp/heic), optional.
 * If the configured model is gone or has no free quota, it finds another Flash model this key can use.
 */
export async function askJSON(prompt, image) {
  if (!config.geminiKey) throw new HttpError(503, 'AI is not set up yet: add GEMINI_API_KEY to the server environment on Render, then let it redeploy');
  const parts = [{ text: prompt }];
  if (image) {
    const m = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(image);
    if (!m) throw new HttpError(400, 'image: send a data URL (data:image/jpeg;base64,…)');
    parts.push({ inlineData: { mimeType: m[1].toLowerCase(), data: m[2] } });
  }
  const tried = new Set();
  let queue = [working || config.geminiModel];
  let last = null;
  for (let i = 0; i < 4 && queue.length; i++) {
    const model = queue.shift();
    if (tried.has(model)) { i--; continue; }
    tried.add(model);
    let { res, data } = await call(model, parts, true);
    // Some models reject JSON mode: ask again without it
    if (res.status === 400 && /response_?mime_?type|JSON mode/i.test(data?.error?.message || '')) ({ res, data } = await call(model, parts, false));
    if (res.ok) {
      working = model;
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      try { return JSON.parse(clean(text)); } catch { throw new HttpError(502, 'Gemini answered in a shape I could not read. Try again.'); }
    }
    last = { status: res.status, data, model };
    if (notFound(res.status, data) || noFreeQuota(res.status, data)) {
      if (working === model) working = null;
      if (!queue.length) queue = (await flashModels()).filter((x) => !tried.has(x));
      continue;
    }
    break; // a real error (bad key, quota, overload): report it
  }
  const st = last?.status;
  throw new HttpError(st === 429 ? 429 : st === 503 ? 503 : 502, `Gemini (${last?.model}): ${reason(st, last?.data)}`);
}

/** For the app's "Check AI" button: is the key there and does a tiny request work? */
export async function aiStatus() {
  if (!config.geminiKey) return { configured: false, ok: false, error: 'GEMINI_API_KEY is not set on the server (Render → Environment), or the server has not redeployed since.' };
  try {
    const out = await askJSON('Answer only with this JSON: {"ok":true}');
    return { configured: true, ok: out?.ok === true, model: working };
  } catch (e) { return { configured: true, ok: false, error: e.message, model: working }; }
}
export const _resetModel = () => { working = null; };

const n = (v, max) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? Math.min(Math.round(x * 10) / 10, max) : 0; };
const s = (v, max) => String(v ?? '').trim().slice(0, max);

export const FOOD_PROMPT = (text) => `You are a nutrition estimator for an Indian user. Read the meal ${text ? 'described below' : 'in the photo'}${text ? '' : ' (and any note below)'} and list each food item with realistic portion-based estimates.
Know Indian home and restaurant food well (roti/chapati, rice, dal, sabzi, idli, dosa, sambar, biryani, paneer, curd, chai with sugar, etc.). Assume typical Indian portions and cooking oil unless told otherwise.
Answer ONLY with JSON in this exact shape:
{"items":[{"name":"","qty":"","meal":"breakfast|lunch|dinner|snacks","kcal":0,"protein":0,"carbs":0,"fat":0}],"note":""}
kcal in kilocalories; protein, carbs and fat in grams. qty is a short portion like "2 rotis" or "1 bowl (200 g)". meal is your best guess from the food, or the meal given. note: one short line on what you assumed, or "" if nothing.
${text ? `Meal: """${String(text).slice(0, 600)}"""` : ''}`;

/** Gemini's food answer → safe numbers */
export function tidyFood(out, meal) {
  const items = (Array.isArray(out?.items) ? out.items : []).slice(0, 20).map((i) => ({
    name: s(i.name, 80) || 'Food',
    qty: s(i.qty, 60),
    meal: ['breakfast', 'lunch', 'dinner', 'snacks'].includes(meal) ? meal : ['breakfast', 'lunch', 'dinner', 'snacks'].includes(i.meal) ? i.meal : 'snacks',
    kcal: n(i.kcal, 5000), protein: n(i.protein, 400), carbs: n(i.carbs, 800), fat: n(i.fat, 400), src: 'ai',
  }));
  return { items, note: s(out?.note, 200) };
}

export const REVIEW_PROMPT = (stats) => `You are a calm, direct trading-psychology and discipline coach. The trader wants to be disciplined, unemotional, consistent and to stop revenge trading, while running a monk-mode routine, losing weight and studying daily.
Here are their own numbers for the period (JSON):
${JSON.stringify(stats).slice(0, 12000)}
Write a short review grounded only in these numbers. Don't invent figures. No medical advice; for weight just talk about consistency and the trend.
Answer ONLY with JSON: {"headline":"one sentence","wins":["…"],"fixes":["…"],"tomorrow":["three concrete actions for tomorrow"]}
Keep each line under 25 words. At most 3 wins and 3 fixes.`;

export function tidyReview(out) {
  const list = (x, k) => (Array.isArray(x) ? x : []).slice(0, k).map((v) => s(v, 240)).filter(Boolean);
  return { headline: s(out?.headline, 240), wins: list(out?.wins, 3), fixes: list(out?.fixes, 3), tomorrow: list(out?.tomorrow, 3) };
}
