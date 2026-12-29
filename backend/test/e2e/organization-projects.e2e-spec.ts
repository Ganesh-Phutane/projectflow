import { createApp, TestApp } from '../helpers/app';
import { Actor, buildOrg, createIssue, createOrg, createProject, inviteUser, PASSWORD, seedSuperAdmin, Team, uniq } from '../helpers/world';

describe('Organization onboarding, users and projects', () => {
  let t: TestApp;
  let sa: Actor;
  let team: Team;

  beforeAll(async () => {
    t = await createApp();
    sa = await seedSuperAdmin(t);
    team = await buildOrg(t, sa, 'OrgCo');
  });
  afterAll(() => t.close());

  describe('AC-001: an organization can be created and its admin registered', () => {
    it('Super Admin creates an organization; its admin is invited by e-mail and can sign in after accepting', async () => {
      const adminEmail = `new.admin.${uniq()}@pf.test`;
      const res = await t.c.post('/admin/organizations', sa.token, { name: 'Globex', adminName: 'Gina Admin', adminEmail }).expect(201);
      expect(res.body.organization).toMatchObject({ name: 'Globex', isActive: true });
      expect(res.body.admin.email).toBe(adminEmail);
      expect(res.body.inviteUrl).toBeUndefined(); // links are only echoed in dev mode (EXPOSE_DEV_LINKS)

      await t.c.post('/auth/login', null, { email: adminEmail, password: PASSWORD }).expect(401); // not activated yet
      const token = t.mail.tokenFor(adminEmail);
      const accepted = await t.c.post('/auth/accept-invite', null, { token, name: 'Gina Admin', password: PASSWORD }).expect(201);
      expect(accepted.body.user.role).toBe('ORG_ADMIN');
      expect(accepted.body.user.organization.name).toBe('Globex');
    });

    it('slugs and admin e-mails are unique; only the Super Admin may create organizations', async () => {
      const dupSlug = `dup-${uniq()}`;
      await t.c.post('/admin/organizations', sa.token, { name: 'Dup One', slug: dupSlug, adminName: 'A', adminEmail: `a.${uniq()}@pf.test` }).expect(201);
      await t.c.post('/admin/organizations', sa.token, { name: 'Dup Two', slug: dupSlug, adminName: 'B', adminEmail: `b.${uniq()}@pf.test` }).expect(409);
      await t.c.post('/admin/organizations', sa.token, { name: 'Same Email', adminName: 'C', adminEmail: team.admin.email }).expect(409);
      await t.c.post('/admin/organizations', team.admin.token, { name: 'Sneaky', adminName: 'S', adminEmail: `s.${uniq()}@pf.test` }).expect(403);
      await t.c.post('/admin/organizations', team.alice.token, { name: 'Sneaky', adminName: 'S', adminEmail: `s.${uniq()}@pf.test` }).expect(403);
      await t.c.get('/admin/organizations', sa.token).expect(200);
    });

    it('a suspended organization cannot sign in or use the API', async () => {
      const { orgId, admin } = await createOrg(t, sa, 'Suspendable');
      await t.c.get('/projects', admin.token).expect(200);
      await t.c.patch(`/admin/organizations/${orgId}`, sa.token, { isActive: false }).expect(200);
      await t.c.get('/projects', admin.token).expect(403);
      await t.c.post('/auth/login', null, { email: admin.email, password: PASSWORD }).expect(401);
      await t.c.patch(`/admin/organizations/${orgId}`, sa.token, { isActive: true }).expect(200);
      await t.c.get('/projects', admin.token).expect(200);
    });

    it('admins can read and rename their own organization profile; others cannot rename', async () => {
      const org = await t.c.get('/organization', team.alice.token).expect(200);
      expect(org.body.id).toBe(team.orgId);
      await t.c.patch('/organization', team.alice.token, { name: 'Hacked' }).expect(403);
      await t.c.patch('/organization', team.admin.token, { name: 'OrgCo Renamed' }).expect(200);
    });
  });

  describe('AC-002: admins add and invite employees ("Manage users: Limited" for managers)', () => {
    it('admin can invite every organization role', async () => {
      for (const role of ['ORG_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'MEMBER', 'VIEWER'] as const) {
        await t.c.post('/users/invitations', team.admin.token, { email: `${role}.${uniq()}@pf.test`, name: role, role }).expect(201);
      }
    });

    it('a project manager may only invite leads, members and viewers', async () => {
      for (const role of ['TEAM_LEAD', 'MEMBER', 'VIEWER']) {
        await t.c.post('/users/invitations', team.pm.token, { email: `${role}.${uniq()}@pf.test`, name: role, role }).expect(201);
      }
      for (const role of ['ORG_ADMIN', 'PROJECT_MANAGER']) {
        await t.c.post('/users/invitations', team.pm.token, { email: `${role}.${uniq()}@pf.test`, name: role, role }).expect(403);
      }
    });

    it('leads, members and viewers cannot invite; nobody can create a Super Admin', async () => {
      for (const who of [team.lead, team.alice, team.viewer]) {
        await t.c.post('/users/invitations', who.token, { email: `x.${uniq()}@pf.test`, name: 'X', role: 'MEMBER' }).expect(403);
      }
      await t.c.post('/users/invitations', team.admin.token, { email: `x.${uniq()}@pf.test`, name: 'X', role: 'SUPER_ADMIN' }).expect(400);
    });

    it('rejects duplicate e-mails, invalid input and unknown departments', async () => {
      await t.c.post('/users/invitations', team.admin.token, { email: team.alice.email, name: 'Dup', role: 'MEMBER' }).expect(409);
      await t.c.post('/users/invitations', team.admin.token, { email: 'not-an-email', name: 'X', role: 'MEMBER' }).expect(400);
      await t.c.post('/users/invitations', team.admin.token, { email: `d.${uniq()}@pf.test`, name: 'X', role: 'MEMBER', departmentId: '00000000-0000-4000-8000-000000000000' }).expect(404);
    });

    it('lists people with an INVITED status for pending users, filterable by role and status', async () => {
      const email = `inv.${uniq()}@pf.test`;
      await t.c.post('/users/invitations', team.admin.token, { email, name: 'Pending Pete', role: 'MEMBER' }).expect(201);
      const all = await t.c.get('/users?pageSize=200', team.alice.token).expect(200); // any member can list colleagues
      expect(all.body.items.find((u: { email: string }) => u.email === email).status).toBe('INVITED');
      const invited = await t.c.get('/users?status=INVITED', team.admin.token).expect(200);
      expect(invited.body.items.every((u: { status: string }) => u.status === 'INVITED')).toBe(true);
      const leads = await t.c.get('/users?role=TEAM_LEAD', team.admin.token).expect(200);
      expect(leads.body.items.map((u: { id: string }) => u.id)).toContain(team.lead.id);
      expect(JSON.stringify(all.body)).not.toMatch(/passwordHash|scrypt/);
    });

    it('only admins change roles; the last admin cannot be demoted or deactivated; nobody deactivates themselves', async () => {
      await t.c.patch(`/users/${team.bob.id}`, team.pm.token, { role: 'TEAM_LEAD' }).expect(403);
      await t.c.patch(`/users/${team.bob.id}`, team.bob.token, { role: 'ORG_ADMIN' }).expect(403);
      await t.c.patch(`/users/${team.admin.id}`, team.admin.token, { role: 'MEMBER' }).expect(409); // last active admin
      await t.c.patch(`/users/${team.admin.id}`, team.admin.token, { isActive: false }).expect(409);
      await t.c.patch(`/users/${team.bob.id}`, team.admin.token, { role: 'SUPER_ADMIN' }).expect(400);
      const changed = await t.c.patch(`/users/${team.bob.id}`, team.admin.token, { designation: 'QA Lead' }).expect(200);
      expect(changed.body.designation).toBe('QA Lead');
    });

    it('a project manager who still manages a project cannot be demoted', async () => {
      const mgr = await inviteUser(t, team.admin, 'PROJECT_MANAGER', 'Busy Manager');
      await createProject(t, team.admin, { managerId: mgr.id, memberIds: [team.alice.id] });
      await t.c.patch(`/users/${mgr.id}`, team.admin.token, { role: 'MEMBER' }).expect(409);
    });

    it('departments and teams: admin-only management, lead must be lead-capable', async () => {
      await t.c.post('/departments', team.pm.token, { name: 'Nope' }).expect(403);
      const dep = await t.c.post('/departments', team.admin.token, { name: `Engineering ${uniq()}` }).expect(201);
      await t.c.post('/departments', team.admin.token, { name: dep.body.name }).expect(409);
      await t.c.post('/teams', team.lead.token, { name: 'Nope' }).expect(403);
      await t.c.post('/teams', team.admin.token, { name: `Bad lead ${uniq()}`, leadId: team.alice.id }).expect(400); // a plain member cannot lead
      const created = await t.c.post('/teams', team.admin.token, { name: `Backend ${uniq()}`, departmentId: dep.body.id, leadId: team.lead.id, memberIds: [team.alice.id] }).expect(201);
      expect(created.body.memberCount).toBe(2); // lead is added automatically
      await t.c.put(`/teams/${created.body.id}/members`, team.admin.token, { userIds: [team.bob.id] }).expect(200);
      const after = await t.c.get(`/teams/${created.body.id}`, team.alice.token).expect(200);
      expect(after.body.members.map((m: { id: string }) => m.id).sort()).toEqual([team.bob.id, team.lead.id].sort());
      await t.c.del(`/departments/${dep.body.id}`, team.admin.token).expect(409); // still has a team
      await t.c.del(`/teams/${created.body.id}`, team.admin.token).expect(204);
      await t.c.del(`/departments/${dep.body.id}`, team.admin.token).expect(204);
    });
  });

  describe('AC-003: admins can create multiple projects', () => {
    it('creates several projects with generated, unique keys and the default workflow', async () => {
      const a = await createProject(t, team.admin, { name: 'JLR K53 R2026x Automation', managerId: team.pm.id, memberIds: [team.alice.id] });
      const b = await createProject(t, team.admin, { name: 'JLR K53 R2026x Automation', managerId: team.pm.id, memberIds: [team.bob.id] });
      expect(a.key).toBe('JKRA');
      expect(b.key).not.toBe(a.key); // same name: key is made unique
      expect(a.statuses.map((s) => s.name)).toEqual(['Open', 'To Do', 'In Progress', 'In Review', 'Testing', 'Done']);
      expect(a.statuses.map((s) => s.category)).toEqual(['TODO', 'TODO', 'IN_PROGRESS', 'IN_PROGRESS', 'IN_PROGRESS', 'DONE']);
      const list = await t.c.get('/projects', team.admin.token).expect(200);
      expect(list.body.items.map((p: { key: string }) => p.key)).toEqual(expect.arrayContaining([a.key, b.key]));
    });

    it('honours an explicit key but rejects duplicates and malformed keys', async () => {
      const key = `K${uniq().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)}`;
      const p = await createProject(t, team.admin, { key, managerId: team.pm.id, memberIds: [team.alice.id] });
      expect(p.key).toBe(key);
      await t.c.post('/projects', team.admin.token, { ...validProject(team), key }).expect(409);
      for (const bad of ['1ABC', 'A', 'TOOLONGKEY123', 'AB CD', 'AB-CD']) {
        await t.c.post('/projects', team.admin.token, { ...validProject(team), key: bad }).expect(400);
      }
    });

    it('project managers can create projects; leads, members and viewers cannot', async () => {
      await t.c.post('/projects', team.pm.token, validProject(team)).expect(201);
      for (const who of [team.lead, team.alice, team.viewer]) {
        await t.c.post('/projects', who.token, validProject(team)).expect(403);
      }
    });

    it('validates dates, manager role and member existence', async () => {
      await t.c.post('/projects', team.admin.token, { ...validProject(team), startDate: '2026-05-10', endDate: '2026-05-01' }).expect(400);
      await t.c.post('/projects', team.admin.token, { ...validProject(team), startDate: '2026-02-31' }).expect(400);
      await t.c.post('/projects', team.admin.token, { ...validProject(team), managerId: team.alice.id }).expect(400); // a member cannot manage projects
      await t.c.post('/projects', team.admin.token, { ...validProject(team), memberIds: [] }).expect(400);
      await t.c.post('/projects', team.admin.token, { ...validProject(team), memberIds: ['00000000-0000-4000-8000-000000000000'] }).expect(400);
    });

    it('the project key is immutable', async () => {
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id] });
      await t.c.patch(`/projects/${p.key}`, team.admin.token, { key: 'NEWKEY' }).expect(400);
      await t.c.patch(`/projects/${p.key}`, team.admin.token, { name: 'Renamed' }).expect(200);
    });
  });

  describe('AC-004: a project manager can assign project members', () => {
    it('the managing PM edits members; another PM and plain members cannot', async () => {
      const otherPm = await inviteUser(t, team.admin, 'PROJECT_MANAGER', 'Other Manager');
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id] });

      const res = await t.c.put(`/projects/${p.key}/members`, team.pm.token, { memberIds: [team.alice.id, team.bob.id, team.lead.id] }).expect(200);
      expect(res.body.members.map((m: { id: string }) => m.id).sort()).toEqual([team.alice.id, team.bob.id, team.lead.id, team.pm.id].sort());

      await t.c.put(`/projects/${p.key}/members`, otherPm.token, { memberIds: [team.alice.id] }).expect(404); // private project: invisible to non-members
      await t.c.put(`/projects/${p.key}/members`, team.alice.token, { memberIds: [team.alice.id] }).expect(403);
      await t.c.patch(`/projects/${p.key}`, team.alice.token, { name: 'x' }).expect(403);
    });

    it('a visible project is still protected from non-managers', async () => {
      const otherPm = await inviteUser(t, team.admin, 'PROJECT_MANAGER', 'Visible-only Manager');
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id, otherPm.id], visibility: 'ORGANIZATION' });
      await t.c.put(`/projects/${p.key}/members`, otherPm.token, { memberIds: [team.alice.id] }).expect(403); // member, but not the manager
      await t.c.put(`/projects/${p.key}/members`, team.admin.token, { memberIds: [team.alice.id, otherPm.id, team.bob.id] }).expect(200);
    });

    it('members with open tasks cannot be removed until the work is reassigned', async () => {
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id, team.bob.id] });
      const task = await createIssue(t, team.pm, p.id, { assigneeId: team.bob.id });
      const blocked = await t.c.put(`/projects/${p.key}/members`, team.pm.token, { memberIds: [team.alice.id] }).expect(409);
      expect(blocked.body.message).toMatch(/open tasks/i);
      await t.c.patch(`/issues/${task.key}`, team.pm.token, { assigneeId: team.alice.id }).expect(200);
      await t.c.put(`/projects/${p.key}/members`, team.pm.token, { memberIds: [team.alice.id] }).expect(200);
    });

    it('the manager always remains a member, even if omitted', async () => {
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id] });
      const res = await t.c.put(`/projects/${p.key}/members`, team.admin.token, { memberIds: [team.bob.id] }).expect(200);
      expect(res.body.members.map((m: { id: string }) => m.id)).toContain(team.pm.id);
    });

    it('newly added members are notified', async () => {
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id] });
      await t.c.put(`/projects/${p.key}/members`, team.pm.token, { memberIds: [team.alice.id, team.bob.id] }).expect(200);
      const n = await t.c.get('/notifications', team.bob.token).expect(200);
      expect(n.body.items.some((x: { type: string; projectId: string }) => x.type === 'PROJECT_ADDED' && x.projectId === p.id)).toBe(true);
    });
  });

  describe('visibility, archive and restore', () => {
    it('PRIVATE projects are invisible (404, not 403) to non-members; ORGANIZATION projects are read-only to them', async () => {
      const priv = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id], visibility: 'PRIVATE' });
      const open = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id], visibility: 'ORGANIZATION' });

      await t.c.get(`/projects/${priv.key}`, team.bob.token).expect(404);
      await t.c.get(`/projects/${priv.id}`, team.bob.token).expect(404);
      const bobList = await t.c.get('/projects', team.bob.token).expect(200);
      const keys = bobList.body.items.map((p: { key: string }) => p.key);
      expect(keys).toContain(open.key);
      expect(keys).not.toContain(priv.key);

      await t.c.get(`/projects/${open.key}`, team.bob.token).expect(200);
      await t.c.post('/issues', team.bob.token, { projectId: open.id, type: 'TASK', summary: 'Drive-by' }).expect(403); // visible, but not a member
      await t.c.post('/issues', team.bob.token, { projectId: priv.id, type: 'TASK', summary: 'Drive-by' }).expect(404);
    });

    it('archived projects disappear from default lists, become read-only, and can be restored', async () => {
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id] });
      const task = await createIssue(t, team.pm, p.id, { assigneeId: team.alice.id });

      await t.c.post(`/projects/${p.key}/archive`, team.alice.token).expect(403);
      await t.c.post(`/projects/${p.key}/archive`, team.pm.token).expect(201);
      await t.c.post(`/projects/${p.key}/archive`, team.pm.token).expect(409);

      const defaults = await t.c.get('/projects', team.pm.token).expect(200);
      expect(defaults.body.items.map((x: { key: string }) => x.key)).not.toContain(p.key);
      const archived = await t.c.get('/projects?archived=true', team.pm.token).expect(200);
      expect(archived.body.items.map((x: { key: string }) => x.key)).toContain(p.key);

      await t.c.post('/issues', team.pm.token, { projectId: p.id, type: 'TASK', summary: 'late' }).expect(409);
      await t.c.patch(`/issues/${task.key}`, team.pm.token, { summary: 'edit' }).expect(409);
      await t.c.patch(`/projects/${p.key}`, team.pm.token, { name: 'Edit archived' }).expect(409);

      await t.c.post(`/projects/${p.key}/restore`, team.pm.token).expect(201);
      await t.c.patch(`/issues/${task.key}`, team.pm.token, { summary: 'edit' }).expect(200);
    });

    it('project health and progress reflect live task data', async () => {
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id] });
      const detail0 = await t.c.get(`/projects/${p.key}`, team.pm.token).expect(200);
      expect(detail0.body.progress).toMatchObject({ total: 0, percent: 0, health: 'ON_TRACK' });
      const done = p.statuses.find((s) => s.name === 'Done')!.id;
      const a = await createIssue(t, team.pm, p.id, { assigneeId: team.alice.id });
      await createIssue(t, team.pm, p.id, { assigneeId: team.alice.id, dueDate: '2020-01-01' }); // overdue
      await t.c.patch(`/issues/${a.key}`, team.pm.token, { statusId: done }).expect(200);
      const detail = await t.c.get(`/projects/${p.key}`, team.pm.token).expect(200);
      expect(detail.body.progress).toMatchObject({ total: 2, done: 1, overdue: 1, percent: 50, health: 'OFF_TRACK' }); // 1 of 1 open task is overdue
    });

    it('records project activity (FR-PROJ-007)', async () => {
      const p = await createProject(t, team.admin, { managerId: team.pm.id, memberIds: [team.alice.id] });
      await createIssue(t, team.pm, p.id, { summary: 'Track me' });
      await t.c.patch(`/projects/${p.key}`, team.pm.token, { status: 'ON_HOLD' }).expect(200);
      const act = await t.c.get(`/projects/${p.key}/activity`, team.alice.token).expect(200);
      const texts = act.body.map((a: { text: string }) => a.text).join(' | ');
      expect(texts).toMatch(/created/);
      expect(texts).toMatch(/updated/);
    });
  });
});

function validProject(team: Team) {
  return {
    name: `Valid ${uniq()}`,
    managerId: team.pm.id,
    category: 'WEBSITE',
    priority: 'HIGH',
    status: 'PLANNING',
    startDate: '2026-03-01',
    visibility: 'PRIVATE',
    memberIds: [team.alice.id],
  };
}
