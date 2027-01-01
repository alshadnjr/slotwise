import { z } from 'zod';

try {
  // Loads backend/.env when it exists. Real environment variables win.
  process.loadEnvFile();
} catch {
  // No .env file, which is normal on a host such as Render.
}

const list = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(16),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  FRONTEND_ORIGINS: z.string().default('').transform(list),
  ALLOWED_EMAIL_DOMAINS: z
    .string()
    .default('campus.test')
    .transform((value) => list(value.toLowerCase())),
  SMTP_URL: z.string().default(''),
  BREVO_API_KEY: z.string().trim().default(''),
  VERIFY_EMAIL: z.enum(['true', 'false']).default('false'),
  // "Name <address>", or just the address.
  EMAIL_FROM: z
    .string()
    .trim()
    .default('')
    .transform((value) => value || 'no-reply@campus.test')
    .transform((value) => (value.includes('<') ? value : `Slotwise <${value}>`))
    .pipe(z.string().regex(/^[^<>]+ <[^<>\s]+@[^<>\s]+>$/)),
  LOG_LEVEL: z.string().default('info'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // Name the variables only: the values may be secrets.
  const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
  throw new Error(`Missing or invalid environment variables: ${names.join(', ')}`);
}
const env = parsed.data;

/** Names such as campus.test are reserved for examples: no mailbox can ever exist there. */
export const isSampleDomain = (domain: string) => /(^|\.)(test|example|invalid)$/.test(domain);

// Asking for a code that cannot be delivered would lock out every new account, so then the check
// stays off, and server.ts says why in the log.
const realDomains = env.ALLOWED_EMAIL_DOMAINS.filter((domain) => !isSampleDomain(domain));
const canMail = Boolean(env.BREVO_API_KEY || env.SMTP_URL);
const wantsCode = env.VERIFY_EMAIL === 'true';
const verifyEmail = wantsCode && canMail && realDomains.length > 0;

export const config = {
  env: env.NODE_ENV,
  port: env.PORT,
  mongoUri: env.MONGODB_URI,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: '7d',
  cronSecret: env.CRON_SECRET,
  trustProxyHops: env.TRUST_PROXY_HOPS,
  corsOrigins: [
    ...env.FRONTEND_ORIGINS.map((origin) => origin.replace(/\/$/, '')),
    'http://localhost:5173',
  ],
  // With the code on, only addresses that can receive it may sign up. The seeded demo logins stay.
  allowedEmailDomains: verifyEmail ? realDomains : env.ALLOWED_EMAIL_DOMAINS,
  brevoApiKey: env.BREVO_API_KEY,
  smtpUrl: env.SMTP_URL,
  mailTimeoutMs: 8_000,
  emailFrom: env.EMAIL_FROM,
  verifyEmail,
  verifyEmailIgnored: wantsCode && !verifyEmail,
  logLevel: env.LOG_LEVEL,
  bodyLimit: '50kb',
  bcryptCost: 10,
  rateLimits: {
    // Only failures count for login: a whole hostel can share one public address.
    loginPerAccount: { windowMs: 15 * 60_000, limit: 10 },
    loginPerIp: { windowMs: 15 * 60_000, limit: 50 },
    registerPerIp: { windowMs: 15 * 60_000, limit: 20 },
    writes: { windowMs: 60_000, limit: 60 },
  },
  sweepIntervalMs: 60_000,
} as const;

/** Defaults for rules that each resource can override. */
export const defaultRules = {
  maxAdvanceDays: 7,
  maxActivePerUser: 2,
  maxMinutesPerDay: 120,
  lateCancelMinutes: 60,
};

/** Campus-wide rules. */
export const policy = {
  checkInOpensBeforeMinutes: 10,
  checkInClosesAfterMinutes: 15,
  strikeWindowDays: 30,
  strikesToSuspend: 3,
  suspensionDays: 7,
  cancelGraceMinutes: 5,
  offerMinutes: 10,
  reminderBeforeMinutes: 30,
  maxBlockDays: 31,
  emailCodeMinutes: 15,
  emailCodeTries: 5,
  emailCodeResendSeconds: 60,
} as const;
