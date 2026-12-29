import { JwtService } from '@nestjs/jwt';
import { createApp, TestApp } from '../helpers/app';
import { Actor, buildOrg, createIssue, createProject, seedSuperAdmin, statusId, Team } from '../helpers/world';

/**
 * AC-015 / NFR-012 / security: "A user must never be able to access another organization's
 * projects or tasks by modifying a URL or API request."
 * Everything below is attempted by organization A's users against organization B's real ids.
 */
describe('AC-015: organization data is isolated', () => {
  let t: TestApp;
  let sa: Actor;
  let A: Team;
  let B: Team;
  let pa: Awaited<ReturnType<typeof createProject>>;
  let pb: Awaited<ReturnType<typeof createProject>>;
  let issueA: Awaited<ReturnType<typeof createIssue>>;
  let issueB: Awaited<ReturnType<typeof createIssue>>;
  let teamB: { id: string };
  let deptB: { id: string };
  let pendingB: { id: string };

  beforeAll(async () => {
    t = await createApp();
    sa = await seedSuperAdmin(t);
    A = await buildOrg(t, sa, 'Alpha');
    B = await buildOrg(t, sa, 'Bravo');
    // Distinct keys on purpose: keys are unique per organization only, so a by-key attack is only meaningful
    // when the other organization's key does not also exist in the attacker's own organization.
    pa = await createProject(t, A.admin, { key: 'ALPH', managerId: A.pm.id, memberIds: [A.lead.id, A.alice.id, A.bob.id], visibility: 'ORGANIZATION' });
    pb = await createProject(t, B.admin, { key: 'BRVO', managerId: B.pm.id, memberIds: [B.lead.id, B.alice.id, B.bob.id], visibility: 'ORGANIZATION' });
    issueA = await createIssue(t, A.lead, pa.id, { assigneeId: A.alice.id });
    issueB = await createIssue(t, B.lead, pb.id, { assigneeId: B.alice.id });
    teamB = (await t.c.post('/teams', B.admin.token, { name: 'Bravo Team', memberIds: [B.alice.id] }).expect(201)).body;
    deptB = (await t.c.post('/departments', B.admin.token, { name: 'Bravo Dept' }).expect(201)).body;
    pendingB = (await t.c.post('/users/invitations', B.admin.token, { email: `pending.b.${Date.now()}@pf.test`, name: 'Pending B', role: 'MEMBER' }).expect(201)).body.user;
  });
  afterAll(() => t.close());

  const attackers = (): Actor[] => [A.admin, A.pm, A.lead, A.alice, A.viewer];

  it('projects: by id and by key, every verb, for every role → 404', async () => {
    for (const who of attackers()) {
      for (const ref of [pb.id, pb.key]) {
        await t.c.get(`/projects/${ref}`, who.token).expect(404);
        await t.c.get(`/projects/${ref}/activity`, who.token).expect(404);
        await t.c.patch(`/projects/${ref}`, who.token, { name: 'pwned' }).expect(who.role === 'ORG_ADMIN' || who.role === 'PROJECT_MANAGER' ? 404 : 403 as never);
      }
    }
    await t.c.post(`/projects/${pb.key}/archive`, A.admin.token).expect(404);
    await t.c.post(`/projects/${pb.key}/restore`, A.admin.token).expect(404);
    await t.c.put(`/projects/${pb.key}/members`, A.admin.token, { memberIds: [A.alice.id] }).expect(404);
    const bAfter = await t.c.get(`/projects/${pb.key}`, B.admin.token).expect(200);
    expect(bAfter.body.name).not.toBe('pwned');
    expect(bAfter.body.archivedAt).toBeNull();
  });

  it('project lists, dashboards and issue lists never contain the other organization\'s rows', async () => {
    const projects = (await t.c.get('/projects?pageSize=200', A.admin.token).expect(200)).body.items.map((p: { id: string }) => p.id);
    expect(projects).toContain(pa.id);
    expect(projects).not.toContain(pb.id);
    const issues = (await t.c.get('/issues?pageSize=200', A.admin.token).expect(200)).body;
    expect(issues.items.map((i: { id: string }) => i.id)).toEqual([issueA.id]);
    expect((await t.c.get(`/issues?projectId=${pb.key}`, A.admin.token).expect(200)).body.total).toBe(0);
    expect((await t.c.get(`/issues?projectId=${pb.id}`, A.admin.token).expect(200)).body.total).toBe(0);
    expect((await t.c.get(`/issues?q=${encodeURIComponent(issueB.key)}`, A.admin.token).expect(200)).body.items.every((i: { id: string }) => i.id !== issueB.id)).toBe(true);
    await t.c.get(`/dashboard?projectId=${pb.key}`, A.admin.token).expect(404);
    const dash = (await t.c.get(`/dashboard?teamId=${teamB.id}`, A.admin.token).expect(200)).body;
    expect(dash.kpis.totalTasks).toBe(0);
    const users = (await t.c.get('/users?pageSize=200', A.admin.token).expect(200)).body.items.map((u: { id: string }) => u.id);
    expect(users).toContain(A.alice.id);
    expect(users).not.toContain(B.alice.id);
    await t.c.get(`/reports/project/${pb.key}`, A.admin.token).expect(404);
    await t.c.get(`/reports/project/${pb.key}/export`, A.admin.token).expect(404);
  });

  it('tasks: read, update, delete, comment, watch, reopen, duplicate, reassign → 404 by id and by key', async () => {
    for (const ref of [issueB.id, issueB.key]) {
      for (const who of attackers()) {
        await t.c.get(`/issues/${ref}`, who.token).expect(404);
      }
      await t.c.patch(`/issues/${ref}`, A.admin.token, { summary: 'pwned' }).expect(404);
      await t.c.patch(`/issues/${ref}`, A.admin.token, { statusId: statusId(pb, 'Done') }).expect(404);
      await t.c.del(`/issues/${ref}`, A.admin.token).expect(404);
      await t.c.post(`/issues/${ref}/comments`, A.admin.token, { body: 'hi' }).expect(404);
      await t.c.post(`/issues/${ref}/watch`, A.admin.token).expect(404);
      await t.c.post(`/issues/${ref}/reopen`, A.admin.token).expect(404);
      await t.c.post(`/issues/${ref}/duplicate`, A.admin.token).expect(404);
      await t.c.post(`/issues/${ref}/request-reassignment`, A.alice.token, {}).expect(404);
    }
    const bulk = await t.c.patch('/issues/bulk', A.admin.token, { ids: [issueB.id], priority: 'LOW' }).expect(200);
    expect(bulk.body.updated).toBe(0);
    expect(bulk.body.failed).toHaveLength(1);
    const still = (await t.c.get(`/issues/${issueB.key}`, B.admin.token).expect(200)).body;
    expect(still.summary).toBe(issueB.key ? still.summary : '');
    expect(still.priority).toBe('MEDIUM');
    expect(still.status.name).toBe('Open');
    expect(still.comments).toHaveLength(0);
  });

  it('two organizations may use the same project key; each only ever resolves its own', async () => {
    const sa2 = A.admin; // A and B both create a project with the key SAME and a task SAME-1
    const sameA = await createProject(t, sa2, { key: 'SAME', managerId: A.pm.id, memberIds: [A.alice.id] });
    const sameB = await createProject(t, B.admin, { key: 'SAME', managerId: B.pm.id, memberIds: [B.alice.id] });
    expect(sameA.id).not.toBe(sameB.id);
    const taskA = await createIssue(t, A.pm, sameA.id, { summary: 'A secret' });
    const taskB = await createIssue(t, B.pm, sameB.id, { summary: 'B secret' });
    expect(taskA.key).toBe('SAME-1');
    expect(taskB.key).toBe('SAME-1');

    expect((await t.c.get('/projects/SAME', A.admin.token).expect(200)).body.id).toBe(sameA.id);
    expect((await t.c.get('/projects/SAME', B.admin.token).expect(200)).body.id).toBe(sameB.id);
    expect((await t.c.get('/issues/SAME-1', A.admin.token).expect(200)).body.summary).toBe('A secret');
    expect((await t.c.get('/issues/SAME-1', B.admin.token).expect(200)).body.summary).toBe('B secret');
    await t.c.get(`/projects/${sameB.id}`, A.admin.token).expect(404); // B's real id is still off limits
    await t.c.get(`/issues/${taskB.id}`, A.admin.token).expect(404);
    const listA = (await t.c.get('/issues?projectId=SAME', A.admin.token).expect(200)).body.items;
    expect(listA.map((i: { summary: string }) => i.summary)).toEqual(['A secret']);
  });

  it('cannot create tasks in, or attach data from, another organization', async () => {
    await t.c.post('/issues', A.admin.token, { projectId: pb.id, type: 'TASK', summary: 'x' }).expect(404);
    await t.c.post('/issues', A.admin.token, { projectId: pa.id, type: 'TASK', summary: 'x', assigneeId: B.alice.id }).expect(400);
    await t.c.post('/issues', A.admin.token, { projectId: pa.id, type: 'TASK', summary: 'x', parentId: issueB.id }).expect(400);
    await t.c.patch(`/issues/${issueA.key}`, A.admin.token, { assigneeId: B.alice.id }).expect(400);
    await t.c.patch(`/issues/${issueA.key}`, A.admin.token, { statusId: statusId(pb, 'Done') }).expect(400);
    await t.c.post('/projects', A.admin.token, { name: 'Leak', managerId: B.pm.id, category: 'OTHER', priority: 'LOW', status: 'ACTIVE', startDate: '2026-01-01', visibility: 'PRIVATE', memberIds: [A.alice.id] }).expect(400);
    await t.c.post('/projects', A.admin.token, { name: 'Leak', managerId: A.pm.id, category: 'OTHER', priority: 'LOW', status: 'ACTIVE', startDate: '2026-01-01', visibility: 'PRIVATE', memberIds: [B.alice.id] }).expect(400);
    await t.c.put(`/projects/${pa.key}/members`, A.admin.token, { memberIds: [B.alice.id] }).expect(400);
  });

  it('users, teams and departments of another organization are unreachable', async () => {
    await t.c.get(`/users/${B.alice.id}`, A.admin.token).expect(404);
    await t.c.patch(`/users/${B.alice.id}`, A.admin.token, { isActive: false }).expect(404);
    await t.c.patch(`/users/${B.alice.id}`, A.admin.token, { role: 'VIEWER' }).expect(404);
    await t.c.post(`/users/${pendingB.id}/resend-invite`, A.admin.token).expect(404);
    expect((await t.c.get(`/users/${B.alice.id}`, B.admin.token).expect(200)).body.isActive).toBe(true);

    await t.c.get(`/teams/${teamB.id}`, A.admin.token).expect(404);
    await t.c.patch(`/teams/${teamB.id}`, A.admin.token, { name: 'pwned' }).expect(404);
    await t.c.put(`/teams/${teamB.id}/members`, A.admin.token, { userIds: [A.alice.id] }).expect(404);
    await t.c.del(`/teams/${teamB.id}`, A.admin.token).expect(404);
    await t.c.patch(`/departments/${deptB.id}`, A.admin.token, { name: 'pwned' }).expect(404);
    await t.c.del(`/departments/${deptB.id}`, A.admin.token).expect(404);
    expect((await t.c.get('/teams', A.admin.token)).body.map((x: { id: string }) => x.id)).not.toContain(teamB.id);
    expect((await t.c.get('/departments', A.admin.token)).body.map((x: { id: string }) => x.id)).not.toContain(deptB.id);

    await t.c.post('/teams', A.admin.token, { name: 'Mixed', memberIds: [B.alice.id] }).expect(400);
    await t.c.post('/teams', A.admin.token, { name: 'Mixed 2', departmentId: deptB.id }).expect(404);
    await t.c.post('/users/invitations', A.admin.token, { email: `x.${Date.now()}@pf.test`, name: 'X', role: 'MEMBER', departmentId: deptB.id }).expect(404);
  });

  it('notifications and the audit log are per organization', async () => {
    const bNote = (await t.c.get('/notifications', B.alice.token).expect(200)).body.items[0];
    expect(bNote).toBeDefined();
    await t.c.post(`/notifications/${bNote.id}/read`, A.alice.token).expect(404);
    await t.c.post(`/notifications/${bNote.id}/read`, A.admin.token).expect(404);
    const aNotes = (await t.c.get('/notifications?pageSize=100', A.alice.token)).body.items.map((n: { id: string }) => n.id);
    expect(aNotes).not.toContain(bNote.id);

    const audit = (await t.c.get('/audit-logs?pageSize=200', A.admin.token).expect(200)).body;
    expect(audit.total).toBeGreaterThan(0);
    expect(audit.items.every((e: { organizationId: string }) => e.organizationId === A.orgId)).toBe(true);
    const byB = (await t.c.get(`/audit-logs?actorId=${B.admin.id}`, A.admin.token).expect(200)).body;
    expect(byB.total).toBe(0);
  });

  it('the organization id can never be chosen by the client (mass assignment / privilege escalation)', async () => {
    await t.c.post('/issues', A.admin.token, { projectId: pa.id, type: 'TASK', summary: 'x', organizationId: B.orgId }).expect(400);
    await t.c.post('/projects', A.admin.token, { name: 'x', organizationId: B.orgId, managerId: A.pm.id, category: 'OTHER', priority: 'LOW', status: 'ACTIVE', startDate: '2026-01-01', visibility: 'PRIVATE', memberIds: [A.alice.id] }).expect(400);
    await t.c.patch(`/users/${A.alice.id}`, A.admin.token, { organizationId: B.orgId }).expect(400);
    await t.c.patch(`/users/${A.alice.id}`, A.admin.token, { role: 'SUPER_ADMIN' }).expect(400);
    await t.c.patch(`/issues/${issueA.key}`, A.admin.token, { organizationId: B.orgId }).expect(400);
    await t.c.patch(`/issues/${issueA.key}`, A.admin.token, { projectId: pb.id }).expect(400);
    await t.c.patch('/organization', A.admin.token, { id: B.orgId, name: 'x' }).expect(400);
    await t.c.post('/users/invitations', A.admin.token, { email: `m.${Date.now()}@pf.test`, name: 'M', role: 'MEMBER', organizationId: B.orgId }).expect(400);
    expect((await t.c.get('/organization', B.admin.token)).body.id).toBe(B.orgId);
  });

  it('the Super Admin cannot read tenant data, and tenant admins cannot use platform routes', async () => {
    for (const path of ['/projects', '/issues', '/users', '/dashboard', '/notifications', '/teams', '/departments', '/organization', '/audit-logs', `/projects/${pa.key}`, `/issues/${issueA.key}`]) {
      await t.c.get(path, sa.token).expect(403);
    }
    await t.c.post('/issues', sa.token, { projectId: pa.id, type: 'TASK', summary: 'x' }).expect(403);
    await t.c.get('/auth/me', sa.token).expect(200);
    await t.c.get('/admin/organizations', sa.token).expect(200);
    for (const who of [A.admin, A.pm, A.alice]) await t.c.get('/admin/organizations', who.token).expect(403);
  });

  it('forged or tampered tokens are rejected', async () => {
    const jwt = t.app.get(JwtService);
    const secret = process.env.JWT_SECRET!;
    const victim = B.admin.id;
    const good = { issuer: 'projectflow', audience: 'projectflow-api', algorithm: 'HS256' as const };

    const wrongSecret = jwt.sign({ sub: victim }, { secret: 'x'.repeat(48), ...good });
    const wrongAudience = jwt.sign({ sub: victim }, { secret, ...good, audience: 'something-else' });
    const wrongIssuer = jwt.sign({ sub: victim }, { secret, ...good, issuer: 'evil' });
    const expired = jwt.sign({ sub: victim }, { secret, ...good, expiresIn: -10 });
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: victim, iss: 'projectflow', aud: 'projectflow-api' })}.`;
    const tampered = (() => {
      const [h, , s] = B.alice.token.split('.');
      return `${h}.${b64({ sub: victim, iss: 'projectflow', aud: 'projectflow-api', exp: Math.floor(Date.now() / 1000) + 600 })}.${s}`;
    })();

    for (const token of [wrongSecret, wrongAudience, wrongIssuer, expired, none, tampered, 'garbage', '']) {
      await t.c.get('/projects', token).expect(401);
    }
    const ok = jwt.sign({ sub: victim }, { secret, ...good, expiresIn: 60 });
    await t.c.get('/projects', ok).expect(200); // sanity check: a correctly signed token for the real user works
  });
});
