import { createApp, TestApp } from '../helpers/app';
import { Actor, buildOrg, createIssue, createProject, daysFromNow, inviteUser, seedSuperAdmin, statusId, Team } from '../helpers/world';

type Proj = Awaited<ReturnType<typeof createProject>>;

describe('Tasks: creation, assignment, updates, history, board, search', () => {
  let t: TestApp;
  let team: Team;
  let carol: Actor; // member of the org but NOT of the project
  let p: Proj;

  beforeAll(async () => {
    t = await createApp();
    const sa = await seedSuperAdmin(t);
    team = await buildOrg(t, sa, 'TaskCo');
    carol = await inviteUser(t, team.admin, 'MEMBER', 'Carol Outsider');
    p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id, team.bob.id, team.viewer.id] });
  });
  afterAll(() => t.close());

  describe('AC-005: a team lead can create and assign tasks', () => {
    it('creates a task with a human-readable, sequential key and the default status', async () => {
      const a = await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'Login page', assigneeId: team.alice.id, priority: 'HIGH', dueDate: daysFromNow(5), estimateHours: 8, labels: ['UI', 'login', 'ui'] }).expect(201);
      expect(a.body.key).toBe(`${p.key}-1`);
      expect(a.body.status.name).toBe('Open');
      expect(a.body.assignee.id).toBe(team.alice.id);
      expect(a.body.reporter.id).toBe(team.lead.id);
      expect(a.body.labels).toEqual(['login', 'ui']); // normalised + de-duplicated
      expect(a.body.estimateHours).toBe(8);
      expect(a.body.watchers.map((w: { id: string }) => w.id).sort()).toEqual([team.alice.id, team.lead.id].sort());
      const b = await createIssue(t, team.lead, p.id);
      expect(b.key).toBe(`${p.key}-2`);
      const byKey = await t.c.get(`/issues/${a.body.key}`, team.alice.token).expect(200); // human key works as an id
      expect(byKey.body.id).toBe(a.body.id);
      await t.c.get(`/issues/${a.body.key.toLowerCase()}`, team.alice.token).expect(200);
    });

    it('generates unique task numbers under concurrent creation', async () => {
      const results = await Promise.all(Array.from({ length: 12 }, (_, i) => t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: `Parallel ${i}` })));
      expect(results.every((r) => r.status === 201)).toBe(true);
      const keys = results.map((r) => r.body.key as string);
      expect(new Set(keys).size).toBe(12);
      const numbers = keys.map((k) => Number(k.split('-')[1])).sort((x, y) => x - y);
      expect(numbers[numbers.length - 1]! - numbers[0]!).toBe(11); // contiguous: no gaps, no duplicates
    });

    it('viewers and non-members cannot create tasks; members cannot assign to others', async () => {
      await t.c.post('/issues', team.viewer.token, { projectId: p.id, type: 'TASK', summary: 'nope' }).expect(403);
      await t.c.post('/issues', carol.token, { projectId: p.id, type: 'TASK', summary: 'nope' }).expect(404); // private project: invisible
      await t.c.post('/issues', team.alice.token, { projectId: p.id, type: 'TASK', summary: 'for bob', assigneeId: team.bob.id }).expect(403);
      const own = await t.c.post('/issues', team.alice.token, { projectId: p.id, type: 'TASK', summary: 'mine', assigneeId: team.alice.id }).expect(201);
      expect(own.body.assignee.id).toBe(team.alice.id);
      const unassigned = await t.c.post('/issues', team.alice.token, { projectId: p.id, type: 'BUG', summary: 'unassigned bug' }).expect(201);
      expect(unassigned.body.assignee).toBeNull();
    });

    it('only project members can be assignees', async () => {
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', assigneeId: carol.id }).expect(400);
    });

    it('validates input and rejects unknown fields (mass assignment)', async () => {
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: '' }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'NOPE', summary: 'x' }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', startDate: '2026-05-10', dueDate: '2026-05-01' }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', dueDate: '10/05/2026' }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', estimateHours: -1 }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', reporterId: team.admin.id }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'x', organizationId: '00000000-0000-4000-8000-000000000000' }).expect(400);
      const err = await t.c.post('/issues', team.lead.token, { projectId: 'not-a-uuid', type: 'TASK', summary: 'x' }).expect(400);
      expect(err.body).toMatchObject({ statusCode: 400, error: 'Bad Request', message: 'Validation failed' });
      expect(Array.isArray(err.body.details)).toBe(true);
    });

    it('enforces the epic / task / subtask hierarchy', async () => {
      const epic = (await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'EPIC', summary: 'Big requirement' }).expect(201)).body;
      const task = (await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'Under epic', parentId: epic.id }).expect(201)).body;
      expect(task.parent.key).toBe(epic.key);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'SUBTASK', summary: 'no parent' }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'SUBTASK', summary: 'epic parent', parentId: epic.id }).expect(400);
      const sub = (await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'SUBTASK', summary: 'Smaller piece', parentId: task.id }).expect(201)).body;
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'SUBTASK', summary: 'nested', parentId: sub.id }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'EPIC', summary: 'epic in task', parentId: task.id }).expect(400);
      await t.c.post('/issues', team.lead.token, { projectId: p.id, type: 'TASK', summary: 'task under task', parentId: task.id }).expect(400);
      await t.c.patch(`/issues/${task.key}`, team.lead.token, { type: 'EPIC' }).expect(400); // no converting to/from epic
      const detail = await t.c.get(`/issues/${task.key}`, team.lead.token).expect(200);
      expect(detail.body.subtasks.map((s: { key: string }) => s.key)).toEqual([sub.key]);
      await t.c.del(`/issues/${task.key}`, team.admin.token).expect(409); // still has a subtask
    });

    it('duplicates a task (FR-TASK-009)', async () => {
      const src = await createIssue(t, team.lead, p.id, { summary: 'Original', labels: ['x'], priority: 'LOW' });
      const copy = await t.c.post(`/issues/${src.key}/duplicate`, team.lead.token).expect(201);
      expect(copy.body.summary).toBe('Copy of Original');
      expect(copy.body.key).not.toBe(src.key);
      expect(copy.body).toMatchObject({ priority: 'LOW', labels: ['x'] });
      expect(copy.body.status.name).toBe('Open');
    });
  });

  describe('AC-006 / AC-007: employees update their own tasks and nobody else\'s', () => {
    let task: Awaited<ReturnType<typeof createIssue>>;
    beforeAll(async () => {
      task = await createIssue(t, team.lead, p.id, { summary: 'Alice owns this', assigneeId: team.alice.id });
    });

    it('AC-006: the assignee can move it, edit it and comment', async () => {
      const inProgress = statusId(p, 'In Progress');
      const res = await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: inProgress, description: 'Working on it', estimateHours: 3 }).expect(200);
      expect(res.body.status.name).toBe('In Progress');
      expect(res.body.description).toBe('Working on it');
      expect(res.body.permissions).toMatchObject({ canEdit: true, canAssign: false, canDelete: false });
      await t.c.post(`/issues/${task.key}/comments`, team.alice.token, { body: 'Started' }).expect(201);
    });

    it('AC-006: a member can update a task they reported even if assigned to someone else', async () => {
      const mine = (await t.c.post('/issues', team.bob.token, { projectId: p.id, type: 'BUG', summary: 'Bob found this' }).expect(201)).body;
      await t.c.patch(`/issues/${mine.key}`, team.bob.token, { priority: 'CRITICAL' }).expect(200);
    });

    it('AC-007: another member cannot modify, move or delete it', async () => {
      await t.c.patch(`/issues/${task.key}`, team.bob.token, { summary: 'hijacked' }).expect(403);
      await t.c.patch(`/issues/${task.key}`, team.bob.token, { statusId: statusId(p, 'Done') }).expect(403);
      await t.c.del(`/issues/${task.key}`, team.bob.token).expect(403);
      await t.c.patch(`/issues/${task.key}`, team.viewer.token, { summary: 'hijacked' }).expect(403);
      await t.c.post(`/issues/${task.key}/comments`, team.viewer.token, { body: 'hi' }).expect(403);
      const after = await t.c.get(`/issues/${task.key}`, team.bob.token).expect(200);
      expect(after.body.summary).toBe('Alice owns this'); // untouched
      expect(after.body.permissions.canEdit).toBe(false);
      await t.c.post(`/issues/${task.key}/comments`, team.bob.token, { body: 'Can I help?' }).expect(201); // commenting is open to project members
    });

    it('members cannot reassign; they may self-assign an unassigned task or request reassignment', async () => {
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { assigneeId: team.bob.id }).expect(403);
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { assigneeId: null }).expect(403);
      const orphan = (await t.c.post('/issues', team.alice.token, { projectId: p.id, type: 'TASK', summary: 'Nobody owns me' }).expect(201)).body;
      await t.c.patch(`/issues/${orphan.key}`, team.alice.token, { assigneeId: team.alice.id }).expect(200); // self-assign
      const req = await t.c.post(`/issues/${task.key}/request-reassignment`, team.alice.token, { reason: 'Out next week' }).expect(200);
      expect(req.body.notified).toBe(2); // project manager + team lead
      await t.c.post(`/issues/${task.key}/request-reassignment`, team.bob.token, { reason: 'not mine' }).expect(403); // only the assignee may ask
      await t.c.post(`/issues/${task.key}/request-reassignment`, team.lead.token, {}).expect(403); // leads simply reassign
    });

    it('leads and managers can reassign; the assignee changes and history shows names', async () => {
      const res = await t.c.patch(`/issues/${task.key}`, team.lead.token, { assigneeId: team.bob.id }).expect(200);
      expect(res.body.assignee.id).toBe(team.bob.id);
      await t.c.patch(`/issues/${task.key}`, team.pm.token, { assigneeId: team.alice.id }).expect(200);
      const hist = (await t.c.get(`/issues/${task.key}`, team.alice.token).expect(200)).body.history as { field: string; oldValue: string; newValue: string }[];
      expect(hist.filter((h) => h.field === 'assignee').map((h) => `${h.oldValue}→${h.newValue}`)).toEqual(expect.arrayContaining(['Alice Dev→Bob Tester', 'Bob Tester→Alice Dev']));
    });
  });

  describe('AC-008: task history records status changes', () => {
    it('records creation and every status transition with actor, old and new value', async () => {
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.alice.id });
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: statusId(p, 'In Progress') }).expect(200);
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: statusId(p, 'In Review') }).expect(200);
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { priority: 'HIGH' }).expect(200);
      const d = (await t.c.get(`/issues/${task.key}`, team.lead.token).expect(200)).body;
      const statuses = d.history.filter((h: { field: string }) => h.field === 'status').map((h: { oldValue: string; newValue: string; actor: { id: string } }) => [h.oldValue, h.newValue, h.actor.id]);
      expect(statuses).toEqual(expect.arrayContaining([['Open', 'In Progress', team.alice.id], ['In Progress', 'In Review', team.alice.id]]));
      expect(d.history.some((h: { field: string }) => h.field === 'created')).toBe(true);
      expect(d.history.some((h: { field: string; newValue: string }) => h.field === 'priority' && h.newValue === 'HIGH')).toBe(true);
      expect(d.history[0].createdAt >= d.history[d.history.length - 1].createdAt).toBe(true); // newest first
    });

    it('a no-op update writes no history', async () => {
      const task = await createIssue(t, team.lead, p.id);
      const before = (await t.c.get(`/issues/${task.key}`, team.lead.token)).body.history.length;
      await t.c.patch(`/issues/${task.key}`, team.lead.token, { summary: (await t.c.get(`/issues/${task.key}`, team.lead.token)).body.summary }).expect(200);
      expect((await t.c.get(`/issues/${task.key}`, team.lead.token)).body.history.length).toBe(before);
    });

    it('stamps the completion date when a task reaches Done and clears it on reopen (FR-TASK-013)', async () => {
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.alice.id });
      const done = (await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: statusId(p, 'Done') }).expect(200)).body;
      expect(done.completedAt).toEqual(expect.any(String));
      expect(done.permissions.canReopen).toBe(false); // alice is a member
      const reopened = (await t.c.post(`/issues/${task.key}/reopen`, team.lead.token).expect(200)).body;
      expect(reopened.completedAt).toBeNull();
      expect(reopened.status.name).toBe('Open');
    });
  });

  describe('reopening completed tasks (FR-TASK-012)', () => {
    it('members cannot move a Done task back; leads, managers and admins can', async () => {
      const task = await createIssue(t, team.lead, p.id, { assigneeId: team.alice.id });
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: statusId(p, 'Done') }).expect(200);
      await t.c.patch(`/issues/${task.key}`, team.alice.token, { statusId: statusId(p, 'In Progress') }).expect(403);
      await t.c.post(`/issues/${task.key}/reopen`, team.alice.token).expect(403);
      await t.c.post(`/issues/${task.key}/reopen`, team.bob.token).expect(403);
      await t.c.patch(`/issues/${task.key}`, team.lead.token, { statusId: statusId(p, 'In Progress') }).expect(200);
      await t.c.post(`/issues/${task.key}/reopen`, team.lead.token).expect(409); // not completed any more
    });
  });

  describe('AC-009: the Kanban board reflects task updates', () => {
    it('lists tasks grouped by their current status and moves them when the status changes', async () => {
      const bp = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id] });
      const a = await createIssue(t, team.lead, bp.id, { summary: 'Card A', assigneeId: team.alice.id });
      const b = await createIssue(t, team.lead, bp.id, { summary: 'Card B' });
      const board = async () => {
        const res = await t.c.get(`/issues?projectId=${bp.key}&pageSize=200`, team.alice.token).expect(200);
        const byStatus = new Map<string, string[]>();
        for (const i of res.body.items) byStatus.set(i.status.name, [...(byStatus.get(i.status.name) ?? []), i.key]);
        return byStatus;
      };
      expect([...(await board()).get('Open')!].sort()).toEqual([a.key, b.key].sort());

      await t.c.patch(`/issues/${a.key}`, team.alice.token, { statusId: statusId(bp, 'In Progress') }).expect(200);
      let cols = await board();
      expect(cols.get('Open')).toEqual([b.key]);
      expect(cols.get('In Progress')).toEqual([a.key]);

      await t.c.patch(`/issues/${a.key}`, team.alice.token, { statusId: statusId(bp, 'Done') }).expect(200);
      cols = await board();
      expect(cols.get('Done')).toEqual([a.key]);
      expect(cols.get('In Progress')).toBeUndefined();
    });

    it('rejects a status that belongs to another project', async () => {
      const other = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id] });
      const task = await createIssue(t, team.lead, p.id);
      await t.c.patch(`/issues/${task.key}`, team.lead.token, { statusId: statusId(other, 'Done') }).expect(400);
    });
  });

  describe('deleting tasks: admin yes, manager yes, lead limited, member no', () => {
    it('applies the PRD matrix and soft-deletes', async () => {
      const leadOwn = await createIssue(t, team.lead, p.id, { summary: 'lead made me' });
      const pmMade = await createIssue(t, team.pm, p.id, { summary: 'pm made me' });
      const aliceMade = await createIssue(t, team.alice, p.id, { summary: 'alice made me' });

      await t.c.del(`/issues/${pmMade.key}`, team.lead.token).expect(403); // lead: only tasks they reported
      await t.c.del(`/issues/${aliceMade.key}`, team.alice.token).expect(403); // member: never
      await t.c.del(`/issues/${aliceMade.key}`, team.viewer.token).expect(403);
      await t.c.del(`/issues/${leadOwn.key}`, team.lead.token).expect(204);
      await t.c.del(`/issues/${pmMade.key}`, team.pm.token).expect(204);
      await t.c.del(`/issues/${aliceMade.key}`, team.admin.token).expect(204);

      await t.c.get(`/issues/${leadOwn.key}`, team.lead.token).expect(404);
      const list = await t.c.get(`/issues?projectId=${p.key}&pageSize=200`, team.admin.token).expect(200);
      const keys = list.body.items.map((i: { key: string }) => i.key);
      expect(keys).not.toContain(leadOwn.key);
      const row = await t.prisma.issue.findUnique({ where: { id: leadOwn.id } });
      expect(row?.deletedAt).not.toBeNull(); // soft delete: the row is still there
      const audit = await t.prisma.auditLog.count({ where: { action: 'issue.deleted', entityId: leadOwn.id } });
      expect(audit).toBe(1);
    });
  });

  describe('search, filters, sorting and pagination (FR-TASK-010)', () => {
    let sp: Proj;
    beforeAll(async () => {
      sp = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id, team.bob.id], key: 'SRCH' });
      const mk = (b: Record<string, unknown>) => createIssue(t, team.lead, sp.id, b);
      await mk({ summary: 'Fix login redirect', priority: 'CRITICAL', type: 'BUG', assigneeId: team.alice.id, labels: ['auth'], dueDate: '2020-01-01' });
      await mk({ summary: 'Add dark mode', priority: 'LOW', type: 'ENHANCEMENT', assigneeId: team.bob.id, labels: ['ui'], dueDate: daysFromNow(10) });
      await mk({ summary: 'API integration', priority: 'HIGH', type: 'STORY', labels: ['api', 'auth'] });
      const done = await mk({ summary: 'Write docs', priority: 'MEDIUM', assigneeId: team.alice.id });
      await t.c.patch(`/issues/${done.key}`, team.lead.token, { statusId: statusId(sp, 'Done') }).expect(200);
    });
    const search = async (qs: string, who: Actor = team.lead) => (await t.c.get(`/issues?projectId=SRCH&${qs}`, who.token).expect(200)).body as { total: number; items: { key: string; summary: string }[] };

    it('filters by priority, type, label, assignee, status category and overdue', async () => {
      expect((await search('priority=CRITICAL')).items.map((i) => i.summary)).toEqual(['Fix login redirect']);
      expect((await search('priority=CRITICAL,LOW')).total).toBe(2); // OR within a field
      expect((await search('type=ENHANCEMENT')).items.map((i) => i.summary)).toEqual(['Add dark mode']);
      expect((await search('label=auth')).total).toBe(2);
      expect((await search('label=auth&priority=HIGH')).items.map((i) => i.summary)).toEqual(['API integration']); // AND across fields
      expect((await search('assigneeId=unassigned')).items.map((i) => i.summary)).toEqual(['API integration']);
      expect((await search(`assigneeId=${team.bob.id}`)).items.map((i) => i.summary)).toEqual(['Add dark mode']);
      expect((await search('assigneeId=me', team.alice)).total).toBe(2);
      expect((await search('statusCategory=DONE')).items.map((i) => i.summary)).toEqual(['Write docs']);
      expect((await search('statusCategory=TODO,IN_PROGRESS')).total).toBe(3);
      expect((await search('overdue=true')).items.map((i) => i.summary)).toEqual(['Fix login redirect']);
      expect((await search(`dueFrom=${daysFromNow(5)}&dueTo=${daysFromNow(15)}`)).items.map((i) => i.summary)).toEqual(['Add dark mode']);
    });

    it('searches text and task keys, case-insensitively', async () => {
      expect((await search('q=LOGIN')).items.map((i) => i.summary)).toEqual(['Fix login redirect']);
      expect((await search('q=integration')).total).toBe(1);
      const first = (await search('sort=number&order=asc')).items[0]!;
      expect((await search(`q=${first.key}`)).items.map((i) => i.key)).toEqual([first.key]);
      expect((await search('q=zzz-nothing')).total).toBe(0);
    });

    it('sorts and paginates', async () => {
      const byPriority = await search('sort=priority&order=asc');
      expect(byPriority.items.map((i) => i.summary)).toEqual(['Fix login redirect', 'API integration', 'Write docs', 'Add dark mode']);
      const page1 = (await t.c.get('/issues?projectId=SRCH&pageSize=3&page=1&sort=number&order=asc', team.lead.token).expect(200)).body;
      const page2 = (await t.c.get('/issues?projectId=SRCH&pageSize=3&page=2&sort=number&order=asc', team.lead.token).expect(200)).body;
      expect(page1.total).toBe(4);
      expect(page1.items).toHaveLength(3);
      expect(page2.items).toHaveLength(1);
      expect(page1.items.map((i: { key: string }) => i.key)).not.toContain(page2.items[0].key);
      await t.c.get('/issues?pageSize=1000', team.lead.token).expect(400);
      await t.c.get('/issues?sort=passwordHash', team.lead.token).expect(400); // sort fields are whitelisted
    });

    it('is safe against injection-style input', async () => {
      for (const q of ["' OR 1=1 --", '"; DROP TABLE issues; --', '%', '\\', '<script>alert(1)</script>']) {
        const res = await t.c.get('/issues').query({ q }).set('Authorization', `Bearer ${team.lead.token}`).expect(200);
        expect(res.body.total).toBe(0);
      }
      expect(await t.prisma.issue.count()).toBeGreaterThan(0); // tables still exist
    });
  });

  describe('bulk updates (FR-TASK-011)', () => {
    it('applies changes per task, authorising each one separately', async () => {
      const bp = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.lead.id, team.alice.id, team.bob.id] });
      const a1 = await createIssue(t, team.lead, bp.id, { assigneeId: team.alice.id });
      const a2 = await createIssue(t, team.lead, bp.id, { assigneeId: team.alice.id });
      const b1 = await createIssue(t, team.lead, bp.id, { assigneeId: team.bob.id });

      const lead = await t.c.patch('/issues/bulk', team.lead.token, { ids: [a1.id, a2.id, b1.id], priority: 'HIGH' }).expect(200);
      expect(lead.body).toEqual({ updated: 3, failed: [] });

      const mixed = await t.c.patch('/issues/bulk', team.alice.token, { ids: [a1.id, a2.id, b1.id], statusId: statusId(bp, 'In Progress') }).expect(200);
      expect(mixed.body.updated).toBe(2); // alice owns two of the three
      expect(mixed.body.failed).toHaveLength(1);
      expect(mixed.body.failed[0].id).toBe(b1.id);

      await t.c.patch('/issues/bulk', team.lead.token, { ids: [a1.id] }).expect(400); // nothing to change
      await t.c.patch('/issues/bulk', team.lead.token, { ids: [], priority: 'LOW' }).expect(400);
      const unassign = await t.c.patch('/issues/bulk', team.lead.token, { ids: [a1.id, a2.id], assigneeId: null }).expect(200);
      expect(unassign.body.updated).toBe(2);
    });
  });

  describe('watchers and archived projects', () => {
    it('lets anyone who can see a task follow or unfollow it', async () => {
      const task = await createIssue(t, team.lead, p.id);
      const w = await t.c.post(`/issues/${task.key}/watch`, team.viewer.token).expect(200);
      expect(w.body.watching).toBe(true);
      expect((await t.c.get(`/issues/${task.key}`, team.viewer.token)).body.isWatching).toBe(true);
      await t.c.del(`/issues/${task.key}/watch`, team.viewer.token).expect(200);
      expect((await t.c.get(`/issues/${task.key}`, team.viewer.token)).body.isWatching).toBe(false);
    });

    it('unknown or malformed ids are 404, never 500', async () => {
      for (const id of ['NOPE-1', 'not-a-key', '00000000-0000-4000-8000-000000000000', "1'; DROP TABLE issues;--"]) {
        await t.c.get('/issues/' + encodeURIComponent(id), team.lead.token).expect(404);
      }
    });
  });
});
