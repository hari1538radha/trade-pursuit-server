// What an admin can open. The super admin always has everything.
// An admin with no list saved (perms undefined) keeps full access, so nobody loses access on upgrade.

export const JOURNAL_PERMS = [
  ['options', 'Options'], ['stocks', 'Stocks'], ['goldbach', 'Goldbach'], ['levels', 'Daily levels'],
  ['notes', 'Notes'], ['quiz', 'Quiz'], ['calm', 'Calm'], ['payouts', 'Payouts'], ['money', 'Money'],
  ['lifestyle', 'Lifestyle'], ['traders', 'Traders (read every journal)'],
];
export const TERMINAL_MODULES = ['GLOBE', 'MON', 'HEAT', 'MOVE', 'WATCH', 'CHART', 'PERF', 'FXC', 'NEWS', 'ECO', 'REGIME', 'CAL', 'DESK', 'SECT', 'BRDTH', 'SENT', 'FLOW', 'EQ', 'SCORE', 'QUANT', 'RISK', 'LEARN'];
export const TERMINAL_PERMS = TERMINAL_MODULES.map((m) => `terminal:${m}`);
export const ALL_PERMS = [...JOURNAL_PERMS.map(([k]) => k), ...TERMINAL_PERMS];
const KNOWN = new Set(ALL_PERMS);

/** Ready-made access levels the super admin can pick, then fine-tune */
export const LEVELS = {
  full: { label: 'Full admin', perms: ALL_PERMS },
  terminal: { label: 'Terminal only', perms: TERMINAL_PERMS },
  journal: { label: 'Journal tools only', perms: JOURNAL_PERMS.map(([k]) => k).filter((k) => k !== 'traders') },
  markets: { label: 'Markets viewer', perms: ['terminal:GLOBE', 'terminal:MON', 'terminal:HEAT', 'terminal:MOVE', 'terminal:WATCH', 'terminal:CHART', 'terminal:PERF', 'terminal:FXC', 'terminal:NEWS', 'terminal:SECT', 'terminal:BRDTH', 'terminal:EQ', 'terminal:LEARN', 'levels', 'stocks'] },
};

export const cleanPerms = (list) => [...new Set((list || []).filter((p) => KNOWN.has(p)))];

/** Does this role + permission list allow key? */
export function allows(role, perms, key) {
  if (role === 'superadmin') return true;
  if (role !== 'admin') return false;
  if (!Array.isArray(perms)) return true; // never restricted: full access
  return perms.includes(key);
}
export const allowsAny = (role, perms, keys) => keys.some((k) => allows(role, perms, k));
