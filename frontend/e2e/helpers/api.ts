import path from 'node:path';

/**
 * Test-data helpers. Everything is created through the real HTTP API (via the Vite proxy), exactly
 * like a user or an integration would, so every spec builds its own isolated organization.
 */
export const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
/** Password given to every generated test user (they only exist in the developer's local test data). */
export const PASSWORD = 'E2e-Password-123';

export type Role = 'SUPER_ADMIN' | 'ORG_ADMIN' | 'PROJECT_MANAGER' | 'TEAM_LEAD' | 'MEMBER' | 'VIEWER';

export const rnd = () => Math.random().toString(36).slice(2, 8);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The platform Super Admin credentials come from backend/.env and are read at run time only.
 * They are never logged, hard-coded or typed into the UI (so they cannot end up in traces or screenshots):
 * the Super Admin session is created through the API and handed to the browser as a cookie.
 */
export function loadSuperAdmin(): { email: string; password: string } {
  const envFile = process.env.PF_BACKEND_ENV ?? path.resolve(process.cwd(), '../backend/.env');
  try {
    process.loadEnvFile(envFile); // never overrides variables that are already set
  } catch {
    /* the variables may be provided by the real environment instead */
  }
  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(`SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD not found. Set them in ${envFile} (then run "npm run db:seed" in backend/).`);
  }
  return { email, password };
}

export interface ApiResult {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  headers: Headers;
}

