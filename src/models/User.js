import mongoose from 'mongoose';
import { config } from '../config.js';

/** Usernames listed in ADMIN_USERNAMES are always admins */
export const isAdminName = (u) => config.adminUsernames.includes(String(u || '').toLowerCase());
/** The super admin (SUPER_ADMINS, the owner by default) */
export const isSuperName = (u) => config.superAdmins.includes(String(u || '').toLowerCase());
/** Effective role: superadmin > admin (by name or saved role) > user */
export const roleFor = (u) => (isSuperName(u?.username) ? 'superadmin' : isAdminName(u?.username) ? 'admin' : u?.role === 'admin' ? 'admin' : 'user');

export const DEFAULT_CHECKLIST = [
  'Have you done your high timeframe?',
  'Do you have that FVG gap?',
  'Do we have an inverse to the upside?',
  'Did we think about this entry before entering?',
];

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 24 },
    displayName: { type: String, trim: true, maxlength: 40 },
    passwordHash: { type: String, required: true, select: false },
    bio: { type: String, maxlength: 200, default: '' },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    // What this admin can open (journal pages, Terminal screens). Not set = everything.
    perms: { type: [String], default: undefined },
    accessLevel: { type: String, maxlength: 20, default: undefined },
    settings: {
      checklist: { type: [String], default: DEFAULT_CHECKLIST },
      breakEven: { type: Number, default: 0 }, // |pnl| <= this counts as break-even
      guardrails: {
        enabled: { type: Boolean, default: false },
        dailyLossLimit: { type: Number, default: 0 },
        maxTradesPerDay: { type: Number, default: 0 },
        lock: { type: Boolean, default: true }, // past a limit, logging a trade needs a written reason
        inLossLimit: { type: Number, default: 0 }, // Indian markets, ₹
        inMaxTrades: { type: Number, default: 0 },
        maxLossStreak: { type: Number, default: 2 }, // losses in a row before a forced break
        cooldownMin: { type: Number, default: 30 },
      },
      progressGoals: { type: mongoose.Schema.Types.Mixed, default: undefined },
      hiddenPages: { type: [String], default: undefined }, // My pages: pages switched off in the menus
      home: { type: mongoose.Schema.Types.Mixed, default: undefined }, // Home sections: order and which are hidden
      india: { type: mongoose.Schema.Types.Mixed, default: undefined }, // Indian broker fees
      learnGoal: { type: Number, default: undefined }, // daily learning minutes
      notify: { type: mongoose.Schema.Types.Mixed, default: undefined }, // morning brief / evening check-in times
      tagline: { type: String, maxlength: 60, default: undefined }, // shown under your name on Profile
      avatar: { type: String, maxlength: 400_000, default: undefined }, // small JPEG data URL
      donts: { type: [String], default: [] }, // trader's own 'never do this' list
      // Admin personal tracking: lifestyle targets/habits/diet plan, money settings (₹ per $ etc.)
      life: { type: mongoose.Schema.Types.Mixed, default: undefined },
      finance: { type: mongoose.Schema.Types.Mixed, default: undefined },
      layouts: { type: mongoose.Schema.Types.Mixed, default: undefined }, // page layouts (drag & resize)
      scope: { type: String, enum: ['evals', 'funded'], default: undefined }, // Evals / Funded view, same on every device
      country: { type: String, maxlength: 2, default: undefined }, // ISO code, for the flag on the leaderboard
      customFirms: { type: mongoose.Schema.Types.Mixed, default: undefined }, // firms you added or edited
      terminal: { type: mongoose.Schema.Types.Mixed, default: undefined }, // Terminal watchlists and preferences
      coach: {
        enabled: { type: Boolean, default: true },
        lookback: { type: Number, default: 5 },
      },
      tags: {
        playbooks: { type: [String], default: ['Reversal', 'Continuation', 'Retracement', 'Manipulation'] },
        targets: { type: [String], default: ['Liquidity sweep', 'Equal highs', 'Equal lows', 'Session liquidity', 'Major high', 'Major low'] },
        confluences: { type: [String], default: ['FVG', 'Order block', 'Breaker', 'Equilibrium', 'Imbalance', 'Liquidity sweep'] },
        confirmations: { type: [String], default: ['iFVG', 'Market structure shift', 'Retest', 'Rejection'] },
        bonus: { type: [String], default: ['SMT', 'CISD', 'Displacement'] },
        exitReasons: { type: [String], default: [] },
      },
    },
    goals: {
      week: { type: String, default: '' },
      month: { type: String, default: '' },
      year: { type: String, default: '' },
      life: { type: String, default: '' },
      why: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (_d, r) => {
    r.id = String(r._id);
    delete r._id;
    delete r.__v;
    delete r.passwordHash;
    r.role = roleFor(r);
    if (r.role !== 'admin') delete r.perms; // only admins have a list; super admins and users don't need one
    return r;
  },
});

export const User = mongoose.model('User', userSchema);
