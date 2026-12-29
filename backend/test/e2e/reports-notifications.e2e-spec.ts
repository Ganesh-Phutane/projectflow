import { NotificationsService } from '../../src/notifications/notifications.module';
import { createApp, TestApp } from '../helpers/app';
import { Actor, buildOrg, createIssue, createProject, daysFromNow, inviteUser, seedSuperAdmin, statusId, Team } from '../helpers/world';

type Proj = Awaited<ReturnType<typeof createProject>>;

describe('Reports, CSV export and notifications', () => {
  let t: TestApp;
  let team: Team;
  let p: Proj;
  let rp: Proj; // project "RPT" with a known data set (built in the AC-013 block, reused by the export tests)

  beforeAll(async () => {
    t = await createApp();
    team = await buildOrg(t, await seedSuperAdmin(t), 'ReportCo');
    p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id, team.bob.id, team.viewer.id] });
  });
  afterAll(() => t.close());

  const notes = async (who: Actor, qs = '') => (await t.c.get(`/notifications?pageSize=100${qs}`, who.token).expect(200)).body as { items: { type: string; issueId: string | null; readAt: string | null; id: string; title: string }[]; unreadCount: number };
  const of = async (who: Actor, issueId: string) => (await notes(who)).items.filter((n) => n.issueId === issueId).map((n) => n.type);

  describe('AC-013: reports reflect the underlying records', () => {
    beforeAll(async () => {
      rp = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id, team.bob.id], key: 'RPT' });
      const mk = (b: Record<string, unknown>) => createIssue(t, team.lead, rp.id, b);
      await mk({ summary: 'A1', assigneeId: team.alice.id, priority: 'HIGH', dueDate: '2020-01-01' }); // overdue
      await mk({ summary: 'A2', assigneeId: team.alice.id, priority: 'LOW', dueDate: daysFromNow(9) });
      const inProg = await mk({ summary: 'B1', assigneeId: team.bob.id, type: 'BUG', priority: 'CRITICAL', dueDate: '2020-02-02' }); // overdue
      await t.c.patch(`/issues/${inProg.key}`, team.lead.token, { statusId: statusId(rp, 'In Progress') }).expect(200);
      const done = await mk({ summary: 'B2', assigneeId: team.bob.id });
      await t.c.patch(`/issues/${done.key}`, team.lead.token, { statusId: statusId(rp, 'Done') }).expect(200);
      await mk({ summary: 'U1', priority: 'MEDIUM' }); // unassigned
    });

    it('summary, breakdowns, overdue list and workload match what the task list returns', async () => {
      const report = (await t.c.get('/reports/project/RPT', team.admin.token).expect(200)).body;
      const all = (await t.c.get('/issues?projectId=RPT&pageSize=200', team.admin.token)).body;
      const overdue = (await t.c.get('/issues?projectId=RPT&overdue=true', team.admin.token)).body;
      const done = (await t.c.get('/issues?projectId=RPT&statusCategory=DONE', team.admin.token)).body;

      expect(report.summary).toMatchObject({ total: all.total, done: done.total, open: all.total - done.total, overdue: overdue.total, unassigned: 1, percent: 20 });
      expect(report.byStatus.reduce((n: number, s: { count: number }) => n + s.count, 0)).toBe(all.total);
      expect(report.byStatus.find((s: { name: string }) => s.name === 'In Progress').count).toBe(1);
      expect(report.byStatus.find((s: { name: string }) => s.name === 'Done').count).toBe(1);
      expect(report.byPriority.find((s: { priority: string }) => s.priority === 'CRITICAL').count).toBe(1);
      expect(report.byType.find((s: { type: string }) => s.type === 'BUG').count).toBe(1);
      expect(report.overdue.map((o: { summary: string }) => o.summary).sort()).toEqual(['A1', 'B1']);
      expect(report.overdue.every((o: { daysOverdue: number }) => o.daysOverdue > 0)).toBe(true);
      expect(report.completion.last7Days).toBe(1);
      expect(report.completion.avgCycleDays).not.toBeNull();

      const alice = report.workload.find((w: { name: string }) => w.name === 'Alice Dev');
      const bob = report.workload.find((w: { name: string }) => w.name === 'Bob Tester');
      expect(alice).toMatchObject({ assigned: 2, inProgress: 0, overdue: 1, completed: 0 });
      expect(bob).toMatchObject({ assigned: 1, inProgress: 1, overdue: 1, completed: 1 });
    });

    it('updates when the data changes', async () => {
      const before = (await t.c.get('/reports/project/RPT', team.admin.token)).body.summary;
      const extra = await createIssue(t, team.lead, rp.id, { assigneeId: team.alice.id });
      const after = (await t.c.get('/reports/project/RPT', team.admin.token)).body.summary;
      expect(after.total).toBe(before.total + 1);
      await t.c.del(`/issues/${extra.key}`, team.admin.token).expect(204);
      expect((await t.c.get('/reports/project/RPT', team.admin.token)).body.summary.total).toBe(before.total);
    });

    it('scopes reports by role: admin all, manager own projects, lead member projects, member only own tasks, viewer none', async () => {
      await t.c.get('/reports/project/RPT', team.admin.token).expect(200);
      await t.c.get('/reports/project/RPT', team.pm.token).expect(200); // manages RPT
      await t.c.get('/reports/project/RPT', team.lead.token).expect(200);
      const mine = (await t.c.get('/reports/project/RPT', team.alice.token).expect(200)).body;
      expect(mine.scope).toBe('OWN');
      expect(mine.summary.total).toBe(2); // only Alice's tasks
      expect(mine.workload.map((w: { name: string }) => w.name)).toEqual(['Alice Dev']);
      await t.c.get('/reports/project/RPT', team.viewer.token).expect(403);

      const pm2 = await inviteUser(t, team.admin, 'PROJECT_MANAGER', 'Second Manager');
      const shared = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [pm2.id, team.alice.id], visibility: 'ORGANIZATION' });
      await t.c.get(`/reports/project/${shared.key}`, pm2.token).expect(403); // member, but not the manager
      const carol = await inviteUser(t, team.admin, 'MEMBER', 'Not In Project');
      await t.c.get('/reports/project/RPT', carol.token).expect(404); // private project: invisible
    });
  });

  describe('AC-016: authorized users can export reports', () => {
    it('exports tasks, overdue and workload as CSV for admins and managers', async () => {
      const tasks = await t.c.get('/reports/project/RPT/export?section=tasks&format=csv', team.pm.token).expect(200);
      expect(tasks.headers['content-type']).toMatch(/text\/csv/);
      expect(tasks.headers['content-disposition']).toMatch(/attachment; filename="RPT-tasks-\d{4}-\d{2}-\d{2}\.csv"/);
      const rows = (tasks.text as string).replace(/^﻿/, '').trim().split('\r\n');
      const total = (await t.c.get('/issues?projectId=RPT&pageSize=200', team.pm.token)).body.total;
      expect(rows).toHaveLength(total + 1); // header + one row per task
      expect(rows[0]).toBe('Key,Type,Summary,Status,Priority,Assignee,Reporter,Start date,Due date,Estimate (h),Created,Completed');
      expect(rows.some((r) => r.startsWith('RPT-1,'))).toBe(true);

      const overdue = await t.c.get('/reports/project/RPT/export?section=overdue', team.admin.token).expect(200);
      expect((overdue.text as string).trim().split('\r\n')).toHaveLength(3); // header + A1 + B1
      const workload = await t.c.get('/reports/project/RPT/export?section=workload', team.admin.token).expect(200);
      expect(workload.text).toContain('Alice Dev,2,0,1,0');
    });

    it('members only export their own tasks; viewers and outsiders cannot export at all', async () => {
      const own = await t.c.get('/reports/project/RPT/export?section=tasks', team.alice.token).expect(200);
      const rows = (own.text as string).trim().split('\r\n');
      expect(rows).toHaveLength(3); // header + Alice's 2 tasks
      expect(own.text).not.toContain('Bob Tester');
      await t.c.get('/reports/project/RPT/export', team.viewer.token).expect(403);
      await t.c.get('/reports/project/RPT/export').expect(401);
      await t.c.get('/reports/project/RPT/export?section=passwords', team.admin.token).expect(400);
      await t.c.get('/reports/project/RPT/export?format=xlsx', team.admin.token).expect(400); // only CSV in the MVP
    });

    it('neutralises spreadsheet formulas (CSV injection)', async () => {
      const evil = '=HYPERLINK("http://evil.example","click")';
      await createIssue(t, team.lead, rp.id, { summary: evil });
      const csv = (await t.c.get('/reports/project/RPT/export?section=tasks', team.admin.token).expect(200)).text as string;
      expect(csv).toContain(`"'=HYPERLINK(""http://evil.example"",""click"")"`);
      expect(csv).not.toMatch(/,=HYPERLINK/);
    });

    it('records every export in the audit log', async () => {
      const entries = await t.prisma.auditLog.findMany({ where: { action: 'report.exported', organizationId: team.orgId } });
      expect(entries.length).toBeGreaterThanOrEqual(3);
      expect(entries[0]!.metadata).toMatchObject({ format: 'csv' });
    });
  });

  describe('AC-014: notifications are generated for configured events', () => {
    it('new task assigned → the assignee (in-app and e-mail); the actor is never notified', async () => {
      const task = await createIssue(t, team.lead, p.id, { summary: 'Assign me', assigneeId: team.alice.id });
      expect(await of(team.alice, task.id)).toContain('TASK_ASSIGNED');
      expect(await of(team.lead, task.id)).not.toContain('TASK_ASSIGNED');
      const mail = t.mail.to(team.alice.email).find((m) => m.subject.includes(task.key));
      expect(mail).toBeDefined();
    });

    it('task reassigned → the new assignee only', async () => {
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.alice.id });
      await t.c.patch(`/issues/${task.key}`, team.lead.token, { assigneeId: team.bob.id }).expect(200);
      expect(await of(team.bob, task.id)).toContain('TASK_REASSIGNED');
      expect((await of(team.alice, task.id)).filter((x) => x === 'TASK_REASSIGNED')).toHaveLength(0);
    });

    it('new comment → watchers (not the author)', async () => {
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.alice.id }); // watchers: lead (reporter) + alice
      await t.c.post(`/issues/${task.key}/comments`, team.bob.token, { body: 'Looks good' }).expect(201);
      expect(await of(team.alice, task.id)).toContain('TASK_COMMENT');
      expect(await of(team.lead, task.id)).toContain('TASK_COMMENT');
      expect(await of(team.bob, task.id)).not.toContain('TASK_COMMENT'); // author
      expect(await of(team.pm, task.id)).not.toContain('TASK_COMMENT'); // not watching
      await t.c.post(`/issues/${task.key}/comments`, team.lead.token, { body: 'Thanks' }).expect(201);
      expect(await of(team.bob, task.id)).toContain('TASK_COMMENT'); // commenting made Bob a watcher
    });

    it('task completed → the reporter and the project\'s leads/manager (not the person who completed it)', async () => {
      const task = await createIssue(t, team.alice, p.id, { summary: 'Alice reports and does', assigneeId: team.alice.id });
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: statusId(p, 'Done') }).expect(200);
      expect(await of(team.lead, task.id)).toContain('TASK_COMPLETED'); // team lead in the project
      expect(await of(team.pm, task.id)).toContain('TASK_COMPLETED'); // project manager
      expect(await of(team.alice, task.id)).not.toContain('TASK_COMPLETED');

      const other = await createIssue(t, team.lead, p.id, { assigneeId: team.bob.id });
      await t.c.patch(`/issues/${other.key}`, team.bob.token, { statusId: statusId(p, 'Done') }).expect(200);
      expect(await of(team.lead, other.id)).toContain('TASK_COMPLETED'); // reporter
    });

    it('request for reassignment → manager and leads; reopen → assignee and reporter', async () => {
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.alice.id });
      await t.c.post(`/issues/${task.key}/request-reassignment`, team.alice.token, { reason: 'Overloaded' }).expect(200);
      expect(await of(team.pm, task.id)).toContain('REASSIGNMENT_REQUESTED');
      expect(await of(team.lead, task.id)).toContain('REASSIGNMENT_REQUESTED');
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: statusId(p, 'Done') }).expect(200);
      await t.c.post(`/issues/${task.key}/reopen`, team.pm.token).expect(200);
      expect(await of(team.alice, task.id)).toContain('TASK_REOPENED');
    });

    it('due date approaching → assignee; overdue → assignee, project manager and leads; once per day', async () => {
      const svc = t.app.get(NotificationsService);
      const soon = await createIssue(t, team.lead, p.id, { summary: 'Due tomorrow', assigneeId: team.alice.id, dueDate: daysFromNow(1) });
      const late = await createIssue(t, team.lead, p.id, { summary: 'Was due last week', assigneeId: team.bob.id, dueDate: daysFromNow(-7) });
      const far = await createIssue(t, team.lead, p.id, { summary: 'Due next month', assigneeId: team.alice.id, dueDate: daysFromNow(30) });
      const doneLate = await createIssue(t, team.lead, p.id, { summary: 'Late but done', assigneeId: team.bob.id, dueDate: daysFromNow(-3) });
      await t.c.patch(`/issues/${doneLate.key}`, team.bob.token, { statusId: statusId(p, 'Done') }).expect(200);

      const first = await svc.runDueScan();
      expect(first.dueSoon).toBeGreaterThanOrEqual(1);
      expect(first.overdue).toBeGreaterThanOrEqual(1);
      expect(await of(team.alice, soon.id)).toContain('TASK_DUE_SOON');
      expect(await of(team.bob, late.id)).toContain('TASK_OVERDUE');
      expect(await of(team.pm, late.id)).toContain('TASK_OVERDUE');
      expect(await of(team.lead, late.id)).toContain('TASK_OVERDUE');
      expect(await of(team.alice, far.id)).not.toContain('TASK_DUE_SOON'); // outside the 48h window
      expect(await of(team.bob, doneLate.id)).not.toContain('TASK_OVERDUE'); // finished work is never overdue

      const second = await svc.runDueScan(); // same day: no duplicates
      expect(second).toEqual({ dueSoon: 0, overdue: 0 });
      expect((await of(team.bob, late.id)).filter((x) => x === 'TASK_OVERDUE')).toHaveLength(1);
    });

    it('lists, filters and marks notifications as read; users only see and touch their own', async () => {
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.bob.id });
      const before = await notes(team.bob);
      expect(before.unreadCount).toBeGreaterThan(0);
      const mine = before.items.find((n) => n.issueId === task.id)!;
      expect(mine.readAt).toBeNull();

      await t.c.post(`/notifications/${mine.id}/read`, team.alice.token).expect(404); // someone else's notification
      await t.c.post(`/notifications/${mine.id}/read`, team.bob.token).expect(201);
      const after = await notes(team.bob);
      expect(after.unreadCount).toBe(before.unreadCount - 1);
      expect((await notes(team.bob, '&unreadOnly=true')).items.every((n) => n.readAt === null)).toBe(true);

      const all = await t.c.post('/notifications/read-all', team.bob.token).expect(201);
      expect(all.body.updated).toBe(after.unreadCount);
      expect((await notes(team.bob)).unreadCount).toBe(0);
      await t.c.post('/notifications/not-a-uuid/read', team.bob.token).expect(400);
    });
  });
});
