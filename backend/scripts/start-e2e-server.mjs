/**
 * Starts the compiled API (dist/main.js) against the ISOLATED `pf_test` schema, for the browser tests
 * in ../frontend/e2e, so that test companies never appear in your real data.
 *
 *   npm run build
 *   npm run seed:e2e     # once: creates the Super Admin inside pf_test (from SUPER_ADMIN_* in .env)
 *   npm run start:e2e    # leave running while `npx playwright test` runs in ../frontend
 *
 * The test schema is created by `npm run test:e2e` (API tests); run those first.
 */
import { spawnSync } from 'node:child_process';

try {
  process.loadEnvFile('.env');
} catch {
  console.error('backend/.env not found.');
  process.exit(1);
}
const url = new URL(process.env.DATABASE_URL ?? '');
const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
if (!/projectflow/i.test(database)) {
  console.error(`Refusing to start: database "${database}" does not look like this project's database.`);
  process.exit(1);
}
url.searchParams.set('schema', 'pf_test');
process.env.DATABASE_URL = url.toString();
process.env.THROTTLE_AUTH_LIMIT ??= '1000'; // browser tests sign in many users
process.env.THROTTLE_GLOBAL_LIMIT ??= '100000';
process.env.SCHEDULER_ENABLED ??= 'false';

if (process.argv.includes('--seed')) {
  const r = spawnSync('npx', ['tsx', 'prisma/seed.ts'], { stdio: 'inherit', shell: true, env: process.env });
  process.exit(r.status ?? 1);
}

console.log(`Starting API on schema "pf_test" of database "${database}" (not your real data).`);
await import('../dist/main.js');
