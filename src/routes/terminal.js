import { Router } from 'express';
import { requireAnyPerm } from '../middleware/auth.js';
import { subscribe, snapshot, status } from '../lib/terminal/hub.js';
import { history, macro, cot, breadth, equity, calendar, bars, fxStrength, strengthDays, search, quotes } from '../lib/terminal/data.js';
import { US_STOCKS, IN_STOCKS, WORLD } from '../lib/terminal/universe.js';

// Everything under /api/terminal needs at least one Terminal screen (see app.js); some data needs a specific screen
const r = Router();
const send = (fn) => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (e) { res.status(e.status && e.status < 500 ? e.status : 502).json({ error: e.status && e.status < 500 ? e.message : 'This data source is unavailable right now', reason: e.message }); }
};
const SYM = /^[A-Za-z0-9^.\-=&_]{1,25}$/;

r.get('/stream', (req, res) => subscribe(req, res));
r.get('/snapshot', (req, res) => res.json(snapshot()));
r.get('/status', (req, res) => res.json(status()));
r.get('/history', send(async (req) => {
  const symbols = String(req.query.symbols || '').split(',').map((s) => s.trim()).filter((s) => SYM.test(s)).slice(0, 60);
  if (!symbols.length) throw Object.assign(new Error('symbols is required'), { status: 400 });
  return history(symbols, req.query.years);
}));
const T = (...m) => requireAnyPerm(m.map((x) => `terminal:${x}`));
r.get('/macro', T('ECO', 'REGIME', 'DESK', 'CAL', 'SCORE', 'MON'), send(() => macro()));
r.get('/cot', T('FLOW', 'DESK', 'SCORE'), send(() => cot()));
r.get('/breadth', T('BRDTH', 'SCORE'), send(async (req) => breadth(req.query.basket === 'in' ? 'in' : 'us')));
r.get('/equity', T('EQ', 'SCORE', 'RISK'), send((req) => equity(req.query.symbol)));
r.get('/calendar', T('CAL', 'DESK', 'MON'), send(() => calendar()));
r.get('/bars', send((req) => bars(req.query.symbol, req.query.interval || '1d', req.query.years)));
r.get('/fxstrength/days', T('FXC', 'MON', 'GLOBE'), send(() => strengthDays()));
r.get('/fxstrength', T('FXC', 'MON', 'GLOBE'), send((req) => fxStrength(req.query.day ? String(req.query.day) : undefined)));
r.get('/search', send((req) => search(req.query.q)));
r.get('/quotes', send((req) => quotes(req.query.symbols)));
r.get('/universe', (req, res) => res.json({ world: WORLD, us: US_STOCKS, in: IN_STOCKS }));
export default r;
