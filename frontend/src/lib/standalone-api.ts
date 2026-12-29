import type {
  Dashboard,
  Health,
  Issue,
  IssueDetail,
  NotificationPage,
  OrganizationRow,
  Priority,
  Profile,
  ProjectDetail,
  ProjectReport,
  ProjectSummary,
  Role,
  Session,
  StatusCategory,
  WorkflowStatus,
} from './types';

const SESSION_KEY = 'pf_standalone_session';
const DB_KEY = 'pf_standalone_db_v2';
const USERS_KEY = 'pf_standalone_users_v2';

interface DemoAccount {
  password: string;
  user: Profile;
}

const ORGS = {
  bharat: { id: 'org-bharat', name: 'Bharat Tech Solutions Pvt Ltd', slug: 'bharat-tech' },
  sahyadri: { id: 'org-sahyadri', name: 'Sahyadri Retail Pvt Ltd', slug: 'sahyadri-retail' },
  kaveri: { id: 'org-kaveri', name: 'Kaveri Healthcare Services', slug: 'kaveri-health' },
  gangotri: { id: 'org-gangotri', name: 'Gangotri Finserv Ltd', slug: 'gangotri-finserv' },
};

const DEMO_ACCOUNTS: Record<string, DemoAccount> = {
  'rajesh.kumar@bharattech.example': {
    password: 'Bharat@2026',
    user: { id: 'u-rajesh', organizationId: ORGS.bharat.id, email: 'rajesh.kumar@bharattech.example', name: 'Rajesh Kumar', role: 'ORG_ADMIN', designation: 'Director of Engineering', department: { id: 'dep-eng', name: 'Engineering' }, organization: ORGS.bharat },
  },
  'priya.sharma@bharattech.example': {
    password: 'Bharat@2026',
    user: { id: 'u-priya', organizationId: ORGS.bharat.id, email: 'priya.sharma@bharattech.example', name: 'Priya Sharma', role: 'PROJECT_MANAGER', designation: 'Senior Project Manager', department: { id: 'dep-eng', name: 'Engineering' }, organization: ORGS.bharat },
  },
  'anita.desai@bharattech.example': {
    password: 'Bharat@2026',
    user: { id: 'u-anita', organizationId: ORGS.bharat.id, email: 'anita.desai@bharattech.example', name: 'Anita Desai', role: 'TEAM_LEAD', designation: 'Engineering Lead', department: { id: 'dep-eng', name: 'Engineering' }, organization: ORGS.bharat },
  },
  'sneha.iyer@bharattech.example': {
    password: 'Bharat@2026',
    user: { id: 'u-sneha', organizationId: ORGS.bharat.id, email: 'sneha.iyer@bharattech.example', name: 'Sneha Iyer', role: 'MEMBER', designation: 'Senior Software Engineer', department: { id: 'dep-eng', name: 'Engineering' }, organization: ORGS.bharat },
  },
  'suresh.patel@bharattech.example': {
    password: 'Bharat@2026',
    user: { id: 'u-suresh', organizationId: ORGS.bharat.id, email: 'suresh.patel@bharattech.example', name: 'Suresh Patel', role: 'VIEWER', designation: 'VP Operations', department: { id: 'dep-ops', name: 'Operations' }, organization: ORGS.bharat },
  },
  'sandeep.kulkarni@sahyadriretail.example': {
    password: 'Bharat@2026',
    user: { id: 'u-sandeep', organizationId: ORGS.sahyadri.id, email: 'sandeep.kulkarni@sahyadriretail.example', name: 'Sandeep Kulkarni', role: 'ORG_ADMIN', designation: 'Head of Retail Tech', department: { id: 'dep-ret', name: 'Digital Commerce' }, organization: ORGS.sahyadri },
  },
  'ramesh.hegde@kaverihealth.example': {
    password: 'Bharat@2026',
    user: { id: 'u-ramesh', organizationId: ORGS.kaveri.id, email: 'ramesh.hegde@kaverihealth.example', name: 'Ramesh Hegde', role: 'ORG_ADMIN', designation: 'CTO Healthcare Systems', department: { id: 'dep-hc', name: 'Clinical Systems' }, organization: ORGS.kaveri },
  },
  'amit.chopra@gangotrifinserv.example': {
    password: 'Bharat@2026',
    user: { id: 'u-amit', organizationId: ORGS.gangotri.id, email: 'amit.chopra@gangotrifinserv.example', name: 'Amit Chopra', role: 'ORG_ADMIN', designation: 'VP FinTech Platform', department: { id: 'dep-fin', name: 'FinTech' }, organization: ORGS.gangotri },
  },
  'admin@projectflow.local': {
    password: 'z2BRCw-DxFtG8sf8QHCnguJfa1',
    user: { id: 'u-superadmin', organizationId: null, email: 'admin@projectflow.local', name: 'Platform Super Admin', role: 'SUPER_ADMIN', designation: 'Platform Administrator', department: null, organization: null },
  },
};

