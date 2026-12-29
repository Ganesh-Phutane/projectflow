import { Role } from '@prisma/client';
import { hashPassword } from '../../src/common/password';
import { TestApp } from './app';

let counter = 0;
export const uniq = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

export const PASSWORD = 'Test-Password-123';

/** YYYY-MM-DD relative to today (UTC), so date-dependent tests never go stale. */
export const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export interface Actor {
  id: string;
  email: string;
  name: string;
  role: Role;
  token: string; // access token
}

/** Platform Super Admin (not created through the API; it is seeded, like `npm run db:seed`). */
export async function seedSuperAdmin(t: TestApp): Promise<Actor> {
  const email = `super.${uniq()}@pf.test`;
  const user = await t.prisma.user.create({
    data: { email, name: 'Super Admin', role: 'SUPER_ADMIN', passwordHash: await hashPassword(PASSWORD) },
  });
  return { id: user.id, email, name: user.name, role: 'SUPER_ADMIN', token: await loginToken(t, email) };
}

export async function loginToken(t: TestApp, email: string, password = PASSWORD): Promise<string> {
  const res = await t.c.post('/auth/login', null, { email, password }).expect(200);
  return res.body.accessToken as string;
}

/** Follow the e-mailed invitation link exactly like a new employee would. */
export async function activate(t: TestApp, email: string, name: string, role: Role): Promise<Actor> {
  const token = t.mail.tokenFor(email);
  const res = await t.c.post('/auth/accept-invite', null, { token, name, password: PASSWORD }).expect(201);
  return { id: res.body.user.id, email, name, role, token: res.body.accessToken };
}

export async function createOrg(t: TestApp, superAdmin: Actor, label: string): Promise<{ orgId: string; admin: Actor }> {
  const adminEmail = `admin.${uniq()}@pf.test`;
  const res = await t.c
    .post('/admin/organizations', superAdmin.token, { name: `${label} ${uniq()}`, adminName: `${label} Admin`, adminEmail })
    .expect(201);
  const admin = await activate(t, adminEmail, `${label} Admin`, 'ORG_ADMIN');
  return { orgId: res.body.organization.id as string, admin };
}

export async function inviteUser(t: TestApp, inviter: Actor, role: Role, name: string): Promise<Actor> {
  const email = `${role.toLowerCase()}.${uniq()}@pf.test`;
  await t.c.post('/users/invitations', inviter.token, { email, name, role }).expect(201);
  return activate(t, email, name, role);
}

export interface Team {
  orgId: string;
  admin: Actor;
  pm: Actor;
  lead: Actor;
  alice: Actor; // member
  bob: Actor; // member
  viewer: Actor;
}

/** One organization with one person per role. */
export async function buildOrg(t: TestApp, superAdmin: Actor, label = 'Acme'): Promise<Team> {
  const { orgId, admin } = await createOrg(t, superAdmin, label);
  const pm = await inviteUser(t, admin, 'PROJECT_MANAGER', 'Pat Manager');
  const lead = await inviteUser(t, admin, 'TEAM_LEAD', 'Lee Lead');
  const alice = await inviteUser(t, admin, 'MEMBER', 'Alice Dev');
  const bob = await inviteUser(t, admin, 'MEMBER', 'Bob Tester');
  const viewer = await inviteUser(t, admin, 'VIEWER', 'Vic Viewer');
  return { orgId, admin, pm, lead, alice, bob, viewer };
}

export async function createProject(
  t: TestApp,
  by: Actor,
  p: { managerId: string; memberIds: string[]; name?: string; key?: string; visibility?: 'PRIVATE' | 'ORGANIZATION' },
) {
  const res = await t.c
    .post('/projects', by.token, {
      name: p.name ?? `Project ${uniq()}`,
      key: p.key,
      managerId: p.managerId,
      category: 'SOFTWARE_DEVELOPMENT',
      priority: 'MEDIUM',
      status: 'ACTIVE',
      startDate: '2026-01-01',
      visibility: p.visibility ?? 'PRIVATE',
      memberIds: p.memberIds,
    })
    .expect(201);
  return res.body as { id: string; key: string; statuses: { id: string; name: string; category: string }[]; members: { id: string }[] };
}

export async function createIssue(
  t: TestApp,
  by: Actor,
  projectId: string,
  body: Record<string, unknown> = {},
) {
  const res = await t.c.post('/issues', by.token, { projectId, type: 'TASK', summary: `Task ${uniq()}`, ...body }).expect(201);
  return res.body as {
    id: string;
    key: string;
    status: { id: string; name: string; category: string };
    assignee: { id: string } | null;
    statuses: { id: string; name: string; category: string }[];
  };
}

export const statusId = (p: { statuses: { id: string; name: string }[] }, name: string) => p.statuses.find((s) => s.name === name)!.id;
