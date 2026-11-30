import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../lib/http.js';
import { allows, allowsAny } from '../lib/permissions.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), u: user.username }, config.jwtSecret, { expiresIn: config.jwtExpires });
}

export function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Not signed in'));
  try {
    const p = jwt.verify(token, config.jwtSecret);
    req.userId = p.sub;
    req.username = p.u;
    next();
  } catch {
    next(new HttpError(401, 'Session expired, sign in again'));
  }
}

// ---- Roles and permissions ----
// Looked up from the database (cached 30s) so changes apply without signing in again.
const roleCache = new Map();
export const roles = {
  /** -> { role, perms } (perms undefined = everything) */
  async lookup(userId) {
    const { User, roleFor } = await import('../models/User.js');
    const u = await User.findById(userId).select('role username perms').lean();
    if (!u) return null;
    return { role: roleFor(u), perms: u.perms ?? undefined };
  },
  clear(userId) { if (userId) roleCache.delete(String(userId)); else roleCache.clear(); },
};

export async function accessOf(userId) {
  const hit = roleCache.get(String(userId));
  if (hit && Date.now() - hit.at < 30000) return hit.v;
  let v = await roles.lookup(userId);
  if (typeof v === 'string') v = { role: v }; // (tests stub a plain role)
  roleCache.set(String(userId), { at: Date.now(), v });
  return v;
}
export async function roleOf(userId) { return (await accessOf(userId))?.role ?? null; }

const isAdminRole = (r) => r === 'admin' || r === 'superadmin';

/** Build a guard from a check on { role, perms } */
function guard(check, message) {
  return (req, res, next) => {
    const go = async () => {
      const a = await accessOf(req.userId);
      if (!a) return next(new HttpError(401, 'Account not found'));
      if (!isAdminRole(a.role)) return next(new HttpError(403, 'This page is for admins only'));
      if (!check(a, req)) return next(new HttpError(403, message));
      req.role = a.role; req.perms = a.perms;
      next();
    };
    if (!req.userId) return requireAuth(req, res, (e) => (e ? next(e) : go().catch(next)));
    go().catch(next);
  };
}

/** Any admin (or the super admin). Use after requireAuth, or alone: it checks the token first. */
export const requireAdmin = guard(() => true, 'This page is for admins only');
/** Only the super admin */
export const requireSuper = guard((a) => a.role === 'superadmin', 'Only the super admin can do this');
/** An admin who has been given this section */
export const requirePerm = (key) => guard((a) => allows(a.role, a.perms, key), "You don't have access to this section. Ask the super admin.");
/** An admin who has any of these sections */
export const requireAnyPerm = (keys) => guard((a) => allowsAny(a.role, a.perms, keys), "You don't have access to this section. Ask the super admin.");
/** Pick the section from the start of the path: { '/money': 'money', ... } */
export const requirePermByPath = (map) => guard((a, req) => { const k = Object.keys(map).find((p) => req.path.startsWith(p)); return k ? allows(a.role, a.perms, map[k]) : a.role === 'superadmin'; }, "You don't have access to this section. Ask the super admin.");