const WORKFLOW_STATUSES: WorkflowStatus[] = [
  { id: 'st-open', name: 'Open', category: 'TODO', position: 0 },
  { id: 'st-todo', name: 'To Do', category: 'TODO', position: 1 },
  { id: 'st-prog', name: 'In Progress', category: 'IN_PROGRESS', position: 2 },
  { id: 'st-rev', name: 'In Review', category: 'IN_PROGRESS', position: 3 },
  { id: 'st-test', name: 'Testing', category: 'IN_PROGRESS', position: 4 },
  { id: 'st-done', name: 'Done', category: 'DONE', position: 5 },
];

const daysFromNow = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

interface StandaloneDb {
  projects: ProjectSummary[];
  issues: Issue[];
  notifications: NotificationPage['items'];
}

function initialDb(): StandaloneDb {
  const projects: ProjectSummary[] = [
    {
      id: 'prj-jkra',
      key: 'JKRA',
      name: 'JLR K53 R2026x Automation',
      description: 'Automated regression and smoke coverage for the JLR K53 R2026x release.',
      status: 'ACTIVE',
      category: 'QA_AUTOMATION',
      priority: 'HIGH',
      visibility: 'ORGANIZATION',
      startDate: daysFromNow(-45),
      endDate: daysFromNow(35),
      archivedAt: null,
      manager: { id: 'u-priya', name: 'Priya Sharma' },
      memberCount: 5,
      progress: { total: 3, done: 1, overdue: 1, open: 2, percent: 33, health: 'AT_RISK' },
    },
    {
      id: 'prj-hrms',
      key: 'HRMS',
      name: 'HR Management Application',
      description: 'Recruitment, onboarding, attendance, leave and statutory compliance.',
      status: 'ACTIVE',
      category: 'HR_OPERATIONS',
      priority: 'HIGH',
      visibility: 'ORGANIZATION',
      startDate: daysFromNow(-30),
      endDate: daysFromNow(25),
      archivedAt: null,
      manager: { id: 'u-priya', name: 'Priya Sharma' },
      memberCount: 4,
      progress: { total: 2, done: 0, overdue: 0, open: 2, percent: 0, health: 'ON_TRACK' },
    },
    {
      id: 'prj-bsw',
      key: 'BSW',
      name: 'Bug Spotter Website',
      description: 'Public marketing website & defect triage portal.',
      status: 'ACTIVE',
      category: 'WEBSITE',
      priority: 'MEDIUM',
      visibility: 'ORGANIZATION',
      startDate: daysFromNow(-20),
      endDate: daysFromNow(45),
      archivedAt: null,
      manager: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      memberCount: 4,
      progress: { total: 2, done: 1, overdue: 0, open: 1, percent: 50, health: 'ON_TRACK' },
    },
  ];

  const issues: Issue[] = [
    {
      id: 'iss-1',
      key: 'JKRA-1',
      number: 1,
      type: 'STORY',
      summary: 'Nightly regression run with Microsoft Teams summary',
      description: 'Runs at 02:00 IST on QA and posts pass/fail counts.',
      priority: 'HIGH',
      startDate: daysFromNow(-15),
      dueDate: daysFromNow(5),
      estimateHours: 8,
      completedAt: null,
      createdAt: daysFromNow(-15),
      updatedAt: daysFromNow(-1),
      project: { id: 'prj-jkra', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: { id: 'st-prog', name: 'In Progress', category: 'IN_PROGRESS' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' },
      reporter: { id: 'u-anita', name: 'Anita Desai' },
      parent: null,
      labels: ['automation', 'ci'],
      commentCount: 2,
      subtaskCount: 0,
      isOverdue: false,
    },
    {
      id: 'iss-2',
      key: 'JKRA-2',
      number: 2,
      type: 'BUG',
      summary: 'Intermittent timeout on vehicle search step (step 4)',
      description: '3 out of 10 runs hit a 30s timeout on QA Chrome.',
      priority: 'CRITICAL',
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(-2),
      estimateHours: 6,
      completedAt: null,
      createdAt: daysFromNow(-10),
      updatedAt: daysFromNow(-1),
      project: { id: 'prj-jkra', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: { id: 'st-test', name: 'Testing', category: 'IN_PROGRESS' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' },
      reporter: { id: 'u-priya', name: 'Priya Sharma' },
      parent: null,
      labels: ['flaky', 'bug'],
      commentCount: 1,
      subtaskCount: 0,
      isOverdue: true,
    },
    {
      id: 'iss-3',
      key: 'JKRA-3',
      number: 3,
      type: 'TASK',
      summary: 'Build page objects for login and MFA flow',
      description: 'Covers login, OTP verification and password reset.',
      priority: 'MEDIUM',
      startDate: daysFromNow(-20),
      dueDate: daysFromNow(-5),
      estimateHours: 8,
      completedAt: daysFromNow(-6),
      createdAt: daysFromNow(-20),
      updatedAt: daysFromNow(-6),
      project: { id: 'prj-jkra', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: { id: 'st-done', name: 'Done', category: 'DONE' },
      assignee: { id: 'u-anita', name: 'Anita Desai' },
      reporter: { id: 'u-priya', name: 'Priya Sharma' },
      parent: null,
      labels: ['ui'],
      commentCount: 0,
      subtaskCount: 0,
      isOverdue: false,
    },
    {
      id: 'iss-4',
      key: 'HRMS-1',
      number: 1,
      type: 'STORY',
      summary: 'Build employee self-service leave calendar',
      description: 'Monthly view with manager approval badges.',
      priority: 'MEDIUM',
      startDate: daysFromNow(-7),
      dueDate: daysFromNow(8),
      estimateHours: 10,
      completedAt: null,
      createdAt: daysFromNow(-7),
      updatedAt: daysFromNow(-2),
      project: { id: 'prj-hrms', key: 'HRMS', name: 'HR Management Application' },
      status: { id: 'st-todo', name: 'To Do', category: 'TODO' },
      assignee: { id: 'u-anita', name: 'Anita Desai' },
      reporter: { id: 'u-priya', name: 'Priya Sharma' },
      parent: null,
      labels: ['frontend'],
      commentCount: 0,
      subtaskCount: 0,
      isOverdue: false,
    },
    {
      id: 'iss-5',
      key: 'HRMS-2',
      number: 2,
      type: 'TASK',
      summary: 'PF and ESI statutory export validation',
      description: 'Verify CSV export column formulas and rounding.',
      priority: 'HIGH',
      startDate: daysFromNow(-5),
      dueDate: daysFromNow(4),
      estimateHours: 5,
      completedAt: null,
      createdAt: daysFromNow(-5),
      updatedAt: daysFromNow(-1),
      project: { id: 'prj-hrms', key: 'HRMS', name: 'HR Management Application' },
      status: { id: 'st-rev', name: 'In Review', category: 'IN_PROGRESS' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' },
      reporter: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      parent: null,
      labels: ['compliance'],
      commentCount: 1,
      subtaskCount: 0,
      isOverdue: false,
    },
    {
      id: 'iss-6',
      key: 'BSW-1',
      number: 1,
      type: 'ENHANCEMENT',
      summary: 'Publish 3D Career Studio onboarding banner',
      description: 'Interactive perspective stage for new workspace members.',
      priority: 'MEDIUM',
      startDate: daysFromNow(-4),
      dueDate: daysFromNow(9),
      estimateHours: 6,
      completedAt: daysFromNow(-1),
      createdAt: daysFromNow(-4),
      updatedAt: daysFromNow(-1),
      project: { id: 'prj-bsw', key: 'BSW', name: 'Bug Spotter Website' },
      status: { id: 'st-done', name: 'Done', category: 'DONE' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' },
      reporter: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      parent: null,
      labels: ['3d-ui'],
      commentCount: 0,
      subtaskCount: 0,
      isOverdue: false,
    },
    {
      id: 'iss-7',
      key: 'BSW-2',
      number: 2,
      type: 'TASK',
      summary: 'SEO metadata & OpenGraph preview cards',
      description: 'Add structured meta tags for product pages.',
      priority: 'LOW',
      startDate: daysFromNow(-2),
      dueDate: daysFromNow(12),
      estimateHours: 3,
      completedAt: null,
      createdAt: daysFromNow(-2),
      updatedAt: daysFromNow(-1),
      project: { id: 'prj-bsw', key: 'BSW', name: 'Bug Spotter Website' },
      status: { id: 'st-open', name: 'Open', category: 'TODO' },
      assignee: { id: 'u-priya', name: 'Priya Sharma' },
      reporter: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      parent: null,
      labels: ['seo'],
      commentCount: 0,
      subtaskCount: 0,
      isOverdue: false,
    },
  ];

  const notifications: NotificationPage['items'] = [
    {
      id: 'notif-1',
      type: 'TASK_ASSIGNED',
      title: 'Assigned to JKRA-1',
      body: 'Anita Desai assigned you to Nightly regression run with Microsoft Teams summary.',
      issueId: 'iss-1',
      projectId: 'prj-jkra',
      readAt: null,
      createdAt: daysFromNow(-1),
    },
    {
      id: 'notif-2',
      type: 'TASK_OVERDUE',
      title: 'JKRA-2 is overdue',
      body: 'Intermittent timeout on vehicle search step (step 4) passed its due date.',
      issueId: 'iss-2',
      projectId: 'prj-jkra',
      readAt: null,
      createdAt: daysFromNow(-1),
    },
  ];

  return { projects, issues, notifications };
}

function getDb(): StandaloneDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw) as StandaloneDb;
  } catch {
    // ignore
  }
  const db = initialDb();
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
  return db;
}

function saveDb(db: StandaloneDb) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

function getCustomUsers(): Record<string, DemoAccount> {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, DemoAccount>) : {};
  } catch {
    return {};
  }
}

export function getStandaloneSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function clearStandaloneSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function standaloneLogin(email: string, password: string): Session {
  const key = email.trim().toLowerCase();
  const customUsers = getCustomUsers();
  const match = DEMO_ACCOUNTS[key] ?? customUsers[key];
  if (!match || match.password !== password) {
    throw new Error('Invalid e-mail or password. Try sneha.iyer@bharattech.example / Bharat@2026 or sign up.');
  }
  const session: Session = {
    accessToken: `standalone-${match.user.id}`,
    expiresIn: 3600,
    user: match.user,
  };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
  return session;
}

export function standaloneRegister(name: string, email: string, password: string): Session {
  const key = email.trim().toLowerCase();
  const customUsers = getCustomUsers();
  if (DEMO_ACCOUNTS[key] || customUsers[key]) {
    throw new Error('An account with this e-mail already exists. Please sign in.');
  }
  const user: Profile = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    organizationId: ORGS.bharat.id,
    email: key,
    name: name.trim(),
    role: 'PROJECT_MANAGER',
    designation: 'Project & Career Studio Member',
    department: { id: 'dep-eng', name: 'Engineering' },
    organization: ORGS.bharat,
  };
  customUsers[key] = { password, user };
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(customUsers));
  } catch {
    // ignore
  }
  const session: Session = {
    accessToken: `standalone-${user.id}`,
    expiresIn: 3600,
    user,
  };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
  return session;
}

