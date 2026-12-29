import { URL } from 'node:url';

/** The API tests run in their own PostgreSQL schema so they can never touch real data in `public`. */
export const TEST_SCHEMA = 'pf_test';

export function prepareEnv(): { url: string } {
  try {
    process.loadEnvFile('.env'); // does not override variables that are already set
  } catch {
    /* no .env: rely on real environment variables */
  }
  const base = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!base) {
    throw new Error('Set DATABASE_URL in backend/.env (or TEST_DATABASE_URL) to run the API tests. See README.md > Database setup.');
  }
  const u = new URL(base);
  u.searchParams.set('schema', TEST_SCHEMA);
  const url = u.toString();

  process.env.DATABASE_URL = url;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET ??= 'e2e-only-secret-e2e-only-secret-0123456789abcdef';
  if (process.env.JWT_SECRET.length < 32) process.env.JWT_SECRET = 'e2e-only-secret-e2e-only-secret-0123456789abcdef';
  process.env.SCRYPT_COST = '1024'; // fast hashing in tests only
  process.env.SCHEDULER_ENABLED = 'false';
  process.env.EXPOSE_DEV_LINKS = 'false'; // tests read links from the captured e-mails, like a real user would
  process.env.THROTTLE_AUTH_LIMIT ??= '10000';
  process.env.THROTTLE_GLOBAL_LIMIT ??= '1000000';
  process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
  delete process.env.SMTP_HOST;
  return { url };
}
