import { Router } from 'express';
import { subscribe, snapshot, status } from '../lib/terminal/hub.js';
import { history, macro, cot, breadth, equity, calendar, bars } from '../lib/terminal/data.js';
import { US_STOCKS, IN_STOCKS, WORLD } from '../lib/terminal/universe.js';

// Everything under /api/terminal is admin-only (see app.js)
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
r.get('/macro', send(() => macro()));
r.get('/cot', send(() => cot()));
r.get('/breadth', send(async (req) => breadth(req.query.basket === 'in' ? 'in' : 'us')));
r.get('/equity', send((req) => equity(req.query.symbol)));
r.get('/calendar', send(() => calendar()));
r.get('/bars', send((req) => bars(req.query.symbol, req.query.interval || '1d', req.query.years)));
r.get('/universe', (req, res) => res.json({ world: WORLD, us: US_STOCKS, in: IN_STOCKS }));
export default r;