export function standaloneApi<T>(path: string, method = 'GET', body?: unknown): T {
  const db = getDb();
  const session = getStandaloneSession();
  const me = session?.user;
  const clean = path.split('?')[0];
  const orgUsers = Object.values(DEMO_ACCOUNTS)
    .filter((a) => a.user.role !== 'SUPER_ADMIN')
    .map((a) => ({
      id: a.user.id,
      email: a.user.email,
      name: a.user.name,
      role: a.user.role,
      designation: a.user.designation,
      isActive: true,
      status: 'ACTIVE' as const,
      lastLoginAt: daysFromNow(0),
      createdAt: daysFromNow(-60),
      department: a.user.department,
      teams: [{ id: 'team-platform', name: 'Platform Engineering' }],
    }));

  if (clean === '/dashboard') {
    const activeProjects = db.projects.filter((p) => p.status === 'ACTIVE').length;
    const totalTasks = db.issues.length;
    const completed = db.issues.filter((i) => i.status.category === 'DONE').length;
    const inProgress = db.issues.filter((i) => i.status.category === 'IN_PROGRESS').length;
    const overdue = db.issues.filter((i) => i.isOverdue && i.status.category !== 'DONE').length;
    const assignedToMe = db.issues.filter((i) => i.assignee?.id === me?.id && i.status.category !== 'DONE').length;
    const openBugs = db.issues.filter((i) => i.type === 'BUG' && i.status.category !== 'DONE').length;
    const criticalBugs = db.issues.filter((i) => i.type === 'BUG' && i.priority === 'CRITICAL' && i.status.category !== 'DONE').length;

    const dash: Dashboard = {
      scope: 'VISIBLE',
      kpis: { activeProjects, totalTasks, assignedToMe, completed, overdue, inProgress, openBugs, criticalBugs },
      projectProgress: db.projects.map((p) => {
        const pIssues = db.issues.filter((i) => i.project.id === p.id);
        const done = pIssues.filter((i) => i.status.category === 'DONE').length;
        const pOverdue = pIssues.filter((i) => i.isOverdue && i.status.category !== 'DONE').length;
        const percent = pIssues.length ? Math.round((done / pIssues.length) * 100) : 0;
        const health: Health = pOverdue > 0 ? 'AT_RISK' : 'ON_TRACK';
        return { id: p.id, key: p.key, name: p.name, total: pIssues.length, done, overdue: pOverdue, percent, health };
      }),
      statusBreakdown: WORKFLOW_STATUSES.map((s) => ({
        name: s.name,
        category: s.category,
        position: s.position,
        count: db.issues.filter((i) => i.status.id === s.id).length,
      })),
      workload: orgUsers.slice(0, 5).map((u) => ({
        userId: u.id,
        name: u.name,
        designation: u.designation,
        assigned: db.issues.filter((i) => i.assignee?.id === u.id).length,
        inProgress: db.issues.filter((i) => i.assignee?.id === u.id && i.status.category === 'IN_PROGRESS').length,
        overdue: db.issues.filter((i) => i.assignee?.id === u.id && i.isOverdue).length,
      })),
      upcomingDeadlines: db.issues
        .filter((i) => i.status.category !== 'DONE')
        .slice(0, 5)
        .map((i) => ({ id: i.id, key: i.key, summary: i.summary, priority: i.priority, dueDate: i.dueDate, assignee: i.assignee })),
      recentActivity: db.issues.slice(0, 5).map((i, idx) => ({
        id: `act-${idx}`,
        at: i.updatedAt,
        actor: i.assignee ?? { id: 'u-sneha', name: 'Sneha Iyer' },
        issueId: i.id,
        issueKey: i.key,
        summary: i.summary,
        field: 'status',
        from: 'To Do',
        to: i.status.name,
      })),
    };
    return dash as T;
  }

  if (clean === '/projects' && method === 'GET') {
    return { items: db.projects, total: db.projects.length, page: 1, pageSize: 50 } as T;
  }

  if (clean === '/projects' && method === 'POST') {
    const p = (body ?? {}) as Record<string, unknown>;
    const key = String(p.key || String(p.name || 'PRJ').slice(0, 4)).toUpperCase();
    const created: ProjectSummary = {
      id: `prj-${Date.now()}`,
      key,
      name: String(p.name || 'New Project'),
      description: String(p.description || ''),
      status: 'ACTIVE',
      category: (p.category as ProjectSummary['category']) ?? 'SOFTWARE_DEVELOPMENT',
      priority: (p.priority as Priority) ?? 'MEDIUM',
      visibility: (p.visibility as ProjectSummary['visibility']) ?? 'ORGANIZATION',
      startDate: new Date().toISOString(),
      endDate: (p.endDate as string) ?? daysFromNow(30),
      archivedAt: null,
      manager: me ? { id: me.id, name: me.name } : { id: 'u-priya', name: 'Priya Sharma' },
      memberCount: 4,
      progress: { total: 0, done: 0, overdue: 0, open: 0, percent: 0, health: 'ON_TRACK' },
    };
    db.projects.unshift(created);
    saveDb(db);
    return created as T;
  }

  if ((clean.startsWith('/projects/') && clean.endsWith('/report')) || clean.startsWith('/reports/project/')) {
    const key = clean.startsWith('/reports/project/') ? clean.split('/')[3] : clean.split('/')[2];
    const proj = db.projects.find((p) => p.key === key || p.id === key) ?? db.projects[0];
    const pIssues = db.issues.filter((i) => i.project.id === proj.id);
    const done = pIssues.filter((i) => i.status.category === 'DONE').length;
    const overdue = pIssues.filter((i) => i.isOverdue && i.status.category !== 'DONE').length;
    const report: ProjectReport = {
      project: { id: proj.id, key: proj.key, name: proj.name, status: proj.status, startDate: proj.startDate, endDate: proj.endDate },
      scope: 'ORG',
      generatedAt: new Date().toISOString(),
      summary: { total: pIssues.length, done, overdue, open: pIssues.length - done, unassigned: 0, percent: pIssues.length ? Math.round((done / pIssues.length) * 100) : 0, health: proj.progress.health },
      byStatus: WORKFLOW_STATUSES.map((s) => ({ name: s.name, category: s.category, count: pIssues.filter((i) => i.status.id === s.id).length })),
      byPriority: (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as Priority[]).map((pr) => ({ priority: pr, count: pIssues.filter((i) => i.priority === pr).length })),
      byType: (['EPIC', 'STORY', 'TASK', 'SUBTASK', 'BUG', 'ENHANCEMENT', 'TEST_TASK'] as Issue['type'][]).map((tp) => ({ type: tp, count: pIssues.filter((i) => i.type === tp).length })),
      completion: { last7Days: done, last30Days: done, avgCycleDays: 4 },
      overdue: pIssues.filter((i) => i.isOverdue).map((i) => ({ id: i.id, key: i.key, summary: i.summary, priority: i.priority, status: i.status.name, assignee: i.assignee, dueDate: i.dueDate, daysOverdue: 2 })),
      workload: orgUsers.slice(0, 4).map((u) => ({ userId: u.id, name: u.name, assigned: pIssues.filter((i) => i.assignee?.id === u.id).length, inProgress: 1, overdue: 0, completed: 1 })),
    };
    return report as T;
  }

  if (clean.startsWith('/projects/') && method === 'GET') {
    const key = clean.split('/')[2];
    const proj = db.projects.find((p) => p.key === key || p.id === key) ?? db.projects[0];
    const detail: ProjectDetail = {
      ...proj,
      members: orgUsers.map((u) => ({ id: u.id, name: u.name })),
      statuses: WORKFLOW_STATUSES,
      permissions: { canEdit: true, canManageMembers: true, canArchive: true, canCreateIssue: true },
    };
    return detail as T;
  }

  if (clean === '/issues' && method === 'GET') {
    return { items: db.issues, total: db.issues.length, page: 1, pageSize: 50 } as T;
  }

  if (clean === '/issues' && method === 'POST') {
    const payload = (body ?? {}) as Record<string, unknown>;
    const proj = db.projects.find((p) => p.id === payload.projectId || p.key === payload.projectId) ?? db.projects[0];
    const nextNum = db.issues.filter((i) => i.project.id === proj.id).length + 1;
    const created: Issue = {
      id: `iss-${Date.now()}`,
      key: `${proj.key}-${nextNum}`,
      number: nextNum,
      type: (payload.type as Issue['type']) ?? 'TASK',
      summary: String(payload.summary ?? payload.title ?? 'New Task'),
      description: String(payload.description ?? ''),
      priority: (payload.priority as Priority) ?? 'MEDIUM',
      startDate: new Date().toISOString(),
      dueDate: (payload.dueDate as string) ?? daysFromNow(7),
      estimateHours: 4,
      completedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      project: { id: proj.id, key: proj.key, name: proj.name },
      status: { id: 'st-open', name: 'Open', category: 'TODO' },
      assignee: orgUsers.find((u) => u.id === payload.assigneeId) ?? (me ? { id: me.id, name: me.name } : null),
      reporter: me ? { id: me.id, name: me.name } : { id: 'u-rajesh', name: 'Rajesh Kumar' },
      parent: null,
      labels: [],
      commentCount: 0,
      subtaskCount: 0,
      isOverdue: false,
    };
    db.issues.unshift(created);
    saveDb(db);
    return created as T;
  }

  if (clean.startsWith('/issues/') && method === 'GET') {
    const key = clean.split('/')[2];
    const issue = db.issues.find((i) => i.key === key || i.id === key) ?? db.issues[0];
    const detail: IssueDetail = {
      ...issue,
      comments: [],
      history: [],
      watchers: [],
      isWatching: false,
      subtasks: [],
      statuses: WORKFLOW_STATUSES,
      project: { ...issue.project, archived: false },
      permissions: { canEdit: true, canAssign: true, canDelete: true, canReopen: true, canComment: true, canRequestReassignment: true },
    };
    return detail as T;
  }

  if (clean.startsWith('/issues/') && method === 'PATCH') {
    const key = clean.split('/')[2];
    const payload = (body ?? {}) as Record<string, unknown>;
    const idx = db.issues.findIndex((i) => i.key === key || i.id === key);
    if (idx >= 0) {
      if (payload.statusId) {
        const st = WORKFLOW_STATUSES.find((s) => s.id === payload.statusId);
        if (st) db.issues[idx].status = { id: st.id, name: st.name, category: st.category as StatusCategory };
      }
      if (payload.summary) db.issues[idx].summary = String(payload.summary);
      if (payload.priority) db.issues[idx].priority = payload.priority as Priority;
      db.issues[idx].updatedAt = new Date().toISOString();
      saveDb(db);
      return db.issues[idx] as T;
    }
  }

  if (clean === '/teams') {
    return [
      {
        id: 'team-platform',
        name: 'Platform Engineering',
        description: 'Backend services, integrations and infrastructure',
        department: { id: 'dep-eng', name: 'Engineering' },
        lead: { id: 'u-anita', name: 'Anita Desai' },
        leadId: 'u-anita',
        members: orgUsers.slice(0, 4).map((u) => ({ id: u.id, name: u.name, role: u.role, designation: u.designation, isActive: true })),
        memberCount: 4,
      },
    ] as T;
  }

  if (clean === '/departments') {
    return [
      { id: 'dep-eng', name: 'Engineering', description: 'Product engineering, QA & DevOps', userCount: 6, teamCount: 1 },
      { id: 'dep-ops', name: 'Operations', description: 'Business operations & delivery', userCount: 2, teamCount: 0 },
    ] as T;
  }
  if (clean === '/users') return { items: orgUsers, total: orgUsers.length, page: 1, pageSize: 50 } as T;
  if (clean.startsWith('/users/')) {
    const id = clean.split('/')[2];
    const found = orgUsers.find((u) => u.id === id) ?? orgUsers[0];
    const userIssues = db.issues.filter((i) => i.assignee?.id === found.id);
    return {
      ...found,
      stats: {
        assignedOpen: userIssues.filter((i) => i.status.category !== 'DONE').length,
        inProgress: userIssues.filter((i) => i.status.category === 'IN_PROGRESS').length,
        overdue: userIssues.filter((i) => i.isOverdue && i.status.category !== 'DONE').length,
        completed: userIssues.filter((i) => i.status.category === 'DONE').length,
      },
      projects: db.projects.map((p) => ({ id: p.id, key: p.key, name: p.name })),
      recentTasks: userIssues.slice(0, 5).map((i) => ({
        id: i.id,
        key: i.key,
        summary: i.summary,
        priority: i.priority,
        dueDate: i.dueDate,
        status: { name: i.status.name, category: i.status.category },
        project: { key: i.project.key, name: i.project.name },
      })),
    } as T;
  }
  if (clean === '/notifications') {
    if (method === 'PATCH' || method === 'POST') {
      db.notifications = db.notifications.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }));
      saveDb(db);
    }
    return { items: db.notifications, total: db.notifications.length, unreadCount: db.notifications.filter((n) => !n.readAt).length, page: 1, pageSize: 20 } as T;
  }
  if (clean === '/organization') {
    const org = me?.organization ?? ORGS.bharat;
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      createdAt: daysFromNow(-90),
      _count: { users: orgUsers.length, projects: db.projects.length, teams: 1, departments: 2 },
    } as T;
  }
  if (clean === '/audit') return { items: [], total: 0, page: 1, pageSize: 20 } as T;
  if (clean === '/organizations') {
    const rows: OrganizationRow[] = Object.values(ORGS).map((o, idx) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      isActive: true,
      createdAt: daysFromNow(-60 + idx * 10),
      userCount: 11,
      projectCount: 4,
    }));
    return { items: rows, total: rows.length, page: 1, pageSize: 20 } as T;
  }
  if (clean === '/career/workspace') throw new Error('use_local_career');

  return {} as T;
}

export type { Role };
