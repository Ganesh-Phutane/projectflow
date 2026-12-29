import { defineConfig, devices } from '@playwright/test';

/**
 * Browser (UI) regression tests for the PRD scenarios.
 *
 * Prerequisites - the tests do NOT start any servers; start them yourself first:
 *   1. PostgreSQL running, `backend/.env` filled in, `npm run db:deploy` and `npm run db:seed` done
 *      (the Super Admin from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD must exist).
 *   2. Backend:  cd backend  && npm run dev      (http://localhost:3000)
 *   3. Frontend: cd frontend && npm run dev      (http://localhost:5173, proxies /api to the backend)
 *   4. Optional but recommended for test runs: set THROTTLE_AUTH_LIMIT=500 in backend/.env.
 *      Every test creates fresh users, and sign-in/accept-invite endpoints are rate limited
 *      (10 per minute by default). The helpers wait and retry on HTTP 429, but that makes runs slow.
 *
 * The backend must run in development mode (NODE_ENV != production) so invitation responses contain
 * `inviteUrl`; that is how the tests accept invitations without an SMTP server.
 *
 * Uses the system Microsoft Edge (`channel: 'msedge'`), so no browser download is needed.
 *   npm run test:e2e              (or: npx playwright test --ui)
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/global-setup.ts',
  // One worker: the specs share one backend and the auth endpoints are rate limited per IP.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'en-GB',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } }],
});