/** JSON call through the frontend origin. Waits and retries when the API rate limiter answers 429. */
export async function call(method: string, apiPath: string, opts: { token?: string; body?: unknown } = {}): Promise<ApiResult> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}/api${apiPath}`, {
      method,
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    if (res.status === 429 && attempt < 5) {
      const wait = Number(res.headers.get('retry-after') ?? 15);
      await sleep(Math.min(Number.isFinite(wait) ? wait : 15, 65) * 1000 + 300);
      continue;
    }
    const text = await res.text();
    let body: unknown = text;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      /* not JSON */
    }
    return { status: res.status, body, headers: res.headers };
  }
}

export function expectStatus(res: ApiResult, expected: number | number[], what: string): void {
  const list = Array.isArray(expected) ? expected : [expected];
  if (!list.includes(res.status)) {
    throw new Error(`${what}: expected HTTP ${list.join(' or ')}, got ${res.status} ${JSON.stringify(res.body)?.slice(0, 300)}`);
  }
}

function refreshCookie(res: ApiResult): string {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('pf_refresh='));
  if (!raw) throw new Error('The API did not set a refresh cookie');
  return raw.split(';')[0]!.slice('pf_refresh='.length);
}

// ------------------------------------------------------------------ actors
export interface Actor {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** empty for the Super Admin, whose password is only ever read from backend/.env on demand */
  password: string;
  /** access token for direct API calls (valid 15 minutes) */
  token: string;
  /** httpOnly refresh cookie value; it is single-use, so a browser may adopt it only once */
  refresh: string;
  refreshUsed: boolean;
}

export async function loginActor(email: string, password: string, name: string, role: Role, keepPassword = true): Promise<Actor> {
  const res = await call('POST', '/auth/login', { body: { email, password } });
  expectStatus(res, 200, `Sign in as ${role}`);
  return { id: res.body.user.id, email, name, role, password: keepPassword ? password : '', token: res.body.accessToken, refresh: refreshCookie(res), refreshUsed: false };
}

export async function superAdminActor(): Promise<Actor> {
  const { email, password } = loadSuperAdmin();
  return loginActor(email, password, 'Super Admin', 'SUPER_ADMIN', false);
}

/** A refresh cookie that no browser has used yet (logs in again if the stored one was already consumed). */
export async function takeRefreshCookie(actor: Actor): Promise<string> {
  if (!actor.refreshUsed) {
    actor.refreshUsed = true;
    return actor.refresh;
  }
  const creds = actor.role === 'SUPER_ADMIN' ? loadSuperAdmin() : { email: actor.email, password: actor.password };
  const res = await call('POST', '/auth/login', { body: creds });
  expectStatus(res, 200, `Sign in again as ${actor.role}`);
  actor.token = res.body.accessToken;
  return refreshCookie(res);
}

let cachedSuper: { token: string; at: number } | undefined;
async function superToken(): Promise<string> {
  if (cachedSuper && Date.now() - cachedSuper.at < 10 * 60_000) return cachedSuper.token;
  const sa = await superAdminActor();
  cachedSuper = { token: sa.token, at: Date.now() };
  return sa.token;
}

function inviteToken(res: ApiResult): string {
  const url = res.body?.inviteUrl as string | undefined;
  if (!url) {
    throw new Error('The invitation response has no inviteUrl. Run the backend in development mode (NODE_ENV not "production", EXPOSE_DEV_LINKS not "false").');
  }
  return new URL(url).searchParams.get('token')!;
}

async function acceptInvite(res: ApiResult, name: string, role: Role, email: string): Promise<Actor> {
  const accepted = await call('POST', '/auth/accept-invite', { body: { token: inviteToken(res), name, password: PASSWORD } });
  expectStatus(accepted, 201, `Accept the invitation of ${role}`);
  return { id: accepted.body.user.id, email, name, role, password: PASSWORD, token: accepted.body.accessToken, refresh: refreshCookie(accepted), refreshUsed: false };
}

export const uniqueEmail = (role: string) => `${role.toLowerCase()}.${rnd()}${rnd()}@e2e.projectflow.test`;

/** Super Admin creates an organization; its admin accepts the e-mailed invitation. */
export async function createOrg(label: string): Promise<{ orgId: string; orgName: string; admin: Actor }> {
  const orgName = `${label} ${rnd()}`;
  const email = uniqueEmail('admin');
  const adminName = `${label} Admin`;
  const res = await call('POST', '/admin/organizations', { token: await superToken(), body: { name: orgName, adminName, adminEmail: email } });
  expectStatus(res, 201, 'Create organization');
  return { orgId: res.body.organization.id, orgName, admin: await acceptInvite(res, adminName, 'ORG_ADMIN', email) };
}

/** An organization admin invites a colleague; the colleague accepts the invitation. */
export async function addUser(admin: Actor, role: Role, name: string): Promise<Actor> {
  const email = uniqueEmail(role);
  const res = await call('POST', '/users/invitations', { token: admin.token, body: { email, name, role } });
  expectStatus(res, 201, `Invite ${role}`);
  return acceptInvite(res, name, role, email);
}

export interface Project {
  id: string;
  key: string;
  name: string;
  statuses: { id: string; name: string; category: string }[];
}

export async function createProject(
  by: Actor,
  p: { managerId: string; memberIds: string[]; name?: string; key?: string; visibility?: 'PRIVATE' | 'ORGANIZATION' },
): Promise<Project> {
  const res = await call('POST', '/projects', {
    token: by.token,
    body: {
      name: p.name ?? `Project ${rnd()}`,
      key: p.key,
      managerId: p.managerId,
      category: 'SOFTWARE_DEVELOPMENT',
      priority: 'MEDIUM',
      status: 'ACTIVE',
      startDate: new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10),
      visibility: p.visibility ?? 'PRIVATE',
      memberIds: p.memberIds,
    },
  });
  expectStatus(res, 201, 'Create project');
  return res.body;
}

export interface Issue {
  id: string;
  key: string;
  summary: string;
}

export async function createIssue(by: Actor, projectId: string, body: Record<string, unknown> = {}): Promise<Issue> {
  const res = await call('POST', '/issues', { token: by.token, body: { projectId, type: 'TASK', summary: `Task ${rnd()}`, ...body } });
  expectStatus(res, 201, 'Create task');
  return res.body;
}

/** A random but valid project key, e.g. "WK3F9A". */
export const randomKey = (prefix = 'W') => `${prefix}${rnd().toUpperCase()}`.slice(0, 8);
