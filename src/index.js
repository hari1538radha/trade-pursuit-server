import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';

if (!config.mongoUri) {
  console.error('MONGODB_URI is missing. Copy server/.env.example to server/.env and paste your Atlas connection string.');
  process.exit(1);
}

await mongoose.connect(config.mongoUri, { maxPoolSize: 20 });
console.log('MongoDB connected');
createApp().listen(config.port, () => console.log(`API on http://localhost:${config.port}`));

// Keep NSE end-of-day data current while the server is awake.
const { ensureFresh } = await import('./lib/market/eod.js');
setTimeout(() => ensureFresh().catch(() => {}), 30_000);
setInterval(() => ensureFresh().catch(() => {}), 30 * 60_000);

// Save today's currency strength (currency-strength.com) to MongoDB every 5 minutes while the server is awake
const { fxStrength } = await import('./lib/terminal/data.js');
setTimeout(() => fxStrength().catch(() => {}), 20_000);
setInterval(() => fxStrength().catch(() => {}), 5 * 60_000);

// Server-side option-chain recorder (Sensibull, 3s, market hours)
const { startRecorder } = await import('./lib/market/recorder.js');
startRecorder();

// To-do reminders as phone notifications (Web Push): checked every minute while the server is awake
const { sendDueReminders, pushReady } = await import('./lib/push.js');
if (pushReady()) setInterval(() => sendDueReminders().catch((e) => console.error('reminders:', e.message)), 60_000);
else console.log('Reminder notifications are off: set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (npm run vapid)');
