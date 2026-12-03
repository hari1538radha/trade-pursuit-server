// Funded (master) account leaderboard. Pure function: the same file runs on the server and in the
// browser preview (client src/lib/leaderboard.js), so keep it free of imports.
// accounts: funded accounts { id, user, name, firmName, size, status, purchasedAt, createdAt, failedAt, payouts[] }
// trades: { user, accounts[], date, pnl, symbol, entryTime, exitTime }
// users: { id, displayName, role, country }
// query: { period: all|month|week, size, firm }

const pad = (n) => String(n).padStart(2, '0');
const ymdOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysBetween = (a, b) => Math.max(0, Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 864e5));
const mins = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
export const shortName = (n = '') => { const p = String(n).trim().split(/\s+/).filter(Boolean); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}` : p[0] || 'Trader'; };

export function leaderboard({ accounts, trades, users, me, query = {}, now = new Date() }) {
  const period = ['week', 'month'].includes(query.period) ? query.period : 'all';
  const today = ymdOf(now);
  const from = period === 'week' ? ymdOf(new Date(now.getTime() - 6 * 864e5)) : period === 'month' ? `${today.slice(0, 7)}-01` : '';
  const size = Number(query.size) || 0;
  const firm = String(query.firm || '');

  const sizes = [...new Set(accounts.map((a) => a.size).filter(Boolean))].sort((a, b) => a - b);
  const firms = [...new Set(accounts.map((a) => a.firmName).filter(Boolean))].sort();
  const accs = accounts.filter((a) => (!size || a.size === size) && (!firm || a.firmName === firm));
  const accIds = new Set(accs.map((a) => a.id));
  const userOf = new Map(users.map((u) => [u.id, u]));

  const byUser = new Map();
  const get = (uid) => {
    if (!byUser.has(uid)) {
      const u = userOf.get(uid) || {};
      byUser.set(uid, { user: uid, name: shortName(u.displayName), country: u.country || '', role: u.role || 'user', me: uid === String(me),
        profit: 0, size: 0, rewards: 0, rewardsCount: 0, biggestReward: 0, allRewards: 0, allRewardsCount: 0, masterDays: 0, accounts: 0, _trades: new Map() });
    }
    return byUser.get(uid);
  };
  for (const a of accs) {
    const row = get(a.user);
    row.accounts++; row.size += a.size || 0;
    const start = a.purchasedAt || String(a.createdAt || '').slice(0, 10) || today;
    row.masterDays = Math.max(row.masterDays, daysBetween(start, a.failedAt || today));
    for (const p of a.payouts || []) {
      row.allRewards += p.amount || 0; row.allRewardsCount++;
      row.biggestReward = Math.max(row.biggestReward, p.amount || 0);
      if (!from || p.date >= from) { row.rewards += p.amount || 0; row.rewardsCount++; }
    }
  }
  for (const t of trades) {
    if (from && t.date < from) continue;
    const on = (t.accounts || []).filter((x) => accIds.has(x));
    if (!on.length) continue;
    const row = get(t.user);
    row.profit += (t.pnl || 0) * on.length; // a copied trade pays on each account
    row._trades.set(t.id || `${t.date}${t.entryTime}${t.pnl}`, t);
  }

  const rows = [...byUser.values()].map((r) => {
    const ts = [...r._trades.values()].sort((a, b) => (a.date + (a.entryTime || '')).localeCompare(b.date + (b.entryTime || '')));
    const wins = ts.filter((t) => t.pnl > 0), losses = ts.filter((t) => t.pnl < 0);
    const sym = new Map(); for (const t of ts) if (t.symbol) sym.set(t.symbol, (sym.get(t.symbol) || 0) + 1);
    const durs = ts.map((t) => { const a = mins(t.entryTime), b = mins(t.exitTime); return a == null || b == null ? null : (b - a + 1440) % 1440; }).filter((v) => v != null && v > 0);
    let streak = 0, worst = 0; for (const t of ts) { streak = t.pnl < 0 ? streak + 1 : 0; worst = Math.max(worst, streak); }
    const { _trades, ...rest } = r;
    return {
      ...rest,
      profit: Math.round(r.profit * 100) / 100,
      profitPct: r.size ? (r.profit / r.size) * 100 : 0,
      trades: ts.length, wins: wins.length, losses: losses.length,
      winRatio: wins.length + losses.length ? (wins.length / (wins.length + losses.length)) * 100 : 0,
      avgWin: wins.length ? wins.reduce((s, t) => s + t.pnl, 0) / wins.length : 0,
      avgLoss: losses.length ? losses.reduce((s, t) => s + t.pnl, 0) / losses.length : 0,
      pair: [...sym.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '',
      avgMinutes: durs.length ? Math.round(durs.reduce((s, v) => s + v, 0) / durs.length) : null,
      lossStreak: worst,
    };
  }).filter((r) => r.trades > 0 || r.rewards > 0).sort((a, b) => b.profit - a.profit);

  const top = (key) => { const r = [...byUser.values()].filter((x) => x[key] > 0).sort((a, b) => b[key] - a[key])[0]; return r ? { name: r.name, country: r.country, value: r[key], me: r.me } : null; };
  return {
    period, from, sizes, firms, rows,
    records: {
      totalRewards: top('allRewards'),
      longestMaster: top('masterDays'),
      biggestReward: top('biggestReward'),
      rewardsCount: top('allRewardsCount'),
    },
  };
}
