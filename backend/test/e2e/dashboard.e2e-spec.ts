import { createApp, TestApp } from '../helpers/app';
import { Actor, buildOrg, createIssue, createProject, daysFromNow, seedSuperAdmin, statusId, Team } from '../helpers/world';

describe('Dashboard (Module 1): KPIs, filters, role-based content', () => {
  let t: TestApp;
  let team: Team;
  let p1: Awaited<ReturnType<typeof createProject>>;
  let p2: Awaited<ReturnType<typeof createProject>>;
  let teamId: string;

  beforeAll(async () => {
    t = await createApp();
    team = await buildOrg(t, await seedSuperAdmin(t), 'DashCo');
    // P1: alice, bob, lead.   P2: bob only (private, alice cannot see it)
    p1 = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id, team.bob.id], key: 'DSH' });
    p2 = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.bob.id], key: 'DSH2' });

    const mk = (proj: typeof p1, who: Actor, b: Record<string, unknown>) => createIssue(t, who, proj.id, b);
    await mk(p1, team.lead, { summary: 'T1 todo', assigneeId: team.alice.id, dueDate: daysFromNow(3) });
    const t2 = await mk(p1, team.lead, { summary: 'T2 overdue in progress', assigneeId: team.alice.id, dueDate: '2020-01-01' });
    await t.c.patch(`/issues/${t2.key}`, team.lead.token, { statusId: statusId(p1, 'In Progress') }).expect(200);
    const t3 = await mk(p1, team.lead, { summary: 'T3 done', assigneeId: team.bob.id });
    await t.c.patch(`/issues/${t3.key}`, team.lead.token, { statusId: statusId(p1, 'Done') }).expect(200);
    await mk(p1, team.lead, { summary: 'T4 critical bug', type: 'BUG', priority: 'CRITICAL' });
    await mk(p2, team.pm, { summary: 'T5 other project', assigneeId: team.bob.id });

    teamId = (await t.c.post('/teams', team.admin.token, { name: 'Alice Team', memberIds: [team.alice.id] }).expect(201)).body.id;
  });
  afterAll(() => t.close());

  const dash = async (who: Actor, qs = '') => (await t.c.get(`/dashboard${qs}`, who.token).expect(200)).body;

  it('shows organization-wide KPIs to an admin', async () => {
    const d = await dash(team.admin);
    expect(d.kpis).toEqual({ activeProjects: 2, totalTasks: 5, assignedToMe: 0, completed: 1, overdue: 1, inProgress: 1, openBugs: 1, criticalBugs: 1 });
    expect(d.scope).toBe('VISIBLE');
  });

  it('"assigned to me" and project progress reflect the signed-in user and live data', async () => {
    const d = await dash(team.pm, ''); // PM is a member of both projects
    expect(d.kpis.totalTasks).toBe(5);
    const progress = Object.fromEntries(d.projectProgress.map((x: { key: string; percent: number; total: number; done: number }) => [x.key, x]));
    expect(progress.DSH).toMatchObject({ total: 4, done: 1, percent: 25 });
    expect(progress.DSH2).toMatchObject({ total: 1, done: 0, percent: 0 });
    expect(progress.DSH.health).toBe('OFF_TRACK'); // 1 of 3 open tasks overdue > 20%
    expect(progress.DSH2.health).toBe('ON_TRACK');
  });

  it('is limited by visibility and role: a member sees only their projects and their own workload', async () => {
    const d = await dash(team.alice);
    expect(d.scope).toBe('OWN');
    expect(d.kpis.totalTasks).toBe(4); // project DSH2 is private and invisible to Alice
    expect(d.kpis.assignedToMe).toBe(2);
    expect(d.projectProgress.map((x: { key: string }) => x.key)).toEqual(['DSH']);
    expect(d.workload).toHaveLength(1);
    expect(d.workload[0]).toMatchObject({ name: 'Alice Dev', assigned: 2, inProgress: 1, overdue: 1 });
    const adminWorkload = (await dash(team.admin)).workload.map((w: { name: string }) => w.name).sort();
    expect(adminWorkload).toEqual(['Alice Dev', 'Bob Tester']);
  });

  it('upcoming deadlines list open tasks due in the next two weeks, soonest first', async () => {
    const d = await dash(team.admin);
    expect(d.upcomingDeadlines.map((x: { summary: string }) => x.summary)).toEqual(['T1 todo']);
    expect(d.upcomingDeadlines[0].key).toMatch(/^DSH-\d+$/);
  });

  it('records recent activity', async () => {
    const d = await dash(team.admin);
    expect(d.recentActivity.length).toBeGreaterThan(0);
    expect(d.recentActivity[0]).toEqual(expect.objectContaining({ issueKey: expect.stringMatching(/^DSH2?-\d+$/), field: expect.any(String) }));
  });

  it('filters by project, team, status and creation date (FR-DASH-002) and counts update dynamically (FR-DASH-003)', async () => {
    expect((await dash(team.admin, '?projectId=DSH2')).kpis.totalTasks).toBe(1);
    expect((await dash(team.admin, `?projectId=${p1.id}`)).kpis.totalTasks).toBe(4);
    expect((await dash(team.admin, `?teamId=${teamId}`)).kpis.totalTasks).toBe(2); // tasks assigned to Alice's team
    expect((await dash(team.admin, '?statusCategory=DONE')).kpis).toMatchObject({ totalTasks: 1, completed: 1, overdue: 0 });
    expect((await dash(team.admin, '?from=2999-01-01')).kpis.totalTasks).toBe(0);
    expect((await dash(team.admin, '?to=2000-01-01')).kpis.totalTasks).toBe(0);
    const today = new Date().toISOString().slice(0, 10);
    expect((await dash(team.admin, `?from=${today}&to=${today}`)).kpis.totalTasks).toBe(5);

    const before = (await dash(team.admin)).kpis.totalTasks;
    await createIssue(t, team.lead, p1.id, { summary: 'T6 new' });
    expect((await dash(team.admin)).kpis.totalTasks).toBe(before + 1);
  });

  it('rejects bad filter input and unknown projects', async () => {
    await t.c.get('/dashboard?from=yesterday', team.admin.token).expect(400);
    await t.c.get('/dashboard?teamId=not-a-uuid', team.admin.token).expect(400);
    await t.c.get('/dashboard?statusCategory=NOPE', team.admin.token).expect(400);
    await t.c.get('/dashboard?projectId=NOSUCH', team.admin.token).expect(404);
    await t.c.get(`/dashboard?projectId=${p2.key}`, team.alice.token).expect(404); // private project she is not in
  });
});
