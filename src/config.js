import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpires: process.env.JWT_EXPIRES || '30d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  isProd: process.env.NODE_ENV === 'production',
  // Comma-separated usernames that are always admins (the first admin). Others can be promoted in the app.
  adminUsernames: (process.env.ADMIN_USERNAMES || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  // The super admin: the only account that can make admins and choose what each admin can open.
  // Defaults to the owner's username; SUPER_ADMINS (comma-separated) overrides it.
  // Google Gemini for the food log (calories from a typed meal or a photo) and the coach review
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-flash-latest', // Google's alias for its newest Flash; if it fails the server finds another
  // Web push (reminders on iPhone Home Screen web apps and desktop browsers). Make keys with: npm run vapid
  vapidPublic: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivate: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:noreply@trade-pursuit.app',
  superAdmins: (process.env.SUPER_ADMINS || 'hari1234').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
};

if (config.isProd && config.jwtSecret === 'dev-only-secret-change-me') {
  throw new Error('JWT_SECRET must be set in production');
}
