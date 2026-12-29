import { Role } from '@prisma/client';
import { Policy } from './policy';

const { ORG_ADMIN: ADMIN, PROJECT_MANAGER: PM, TEAM_LEAD: LEAD, MEMBER, VIEWER, SUPER_ADMIN } = Role;

/** The PRD permission matrix (section 2), one row per feature. Yes/No/Limited are encoded as booleans. */
describe('Policy vs the PRD permission matrix', () => {
  it.each([
    ['Create projects', Policy.canCreateProject, { ADMIN: true, PM: true, LEAD: false, MEMBER: false, VIEWER: false }],
    ['Manage users (edit/deactivate)', Policy.canManageUsers, { ADMIN: true, PM: false, LEAD: false, MEMBER: false, VIEWER: false }],
    ['Create tasks', Policy.canCreateIssue, { ADMIN: true, PM: true, LEAD: true, MEMBER: true, VIEWER: false }],
    ['Assign tasks', Policy.canAssign, { ADMIN: true, PM: true, LEAD: true, MEMBER: false, VIEWER: false }],
    ['Reopen completed tasks', Policy.canReopen, { ADMIN: true, PM: true, LEAD: true, MEMBER: false, VIEWER: false }],
    ['Comment', Policy.canComment, { ADMIN: true, PM: true, LEAD: true, MEMBER: true, VIEWER: false }],
  ])('%s', (_name, fn, expected) => {
    const f = fn as (r: Role) => boolean;
    expect(f(ADMIN)).toBe(expected.ADMIN);
    expect(f(PM)).toBe(expected.PM);
    expect(f(LEAD)).toBe(expected.LEAD);
    expect(f(MEMBER)).toBe(expected.MEMBER);
    expect(f(VIEWER)).toBe(expected.VIEWER);
    expect(f(SUPER_ADMIN)).toBe(false); // the platform admin never touches tenant data
  });

  it('Members may request reassignment but not assign', () => {
    expect(Policy.canRequestReassignment(MEMBER)).toBe(true);
    expect(Policy.canRequestReassignment(LEAD)).toBe(false);
    expect(Policy.canAssign(MEMBER)).toBe(false);
  });

  describe('Manage users: Limited (manager) vs full (admin)', () => {
    it('admin can invite every organization role but never a Super Admin', () => {
      for (const r of [ADMIN, PM, LEAD, MEMBER, VIEWER]) expect(Policy.canInvite(ADMIN, r)).toBe(true);
      expect(Policy.canInvite(ADMIN, SUPER_ADMIN)).toBe(false);
    });
    it('project manager can only invite lead / member / viewer', () => {
      expect(Policy.canInvite(PM, LEAD)).toBe(true);
      expect(Policy.canInvite(PM, MEMBER)).toBe(true);
      expect(Policy.canInvite(PM, VIEWER)).toBe(true);
      expect(Policy.canInvite(PM, PM)).toBe(false);
      expect(Policy.canInvite(PM, ADMIN)).toBe(false);
    });
    it('leads, members and viewers cannot invite at all', () => {
      for (const r of [LEAD, MEMBER, VIEWER]) expect(Policy.canInvite(r, MEMBER)).toBe(false);
    });
  });

  describe('Update own tasks', () => {
    const mine = { assigneeId: 'me', reporterId: 'someone' };
    const reported = { assigneeId: 'other', reporterId: 'me' };
    const others = { assigneeId: 'other', reporterId: 'someone' };

    it('member: only tasks assigned to or reported by them, and only inside their project', () => {
      expect(Policy.canUpdateIssue(MEMBER, 'me', mine, true)).toBe(true);
      expect(Policy.canUpdateIssue(MEMBER, 'me', reported, true)).toBe(true);
      expect(Policy.canUpdateIssue(MEMBER, 'me', others, true)).toBe(false); // AC-007
      expect(Policy.canUpdateIssue(MEMBER, 'me', mine, false)).toBe(false);
    });
    it('lead and manager: any task in their project, nothing outside it', () => {
      for (const r of [LEAD, PM]) {
        expect(Policy.canUpdateIssue(r, 'me', others, true)).toBe(true);
        expect(Policy.canUpdateIssue(r, 'me', others, false)).toBe(false);
      }
    });
    it('admin: any task in the organization', () => {
      expect(Policy.canUpdateIssue(ADMIN, 'me', others, false)).toBe(true);
    });
    it('viewer and super admin can never update', () => {
      expect(Policy.canUpdateIssue(VIEWER, 'me', mine, true)).toBe(false);
      expect(Policy.canUpdateIssue(SUPER_ADMIN, 'me', mine, true)).toBe(false);
    });
  });

  describe('Delete tasks: Admin yes, Manager yes, Lead limited, Member no', () => {
    const own = { assigneeId: null, reporterId: 'me' };
    const notOwn = { assigneeId: null, reporterId: 'x' };
    it('admin and manager', () => {
      expect(Policy.canDeleteIssue(ADMIN, 'me', notOwn, false)).toBe(true);
      expect(Policy.canDeleteIssue(PM, 'me', notOwn, true)).toBe(true);
      expect(Policy.canDeleteIssue(PM, 'me', notOwn, false)).toBe(false);
    });
    it('lead: only tasks they reported', () => {
      expect(Policy.canDeleteIssue(LEAD, 'me', own, true)).toBe(true);
      expect(Policy.canDeleteIssue(LEAD, 'me', notOwn, true)).toBe(false);
    });
    it('member and viewer: never', () => {
      expect(Policy.canDeleteIssue(MEMBER, 'me', own, true)).toBe(false);
      expect(Policy.canDeleteIssue(VIEWER, 'me', own, true)).toBe(false);
    });
  });

  it('View reports: All / Project / Team / Own', () => {
    expect(Policy.reportScope(ADMIN)).toBe('ORG');
    expect(Policy.reportScope(PM)).toBe('MANAGED');
    expect(Policy.reportScope(LEAD)).toBe('TEAM');
    expect(Policy.reportScope(MEMBER)).toBe('OWN');
    expect(Policy.reportScope(VIEWER)).toBe('NONE');
    expect(Policy.reportScope(SUPER_ADMIN)).toBe('NONE');
  });

  it('only admins manage organization structure and read the audit log', () => {
    for (const r of [PM, LEAD, MEMBER, VIEWER]) {
      expect(Policy.canManageStructure(r)).toBe(false);
      expect(Policy.canViewAuditLog(r)).toBe(false);
    }
    expect(Policy.canManageStructure(ADMIN)).toBe(true);
    expect(Policy.canViewAuditLog(ADMIN)).toBe(true);
  });
});
