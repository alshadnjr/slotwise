import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { logger } from './lib/logger.js';
import { sweepShared } from './lib/sweep.js';

await connectDb(config.mongoUri);
const server = createApp().listen(config.port, () => {
  logger.info({ port: config.port }, 'Slotwise API is listening');
});
if (config.verifyEmailIgnored) {
  logger.warn(
    'VERIFY_EMAIL is off: it needs BREVO_API_KEY or SMTP_URL, and a real domain in ALLOWED_EMAIL_DOMAINS',
  );
}
setInterval(() => void sweepShared(), config.sweepIntervalMs).unref();

function shutdown(signal: string) {
  logger.info({ signal }, 'shutting down');
  server.close(() => void disconnectDb().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
