import { Role } from '@prisma/client';

/**
 * Central RBAC rules, written straight from the PRD permission matrix (section 2).
 * Everything here is a pure function so it can be unit-tested against the matrix.
 * Tenant isolation and project visibility are enforced in the services; this file answers
 * "is this ROLE allowed to do this ACTION on this kind of resource?".
 */
export type ReportScope = 'ORG' | 'MANAGED' | 'TEAM' | 'OWN' | 'NONE';

export interface IssueRef {
  assigneeId: string | null;
  reporterId: string;
}

const ADMIN = Role.ORG_ADMIN;
const PM = Role.PROJECT_MANAGER;
const LEAD = Role.TEAM_LEAD;
const MEMBER = Role.MEMBER;

/** Roles a "Project Manager" may invite ("Manage users: Limited"). */
const PM_INVITABLE: Role[] = [LEAD, MEMBER, Role.VIEWER];
const ORG_ROLES: Role[] = [ADMIN, PM, LEAD, MEMBER, Role.VIEWER];

export const Policy = {
  orgRoles: ORG_ROLES,

  canCreateProject: (role: Role) => role === ADMIN || role === PM,

  /** Edit/deactivate users and change roles. */
  canManageUsers: (role: Role) => role === ADMIN,

  /** Invite a user with `target` role. Admin: any org role. Manager: limited. */
  canInvite: (role: Role, target: Role) =>
    role === ADMIN ? ORG_ROLES.includes(target) : role === PM ? PM_INVITABLE.includes(target) : false,

  /** Departments, teams, organization profile, audit log. */
  canManageStructure: (role: Role) => role === ADMIN,
  canViewAuditLog: (role: Role) => role === ADMIN,

  canCreateIssue: (role: Role) => role === ADMIN || role === PM || role === LEAD || role === MEMBER,

  /** Assign / reassign. Members get "request reassignment" instead. */
  canAssign: (role: Role) => role === ADMIN || role === PM || role === LEAD,
  canRequestReassignment: (role: Role) => role === MEMBER,

  canReopen: (role: Role) => role === ADMIN || role === PM || role === LEAD,
  canComment: (role: Role) => role === ADMIN || role === PM || role === LEAD || role === MEMBER,

  /**
   * Update a task. `isProjectMember` is true for the project's members and manager
   * (and always true for ORG_ADMIN, who may act on every project in the organization).
   */
  canUpdateIssue(role: Role, userId: string, issue: IssueRef, isProjectMember: boolean): boolean {
    if (role === ADMIN) return true;
    if (!isProjectMember) return false;
    if (role === PM || role === LEAD) return true;
    if (role === MEMBER) return issue.assigneeId === userId || issue.reporterId === userId; // "own" tasks
    return false; // VIEWER / SUPER_ADMIN
  },

  /** Delete: Admin yes, Manager yes, Lead limited (own reported tasks), Member no. */
  canDeleteIssue(role: Role, userId: string, issue: IssueRef, isProjectMember: boolean): boolean {
    if (role === ADMIN) return true;
    if (!isProjectMember) return false;
    if (role === PM) return true;
    if (role === LEAD) return issue.reporterId === userId;
    return false;
  },

  reportScope(role: Role): ReportScope {
    switch (role) {
      case ADMIN:
        return 'ORG';
      case PM:
        return 'MANAGED';
      case LEAD:
        return 'TEAM';
      case MEMBER:
        return 'OWN';
      default:
        return 'NONE';
    }
  },

  /** Roles that may be project managers (project.managerId). */
  canManageProjects: (role: Role) => role === ADMIN || role === PM,
} as const;
