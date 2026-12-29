import { Bug, CheckSquare, CornerDownRight, FlaskConical, BookOpen, Sparkles, Zap, type LucideIcon } from 'lucide-react';
import type { Health, IssueType, Priority, ProjectCategory, ProjectStatus, Role, StatusCategory, Visibility } from './types';

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  ORG_ADMIN: 'Organization Admin',
  PROJECT_MANAGER: 'Project Manager',
  TEAM_LEAD: 'Team Lead',
  MEMBER: 'Developer / Tester',
  VIEWER: 'Viewer',
};
export const ORG_ROLES: Role[] = ['ORG_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'MEMBER', 'VIEWER'];

export const PRIORITY_LABEL: Record<Priority, string> = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
export const PRIORITIES: Priority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const PRIORITY_CLASS: Record<Priority, string> = {
  CRITICAL: 'bg-danger-soft text-danger',
  HIGH: 'bg-warn-soft text-warn',
  MEDIUM: 'bg-primary-soft text-primary',
  LOW: 'bg-surface-2 text-muted',
};

export const TYPE_META: Record<IssueType, { label: string; icon: LucideIcon; hint: string }> = {
  EPIC: { label: 'Epic', icon: Zap, hint: 'Large business requirement' },
  STORY: { label: 'Story', icon: BookOpen, hint: 'User-facing functionality' },
  TASK: { label: 'Task', icon: CheckSquare, hint: 'General development activity' },
  SUBTASK: { label: 'Subtask', icon: CornerDownRight, hint: 'Smaller activity under a task' },
  BUG: { label: 'Bug', icon: Bug, hint: 'Defect or issue' },
  ENHANCEMENT: { label: 'Enhancement', icon: Sparkles, hint: 'Improvement request' },
  TEST_TASK: { label: 'Test Task', icon: FlaskConical, hint: 'Testing activity' },
};
export const ISSUE_TYPES = Object.keys(TYPE_META) as IssueType[];

export const CATEGORY_LABEL: Record<StatusCategory, string> = { TODO: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done' };
export const CATEGORY_CLASS: Record<StatusCategory, string> = {
  TODO: 'bg-surface-2 text-muted',
  IN_PROGRESS: 'bg-primary-soft text-primary',
  DONE: 'bg-ok-soft text-ok',
};

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = { PLANNING: 'Planning', ACTIVE: 'Active', ON_HOLD: 'On hold', COMPLETED: 'Completed' };
export const PROJECT_STATUSES = Object.keys(PROJECT_STATUS_LABEL) as ProjectStatus[];
export const PROJECT_CATEGORY_LABEL: Record<ProjectCategory, string> = {
  SOFTWARE_DEVELOPMENT: 'Software development',
  QA_AUTOMATION: 'QA / Test automation',
  WEBSITE: 'Website',
  MOBILE: 'Mobile app',
  HR_OPERATIONS: 'HR / Operations',
  OTHER: 'Other',
};
export const PROJECT_CATEGORIES = Object.keys(PROJECT_CATEGORY_LABEL) as ProjectCategory[];
export const VISIBILITY_LABEL: Record<Visibility, string> = { PRIVATE: 'Private (members only)', ORGANIZATION: 'Visible to the whole organization' };

export const HEALTH_META: Record<Health, { label: string; className: string }> = {
  ON_TRACK: { label: 'On track', className: 'bg-ok-soft text-ok' },
  AT_RISK: { label: 'At risk', className: 'bg-warn-soft text-warn' },
  OFF_TRACK: { label: 'Off track', className: 'bg-danger-soft text-danger' },
  COMPLETED: { label: 'Completed', className: 'bg-primary-soft text-primary' },
};

/** UI gating only. The API enforces every rule again (backend/src/common/policy.ts is the authority). */
export const can = {
  createProject: (r: Role) => r === 'ORG_ADMIN' || r === 'PROJECT_MANAGER',
  invite: (r: Role) => r === 'ORG_ADMIN' || r === 'PROJECT_MANAGER',
  manageUsers: (r: Role) => r === 'ORG_ADMIN',
  manageStructure: (r: Role) => r === 'ORG_ADMIN',
  viewAudit: (r: Role) => r === 'ORG_ADMIN',
  createIssue: (r: Role) => r === 'ORG_ADMIN' || r === 'PROJECT_MANAGER' || r === 'TEAM_LEAD' || r === 'MEMBER',
  assign: (r: Role) => r === 'ORG_ADMIN' || r === 'PROJECT_MANAGER' || r === 'TEAM_LEAD',
  viewReports: (r: Role) => r !== 'VIEWER' && r !== 'SUPER_ADMIN',
};

/** Roles an inviter may choose (PRD "Manage users: Limited" for project managers). */
export const invitableRoles = (r: Role): Role[] =>
  r === 'ORG_ADMIN' ? ORG_ROLES : r === 'PROJECT_MANAGER' ? ['TEAM_LEAD', 'MEMBER', 'VIEWER'] : [];

export const HISTORY_FIELD_LABEL: Record<string, string> = {
  created: 'created the task',
  summary: 'changed the summary',
  description: 'changed the description',
  status: 'changed the status',
  assignee: 'changed the assignee',
  priority: 'changed the priority',
  type: 'changed the type',
  parent: 'changed the parent',
  startDate: 'changed the start date',
  dueDate: 'changed the due date',
  estimate: 'changed the estimate',
  labels: 'changed the labels',
  reassignment_requested: 'requested reassignment',
};
