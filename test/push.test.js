// Reminder notifications: which to-dos are due, time zones, and the push routes. No database needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const { dueTodos, localNow, todoOn, payloadFor } = await import('../src/lib/push.js');
const app = createApp();
const auth = `Bearer ${jwt.sign({ sub: '64b000000000000000000021', u: 'ak' }, config.jwtSecret)}`;

// 19:05 in India = 13:35 UTC
const at1905 = new Date('2026-12-09T13:35:00Z');

test('local time follows the phone time zone', () => {
  assert.deepEqual(localNow('Asia/Kolkata', at1905), { day: '2026-12-09', min: 19 * 60 + 5 });
  assert.deepEqual(localNow('America/New_York', at1905), { day: '2026-12-09', min: 8 * 60 + 35 });
  assert.equal(localNow('Not/AZone', at1905).day, '2026-12-09'); // falls back to India
});

test('due reminders: on time, catch-up window, sent once, repeats and done', () => {
  const base = { remind: true, repeat: 'none', date: '2026-12-09', done: false, pushedAt: '' };
  const ids = (xs) => dueTodos(xs, 'Asia/Kolkata', at1905).map((x) => x.t.id);
  assert.deepEqual(ids([{ ...base, id: 'a', time: '19:00' }]), ['a']);
  assert.deepEqual(ids([{ ...base, id: 'late', time: '18:40' }]), []); // past the 15-minute window
  assert.deepEqual(ids([{ ...base, id: 'soon', time: '19:30' }]), []);
  assert.deepEqual(ids([{ ...base, id: 'sent', time: '19:00', pushedAt: '2026-12-09 19:00' }]), []);
  assert.deepEqual(ids([{ ...base, id: 'off', time: '19:00', remind: false }]), []);
  assert.deepEqual(ids([{ ...base, id: 'done', time: '19:00', done: true }]), []);
  assert.deepEqual(ids([{ ...base, id: 'tomorrow', time: '19:00', date: '2026-12-10' }]), []);
  assert.deepEqual(ids([{ ...base, id: 'daily', time: '19:00', repeat: 'daily', date: '', doneOn: ['2026-12-08'] }]), ['daily']);
  assert.deepEqual(ids([{ ...base, id: 'dailyDone', time: '19:00', repeat: 'daily', doneOn: ['2026-12-09'] }]), []);
  // Yesterday's stamp doesn't block today's repeat
  assert.deepEqual(ids([{ ...base, id: 'again', time: '19:00', repeat: 'daily', pushedAt: '2026-12-08 19:00' }]), ['again']);
  assert.equal(todoOn({ repeat: 'weekdays' }, '2026-12-13'), false); // Sunday
  assert.equal(todoOn({ repeat: 'weekly', date: '2026-12-02' }, '2026-12-09'), true); // both Wednesdays
  assert.equal(JSON.parse(payloadFor({ id: 'x', title: 'Backtest', kind: 'reminder' })).title, '⏰ Reminder');
});

test('push routes: sign-in, key, setup and validation', async () => {
  assert.equal((await request(app).get('/api/push/key')).status, 401);
  const keep = [config.vapidPublic, config.vapidPrivate];
  config.vapidPublic = ''; config.vapidPrivate = '';
  assert.equal((await request(app).get('/api/push/key').set('Authorization', auth)).body.key, null);
  const sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'BExampleKey123', auth: 'authkey1' }, tz: 'Asia/Kolkata' };
  assert.equal((await request(app).post('/api/push/subscribe').set('Authorization', auth).send(sub)).status, 503);
  config.vapidPublic = 'BPublicKeyForTests'; config.vapidPrivate = 'private';
  assert.equal((await request(app).get('/api/push/key').set('Authorization', auth)).body.key, 'BPublicKeyForTests');
  assert.equal((await request(app).post('/api/push/subscribe').set('Authorization', auth).send({ ...sub, endpoint: 'http://insecure.example/x' })).status, 400);
  assert.equal((await request(app).post('/api/push/subscribe').set('Authorization', auth).send({ ...sub, tz: 'Mars/Base' })).status, 400);
  assert.equal((await request(app).post('/api/push/subscribe').set('Authorization', auth).send({ endpoint: sub.endpoint })).status, 400);
  [config.vapidPublic, config.vapidPrivate] = keep;
});

test('reminder text: list icon, time, note, priority, repeat, how many more, buttons', () => {
  const p = JSON.parse(payloadFor({ _id: '64b0000000000000000000aa', title: 'Backtest gold S&D', note: '20 trades, London', list: 'Trading', time: '19:00', priority: 2, repeat: 'daily' }, { userId: '64b000000000000000000021', more: 2 }));
  assert.equal(p.title, '📈 Trading · 19:00');
  assert.equal(p.body, 'Backtest gold S&D\n20 trades, London\n⚑ Must do · every day · 2 more today');
  assert.equal(p.url, '/todos?remind=64b0000000000000000000aa');
  assert.deepEqual(p.actions.map((a) => a.action), ['done', 'snooze-5', 'snooze-10']);
  const tok = jwt.verify(p.token, config.jwtSecret);
  assert.equal(tok.todo, '64b0000000000000000000aa');
});

test('snooze, later and notification buttons validate', async () => {
  const as = (m, path) => request(app)[m](path).set('Authorization', auth);
  assert.equal((await as('post', '/api/push/snooze').send({ id: '64b0000000000000000000aa', minutes: 7 })).status, 400);
  assert.equal((await as('post', '/api/push/snooze').send({ id: 'nope', minutes: 5 })).status, 404);
  assert.equal((await request(app).post('/api/push/snooze').send({ id: 'x', minutes: 5 })).status, 401);
  assert.equal((await as('post', '/api/push/later').send({ at: new Date(Date.now() + 3 * 864e5).toISOString(), title: 'x' })).status, 400);
  assert.equal((await as('post', '/api/push/later').send({ at: 'soon', title: 'x' })).status, 400);
  assert.equal((await as('post', '/api/push/later').send({ at: new Date().toISOString(), title: 'x', url: 'https://evil.example' })).status, 400);
  // Buttons work without sign-in but need a valid token
  assert.equal((await request(app).post('/api/push/action').send({ token: 'garbage', action: 'done' })).status, 401);
  assert.equal((await request(app).post('/api/push/action').send({ token: jwt.sign({ sub: 'x', k: 'other' }, config.jwtSecret), action: 'done' })).status, 401);
  assert.equal((await request(app).post('/api/push/action').send({ token: 'x', action: 'snooze-7' })).status, 400);
});
