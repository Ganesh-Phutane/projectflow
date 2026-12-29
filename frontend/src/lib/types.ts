// Shapes returned by the ProjectFlow API (see backend/src/**). Dates are ISO strings;
// date-only fields (startDate, dueDate, ...) are "YYYY-MM-DD" on tasks and ISO on projects.

export type Role = 'SUPER_ADMIN' | 'ORG_ADMIN' | 'PROJECT_MANAGER' | 'TEAM_LEAD' | 'MEMBER' | 'VIEWER';
export type Priority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type IssueType = 'EPIC' | 'STORY' | 'TASK' | 'SUBTASK' | 'BUG' | 'ENHANCEMENT' | 'TEST_TASK';
export type StatusCategory = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type ProjectCategory = 'SOFTWARE_DEVELOPMENT' | 'QA_AUTOMATION' | 'WEBSITE' | 'MOBILE' | 'HR_OPERATIONS' | 'OTHER';
export type Visibility = 'PRIVATE' | 'ORGANIZATION';
export type Health = 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK' | 'COMPLETED';

export interface Profile {
  id: string;
  email: string;
  name: string;
  role: Role;
  designation: string | null;
  organizationId: string | null;
  organization: { id: string; name: string; slug: string } | null;
  department: { id: string; name: string } | null;
}

export interface Session {
  accessToken: string;
  expiresIn: number;
  user: Profile;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UserBrief {
  id: string;
  name: string;
  email?: string;
  role?: Role;
  designation?: string | null;
}

export interface OrgUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  designation: string | null;
  isActive: boolean;
  status: 'ACTIVE' | 'INVITED' | 'INACTIVE';
  lastLoginAt: string | null;
  createdAt: string;
  department: { id: string; name: string } | null;
  teams: { id: string; name: string }[];
}

export interface UserProfileData extends OrgUser {
  stats: { assignedOpen: number; inProgress: number; overdue: number; completed: number };
  projects: { id: string; key: string; name: string }[];
  recentTasks: { id: string; key: string; summary: string; priority: Priority; dueDate: string | null; status: { name: string; category: StatusCategory }; project: { key: string; name: string } }[];
}

export interface Department {
  id: string;
  name: string;
  description: string | null;
  userCount: number;
  teamCount: number;
}

export interface Team {
  id: string;
  name: string;
  description: string | null;
  department: { id: string; name: string } | null;
  lead: { id: string; name: string } | null;
  leadId: string | null;
  members: { id: string; name: string; role: Role; designation: string | null; isActive: boolean }[];
  memberCount: number;
}

export interface Progress {
  total: number;
  done: number;
  overdue: number;
  open: number;
  percent: number;
  health: Health;
}

export interface ProjectSummary {
  id: string;
  key: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  category: ProjectCategory;
  priority: Priority;
  visibility: Visibility;
  startDate: string;
  endDate: string | null;
  archivedAt: string | null;
  manager: UserBrief;
  memberCount: number;
  progress: Progress;
}

export interface WorkflowStatus {
  id: string;
  name: string;
  description?: string | null;
  category: StatusCategory;
  position: number;
}

export interface ProjectDetail extends Omit<ProjectSummary, 'memberCount'> {
  members: UserBrief[];
  statuses: WorkflowStatus[];
  permissions: { canEdit: boolean; canManageMembers: boolean; canArchive: boolean; canCreateIssue: boolean };
}

export interface Issue {
  id: string;
  key: string;
  number: number;
  type: IssueType;
  summary: string;
  description: string | null;
  priority: Priority;
  startDate: string | null;
  dueDate: string | null;
  estimateHours: number | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  project: { id: string; key: string; name: string };
  status: { id: string; name: string; category: StatusCategory };
  assignee: { id: string; name: string } | null;
  reporter: { id: string; name: string };
  parent: { id: string; key: string; summary: string; type: IssueType } | null;
  labels: string[];
  commentCount: number;
  subtaskCount: number;
  isOverdue: boolean;
}

export interface IssueDetail extends Issue {
  comments: { id: string; body: string; createdAt: string; author: { id: string; name: string } }[];
  history: { id: string; field: string; oldValue: string | null; newValue: string | null; createdAt: string; actor: { id: string; name: string } }[];
  watchers: { id: string; name: string }[];
  isWatching: boolean;
  subtasks: Issue[];
  statuses: WorkflowStatus[];
  project: { id: string; key: string; name: string; archived: boolean };
  permissions: {
    canEdit: boolean;
    canAssign: boolean;
    canDelete: boolean;
    canReopen: boolean;
    canComment: boolean;
    canRequestReassignment: boolean;
  };
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  issueId: string | null;
  projectId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage extends Page<NotificationItem> {
  unreadCount: number;
}

export interface Dashboard {
  scope: 'OWN' | 'VISIBLE';
  kpis: {
    activeProjects: number;
    totalTasks: number;
    assignedToMe: number;
    completed: number;
    overdue: number;
    inProgress: number;
    openBugs: number;
    criticalBugs: number;
  };
  projectProgress: { id: string; key: string; name: string; total: number; done: number; overdue: number; percent: number; health: Health }[];
  statusBreakdown: { name: string; category: StatusCategory; position: number; count: number }[];
  workload: { userId: string; name: string; designation: string | null; assigned: number; inProgress: number; overdue: number }[];
  upcomingDeadlines: { id: string; key: string; summary: string; priority: Priority; dueDate: string | null; assignee: { id: string; name: string } | null }[];
  recentActivity: { id: string; at: string; actor: { id: string; name: string }; issueId: string; issueKey: string; summary: string; field: string; from: string | null; to: string | null }[];
}

export interface ProjectReport {
  project: { id: string; key: string; name: string; status: ProjectStatus; startDate: string | null; endDate: string | null };
  scope: 'ORG' | 'MANAGED' | 'TEAM' | 'OWN' | 'NONE';
  generatedAt: string;
  summary: { total: number; done: number; overdue: number; open: number; unassigned: number; percent: number; health: Health };
  byStatus: { name: string; category: StatusCategory; count: number }[];
  byPriority: { priority: Priority; count: number }[];
  byType: { type: IssueType; count: number }[];
  completion: { last7Days: number; last30Days: number; avgCycleDays: number | null };
  overdue: { id: string; key: string; summary: string; priority: Priority; status: string; assignee: { id: string; name: string } | null; dueDate: string | null; daysOverdue: number }[];
  workload: { userId: string; name: string; assigned: number; inProgress: number; overdue: number; completed: number }[];
}

export interface ActivityItem {
  id: string;
  at: string;
  actor: { id: string; name: string } | null;
  kind: 'issue' | 'project';
  text: string;
  issueId?: string;
  issueKey?: string;
  field?: string;
  from?: string | null;
  to?: string | null;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: unknown;
  ip: string | null;
  createdAt: string;
  actor: { id: string; name: string; email: string } | null;
}

export interface OrganizationRow {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
  userCount: number;
  projectCount: number;
}
