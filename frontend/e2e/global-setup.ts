import { BASE, call, loadSuperAdmin } from './helpers/api';

/**
 * Fail fast, with an actionable message, if the environment is not ready.
 * Nothing secret is printed: only the HTTP status of the sign-in is reported.
 */
export default async function globalSetup(): Promise<void> {
  let status: number;
  try {
    // Without a cookie the refresh endpoint answers 401 when the whole chain (Vite -> proxy -> API) works.
    const res = await fetch(`${BASE}/api/auth/refresh`, { method: 'POST', headers: { 'X-PF-CSRF': '1' } });
    status = res.status;
  } catch {
    throw new Error(`Cannot reach ${BASE}. Start the backend ("npm run dev" in backend/) and the frontend ("npm run dev" in frontend/) first.`);
  }
  if (status !== 401) {
    throw new Error(`The API is not reachable through ${BASE}/api (got HTTP ${status}). Is the backend running on port 3000 and PostgreSQL available?`);
  }

  const { email, password } = loadSuperAdmin();
  const login = await call('POST', '/auth/login', { body: { email, password } });
  if (login.status !== 200) {
    throw new Error(`Super Admin sign-in failed (HTTP ${login.status}). Check SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD in backend/.env and run "npm run db:seed" in backend/.`);
  }
}
