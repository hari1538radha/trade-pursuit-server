// Google Gemini, used for two things: reading meals (typed or photographed) into calories and
// macros, and a short coach review of your discipline numbers. The key stays on the server.
import { config } from '../config.js';
import { HttpError } from './http.js';

let fetcher = (...a) => fetch(...a);
/** Tests swap the network call out */
export const _setFetch = (f) => { fetcher = f || ((...a) => fetch(...a)); };

const clean = (t) => String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');

/** Ask Gemini for JSON. image: a data URL (jpeg/png/webp/heic), optional. */
export async function askJSON(prompt, image) {
  if (!config.geminiKey) throw new HttpError(503, 'AI is not set up yet: add GEMINI_API_KEY to the server environment');
  const parts = [{ text: prompt }];
  if (image) {
    const m = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(image);
    if (!m) throw new HttpError(400, 'image: send a data URL (data:image/jpeg;base64,…)');
    parts.push({ inlineData: { mimeType: m[1].toLowerCase(), data: m[2] } });
  }
  let res;
  try {
    res = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json' } }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (e) {
    throw new HttpError(502, `Couldn't reach Gemini (${e.name === 'TimeoutError' ? 'timed out' : e.message})`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(res.status === 429 ? 429 : 502, `Gemini: ${data.error?.message || `error ${res.status}`}`);
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  try { return JSON.parse(clean(text)); } catch { throw new HttpError(502, 'Gemini answered in a shape I could not read. Try again.'); }
}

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
