import { z } from 'zod';

// Load .env (Node >= 20.12). A missing file is fine: real environment variables win.
try {
  process.loadEnvFile(process.env.ENV_FILE ?? '.env');
} catch {
  /* no .env file */
}

const bool = (fallback: boolean) =>
  z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === 'true'));

const nodeEnv = (process.env.NODE_ENV ?? 'development') as 'development' | 'test' | 'production';
const isProd = nodeEnv === 'production';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  APP_BASE_URL: z.string().url().optional(),
  COOKIE_SECURE: bool(isProd),
  TRUST_PROXY: bool(false), // set true behind a reverse proxy so req.ip (rate limits, audit) is the real client
  SCRYPT_COST: z.coerce.number().int().min(1024).default(32768),
  SCHEDULER_ENABLED: bool(true),
  SCHEDULER_INTERVAL_MINUTES: z.coerce.number().positive().default(15),
  DUE_SOON_HOURS: z.coerce.number().positive().default(48),
  EXPOSE_DEV_LINKS: bool(!isProd),
  THROTTLE_GLOBAL_LIMIT: z.coerce.number().int().positive().default(300),
  THROTTLE_AUTH_LIMIT: z.coerce.number().int().positive().default(10),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('ProjectFlow <no-reply@projectflow.local>'),
  SUPER_ADMIN_EMAIL: z.string().email().optional(),
  SUPER_ADMIN_PASSWORD: z.string().min(10).optional(),
});

export type Env = z.infer<typeof schema> & { APP_BASE_URL: string };

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}\nSee backend/.env.example`);
  }
  const data = parsed.data;
  return { ...data, APP_BASE_URL: data.APP_BASE_URL ?? data.FRONTEND_ORIGIN };
}

export const env: Env = load();
