import { createApp, TestApp } from '../helpers/app';
import { Actor, buildOrg, createIssue, createProject, seedSuperAdmin, Team } from '../helpers/world';
import { TEST_SCHEMA } from '../setup/test-env';

describe('Security: authentication gate, error envelope, headers, CORS, audit trail', () => {
  let t: TestApp;
  let sa: Actor;
  let team: Team;
  let p: Awaited<ReturnType<typeof createProject>>;

  beforeAll(async () => {
    t = await createApp();
    sa = await seedSuperAdmin(t);
    team = await buildOrg(t, sa, 'SecCo');
    p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id] });
  });
  afterAll(() => t.close());

  it('every protected route rejects anonymous callers with 401', async () => {
    const getters = ['/projects', `/projects/${p.key}`, '/issues', `/issues/${p.key}-1`, '/users', '/users/00000000-0000-4000-8000-000000000000', '/dashboard', '/notifications', '/audit-logs', '/teams', '/departments', '/organization', '/admin/organizations', `/reports/project/${p.key}`, `/reports/project/${p.key}/export`, '/auth/me'];
    for (const path of getters) await t.c.get(path).expect(401);
    for (const path of ['/projects', '/issues', '/users/invitations', '/teams', '/departments', '/notifications/read-all', '/admin/organizations']) await t.c.post(path).expect(401);
    await t.c.patch('/issues/bulk').expect(401);
    await t.c.del(`/issues/${p.key}-1`).expect(401);
  });

  it('malformed Authorization headers are rejected', async () => {
    for (const header of ['Bearer', 'Bearer ', 'Basic dXNlcjpwYXNz', 'Token abc', 'bearer abc.def.ghi', 'Bearer a.b']) {
      await t.c.raw().get('/api/projects').set('Authorization', header).expect(401);
    }
  });

  it('all errors share one envelope and never leak internals', async () => {
    const cases: Array<[number, Promise<{ status: number; body: Record<string, unknown> }>]> = [
      [400, t.c.post('/auth/login', null, { email: 'x' }) as never],
      [401, t.c.get('/projects') as never],
      [403, t.c.get('/admin/organizations', team.alice.token) as never],
      [404, t.c.get('/projects/NOPE', team.admin.token) as never],
      [409, t.c.post('/users/invitations', team.admin.token, { email: team.alice.email, name: 'D', role: 'MEMBER' }) as never],
    ];
    for (const [status, req] of cases) {
      const res = await req;
      expect(res.status).toBe(status);
      expect(res.body).toEqual(expect.objectContaining({ statusCode: status, error: expect.any(String), message: expect.any(String), path: expect.any(String), timestamp: expect.any(String) }));
      expect(JSON.stringify(res.body)).not.toMatch(/node_modules|at \w+\.|prisma|stack|SELECT |password_hash/i);
    }
  });

  it('rejects invalid JSON, oversized bodies and over-long fields', async () => {
    const bad = await t.c.raw().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ').expect(400);
    expect(bad.body.statusCode).toBe(400);
    const big = await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', description: 'y'.repeat(300_000) }).expect(413);
    expect(big.body.statusCode).toBe(413);
    await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x'.repeat(251) }).expect(400);
    await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', labels: Array.from({ length: 11 }, (_, i) => `l${i}`) }).expect(400);
  });

  it('stores hostile text verbatim as data (the UI escapes it; the API never renders HTML)', async () => {
    const payload = '<img src=x onerror=alert(1)><script>alert(document.cookie)</script>';
    const issue = await createIssue(t, team.lead, p.id, { summary: payload });
    const res = await t.c.get(`/issues/${issue.key}`, team.lead.token).expect(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.summary).toBe(payload);
  });

  it('sets hardening headers and does not advertise the framework', async () => {
    const res = await t.c.get('/projects').expect(401);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it('CORS allows only the configured frontend origin', async () => {
    const good = await t.c.raw().options('/api/projects').set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'GET').set('Access-Control-Request-Headers', 'authorization,x-pf-csrf');
    expect(good.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(good.headers['access-control-allow-credentials']).toBe('true');
    const evil = await t.c.raw().options('/api/projects').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'GET');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
    const evilGet = await t.c.raw().get('/api/projects').set('Origin', 'https://evil.example').set('Authorization', `Bearer ${team.admin.token}`);
    expect(evilGet.headers['access-control-allow-origin']).toBeUndefined(); // the browser would block the response
  });

  describe('audit trail (NFR-009)', () => {
    it('records sign-ins, failures and administrative actions with actor and organization', async () => {
      await t.c.post('/auth/login', null, { email: team.alice.email, password: 'Wrong-Password-1' }).expect(401);
      await t.c.post('/auth/login', null, { email: team.alice.email, password: 'Test-Password-123' }).expect(200);
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.alice.id });
      await t.c.del(`/issues/${task.key}`, team.admin.token).expect(204);
      await t.c.patch(`/users/${team.bob.id}`, team.admin.token, { role: 'TEAM_LEAD' }).expect(200);
      await t.c.patch(`/users/${team.bob.id}`, team.admin.token, { role: 'MEMBER' }).expect(200);

      const actions = async (prefix: string) =>
        ((await t.c.get(`/audit-logs?action=${prefix}&pageSize=200`, team.admin.token).expect(200)).body.items as { action: string; actor: { id: string } | null; metadata: unknown }[]);
      expect((await actions('auth.')).map((e) => e.action)).toEqual(expect.arrayContaining(['auth.login', 'auth.login_failed']));
      expect((await actions('user.')).map((e) => e.action)).toEqual(expect.arrayContaining(['user.invited', 'user.invitation_accepted', 'user.role_changed']));
      expect((await actions('project.')).map((e) => e.action)).toContain('project.created');
      const deleted = (await actions('issue.')).find((e) => e.action === 'issue.deleted')!;
      expect(deleted.actor?.id).toBe(team.admin.id);
      expect(deleted.metadata).toMatchObject({ key: task.key });
      const failed = (await actions('auth.')).find((e) => e.action === 'auth.login_failed')!;
      expect(JSON.stringify(failed.metadata)).not.toContain('Wrong-Password-1'); // never log the attempted password
    });

    it('is visible to organization admins only', async () => {
      for (const who of [team.pm, team.lead, team.alice, team.viewer]) await t.c.get('/audit-logs', who.token).expect(403);
      await t.c.get('/audit-logs', team.admin.token).expect(200);
    });

    it('is append-only at the database level: UPDATE, DELETE and TRUNCATE are rejected', async () => {
      const table = `"${TEST_SCHEMA}"."audit_logs"`;
      expect(await t.prisma.auditLog.count()).toBeGreaterThan(0);
      await expect(t.prisma.$executeRawUnsafe(`UPDATE ${table} SET action = 'tampered'`)).rejects.toThrow(/append-only/);
      await expect(t.prisma.$executeRawUnsafe(`DELETE FROM ${table}`)).rejects.toThrow(/append-only/);
      await expect(t.prisma.$executeRawUnsafe(`TRUNCATE ${table}`)).rejects.toThrow(/append-only/);
      await expect(t.prisma.auditLog.updateMany({ data: { action: 'tampered' } })).rejects.toThrow();
      await expect(t.prisma.auditLog.deleteMany({})).rejects.toThrow();
      expect(await t.prisma.auditLog.count({ where: { action: 'tampered' } })).toBe(0);
    });
  });

  it('database constraints back up the application rules (defence in depth)', async () => {
    // duplicate project key within an organization
    await expect(
      t.prisma.project.create({ data: { organizationId: team.orgId, name: 'dup', key: p.key, managerId: team.pm.id, category: 'OTHER', priority: 'LOW', status: 'ACTIVE', startDate: new Date(), visibility: 'PRIVATE' } }),
    ).rejects.toThrow();
    // duplicate task number within a project
    const row = await t.prisma.issue.findFirstOrThrow({ where: { projectId: p.id } });
    await expect(
      t.prisma.issue.create({ data: { organizationId: team.orgId, projectId: p.id, number: row.number, type: 'TASK', summary: 'dup', statusId: row.statusId, reporterId: row.reporterId } }),
    ).rejects.toThrow();
    // duplicate e-mail across the platform
    await expect(t.prisma.user.create({ data: { email: team.alice.email, name: 'dup', role: 'MEMBER', organizationId: team.orgId } })).rejects.toThrow();
  });
});
