import type { Profile, Role, Session } from './types';

const SESSION_KEY = 'pf_standalone_session';
const DB_KEY = 'pf_standalone_db';

interface DemoAccount {
  password: string;
  user: Profile;
}

const ORG = { id: 'org-bharat-1', name: 'Bharat Tech Solutions Pvt Ltd', slug: 'bharat-tech' };

const DEMO_ACCOUNTS: Record<string, DemoAccount> = {
  'rajesh.kumar@bharattech.example': {
    password: 'Bharat@2026',
    user: {
      id: 'u-rajesh',
      organizationId: ORG.id,
      email: 'rajesh.kumar@bharattech.example',
      name: 'Rajesh Kumar',
      role: 'ORG_ADMIN',
      designation: 'VP Engineering',
      department: { id: 'dep-eng', name: 'Engineering' },
      organization: ORG,
    },
  },
  'priya.sharma@bharattech.example': {
    password: 'Bharat@2026',
    user: {
      id: 'u-priya',
      organizationId: ORG.id,
      email: 'priya.sharma@bharattech.example',
      name: 'Priya Sharma',
      role: 'PROJECT_MANAGER',
      designation: 'Senior Project Manager',
      department: { id: 'dep-eng', name: 'Engineering' },
      organization: ORG,
    },
  },
  'anita.desai@bharattech.example': {
    password: 'Bharat@2026',
    user: {
      id: 'u-anita',
      organizationId: ORG.id,
      email: 'anita.desai@bharattech.example',
      name: 'Anita Desai',
      role: 'TEAM_LEAD',
      designation: 'Tech Lead',
      department: { id: 'dep-eng', name: 'Engineering' },
      organization: ORG,
    },
  },
  'sneha.iyer@bharattech.example': {
    password: 'Bharat@2026',
    user: {
      id: 'u-sneha',
      organizationId: ORG.id,
      email: 'sneha.iyer@bharattech.example',
      name: 'Sneha Iyer',
      role: 'MEMBER',
      designation: 'Full-Stack Developer',
      department: { id: 'dep-eng', name: 'Engineering' },
      organization: ORG,
    },
  },
  'suresh.patel@bharattech.example': {
    password: 'Bharat@2026',
    user: {
      id: 'u-suresh',
      organizationId: ORG.id,
      email: 'suresh.patel@bharattech.example',
      name: 'Suresh Patel',
      role: 'VIEWER',
      designation: 'Stakeholder',
      department: { id: 'dep-ops', name: 'Operations' },
      organization: ORG,
    },
  },
  'admin@projectflow.local': {
    password: 'z2BRCw-DxFtG8sf8QHCnguJfa1',
    user: {
      id: 'u-superadmin',
      organizationId: null,
      email: 'admin@projectflow.local',
      name: 'Platform Super Admin',
      role: 'SUPER_ADMIN',
      designation: 'Platform Administrator',
      department: null,
      organization: null,
    },
  },
};

const WORKFLOW_STATUSES = [
  { id: 'st-open', name: 'Open', category: 'TODO', position: 0 },
  { id: 'st-todo', name: 'To Do', category: 'TODO', position: 1 },
  { id: 'st-prog', name: 'In Progress', category: 'IN_PROGRESS', position: 2 },
  { id: 'st-rev', name: 'In Review', category: 'IN_PROGRESS', position: 3 },
  { id: 'st-test', name: 'Testing', category: 'IN_PROGRESS', position: 4 },
  { id: 'st-done', name: 'Done', category: 'DONE', position: 5 },
];

function initialDb() {
  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();
  const users = Object.values(DEMO_ACCOUNTS)
    .filter((a) => a.user.role !== 'SUPER_ADMIN')
    .map((a) => ({
      ...a.user,
      isActive: true,
      lastLoginAt: now.toISOString(),
    }));

  const projects = [
    {
      id: 'prj-jkr',
      key: 'JKRA',
      name: 'JLR K53 R2026x Automation',
      description: 'End-to-end CAD/PLM release automation and validation suite.',
      category: 'QA_AUTOMATION',
      status: 'ACTIVE',
      visibility: 'ORGANIZATION',
      health: 'ON_TRACK',
      startDate: daysFromNow(-45),
      endDate: daysFromNow(35),
      manager: { id: 'u-priya', name: 'Priya Sharma' },
      statuses: WORKFLOW_STATUSES,
      _count: { issues: 4, members: 5 },
    },
    {
      id: 'prj-hrms',
      key: 'HRMS',
      name: 'HR Management Application',
      description: 'Onboarding, leave approvals, and payroll integration portal.',
      category: 'HR_OPERATIONS',
      status: 'ACTIVE',
      visibility: 'ORGANIZATION',
      health: 'AT_RISK',
      startDate: daysFromNow(-30),
      endDate: daysFromNow(20),
      manager: { id: 'u-priya', name: 'Priya Sharma' },
      statuses: WORKFLOW_STATUSES,
      _count: { issues: 3, members: 4 },
    },
    {
      id: 'prj-bsw',
      key: 'BSW',
      name: 'Bug Spotter Website',
      description: 'Customer-facing issue triage and release telemetry portal.',
      category: 'WEBSITE',
      status: 'ACTIVE',
      visibility: 'ORGANIZATION',
      health: 'ON_TRACK',
      startDate: daysFromNow(-20),
      endDate: daysFromNow(45),
      manager: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      statuses: WORKFLOW_STATUSES,
      _count: { issues: 2, members: 4 },
    },
  ];

  const issues = [
    {
      id: 'iss-1',
      key: 'JKRA-1',
      title: 'Automate nightly regression runner for R2026x',
      description: 'Wire parallel test runner and publish summary artifacts.',
      type: 'TASK',
      priority: 'HIGH',
      dueDate: daysFromNow(4),
      createdAt: daysFromNow(-10),
      updatedAt: daysFromNow(-1),
      project: { id: 'prj-jkr', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: WORKFLOW_STATUSES[2],
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' },
      reporter: { id: 'u-anita', name: 'Anita Desai' },
      labels: [{ id: 'lbl-1', name: 'automation', color: '#4f46e5' }],
      comments: [],
    },
    {
      id: 'iss-2',
      key: 'JKRA-2',
      title: 'Fix flaky session timeout on PLM export',
      description: 'Token refresh races during large export.',
      type: 'BUG',
      priority: 'CRITICAL',
      dueDate: daysFromNow(-2),
      createdAt: daysFromNow(-8),
      updatedAt: daysFromNow(-1),
      project: { id: 'prj-jkr', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: WORKFLOW_STATUSES[3],
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' },
      reporter: { id: 'u-priya', name: 'Priya Sharma' },
      labels: [{ id: 'lbl-2', name: 'bug', color: '#b91c1c' }],
      comments: [],
    },
    {
      id: 'iss-3',
      key: 'HRMS-1',
      title: 'Build employee self-service leave calendar',
      description: 'Monthly view with manager approval badges.',
      type: 'STORY',
      priority: 'MEDIUM',
      dueDate: daysFromNow(7),
      createdAt: daysFromNow(-6),
      updatedAt: daysFromNow(-2),
      project: { id: 'prj-hrms', key: 'HRMS', name: 'HR Management Application' },
      status: WORKFLOW_STATUSES[1],
      assignee: { id: 'u-anita', name: 'Anita Desai' },
      reporter: { id: 'u-priya', name: 'Priya Sharma' },
      labels: [{ id: 'lbl-3', name: 'frontend', color: '#0284c7' }],
      comments: [],
    },
    {
      id: 'iss-4',
      key: 'BSW-1',
      title: 'Publish 3D Career Studio onboarding banner',
      description: 'Interactive perspective stage for new workspace members.',
      type: 'ENHANCEMENT',
      priority: 'MEDIUM',
      dueDate: daysFromNow(10),
      createdAt: daysFromNow(-3),
      updatedAt: now.toISOString(),
      project: { id: 'prj-bsw', key: 'BSW', name: 'Bug Spotter Website' },
      status: WORKFLOW_STATUSES[5],
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' },
      reporter: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      labels: [{ id: 'lbl-4', name: 'ui', color: '#15803d' }],
      comments: [],
    },
  ];

  const teams = [
    {
      id: 'team-core',
      name: 'Core Platform',
      description: 'Frontend, API & Automation',
      department: { id: 'dep-eng', name: 'Engineering' },
      lead: { id: 'u-anita', name: 'Anita Desai' },
      members: users.slice(0, 4).map((u) => ({ user: { id: u.id, name: u.name, email: u.email, role: u.role } })),
    },
  ];

  const notifications = [
    {
      id: 'notif-1',
      type: 'TASK_ASSIGNED',
      title: 'Assigned to JKRA-1',
      message: 'Anita Desai assigned you to Automate nightly regression runner for R2026x.',
      isRead: false,
      createdAt: daysFromNow(-1),
      issueKey: 'JKRA-1',
    },
  ];

  return { users, projects, issues, teams, notifications };
}

function getDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw) as ReturnType<typeof initialDb>;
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

function saveDb(db: ReturnType<typeof initialDb>) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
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
  let customUsers: Record<string, DemoAccount> = {};
  try {
    const raw = localStorage.getItem('pf_standalone_users');
    if (raw) customUsers = JSON.parse(raw) as Record<string, DemoAccount>;
  } catch {
    // ignore
  }
  const match = DEMO_ACCOUNTS[key] ?? customUsers[key];
  if (!match || match.password !== password) {
    throw new Error('Invalid e-mail or password. Try sneha.iyer@bharattech.example / Bharat@2026 or create an account.');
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
  let customUsers: Record<string, DemoAccount> = {};
  try {
    const raw = localStorage.getItem('pf_standalone_users');
    if (raw) customUsers = JSON.parse(raw) as Record<string, DemoAccount>;
  } catch {
    // ignore
  }
  if (DEMO_ACCOUNTS[key] || customUsers[key]) {
    throw new Error('An account with this e-mail already exists. Please sign in.');
  }
  const user: Profile = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    organizationId: ORG.id,
    email: key,
    name: name.trim(),
    role: 'MEMBER',
    designation: 'Candidate & Workspace Member',
    department: { id: 'dep-eng', name: 'Engineering' },
    organization: ORG,
  };
  customUsers[key] = { password, user };
  try {
    localStorage.setItem('pf_standalone_users', JSON.stringify(customUsers));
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
  const clean = path.split('?')[0];

  if (clean === '/dashboard') {
    const total = db.issues.length;
    const done = db.issues.filter((i) => i.status.category === 'DONE').length;
    const overdue = db.issues.filter((i) => i.status.category !== 'DONE' && i.dueDate && new Date(i.dueDate) < new Date()).length;
    return {
      kpis: {
        totalProjects: db.projects.length,
        activeProjects: db.projects.filter((p) => p.status === 'ACTIVE').length,
        totalIssues: total,
        openIssues: total - done,
        overdueIssues: overdue,
        completedIssues: done,
      },
      projectProgress: db.projects.map((p) => {
        const pIssues = db.issues.filter((i) => i.project.id === p.id);
        const pDone = pIssues.filter((i) => i.status.category === 'DONE').length;
        return {
          id: p.id,
          key: p.key,
          name: p.name,
          health: p.health,
          total: pIssues.length,
          done: pDone,
        };
      }),
      statusDistribution: WORKFLOW_STATUSES.map((s) => ({
        name: s.name,
        count: db.issues.filter((i) => i.status.id === s.id).length,
      })),
      priorityDistribution: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((p) => ({
        priority: p,
        count: db.issues.filter((i) => i.priority === p).length,
      })),
      recentActivity: db.issues.slice(0, 5).map((i) => ({
        id: i.id,
        action: 'ISSUE_UPDATED',
        actor: i.assignee ?? { name: 'Team Member' },
        entityType: 'ISSUE',
        entityId: i.key,
        createdAt: i.updatedAt,
      })),
    } as T;
  }

  if (clean === '/projects' && method === 'GET') {
    return { items: db.projects, total: db.projects.length, page: 1, pageSize: 50 } as T;
  }

  if (clean.startsWith('/projects/') && method === 'GET') {
    const key = clean.split('/')[2];
    const proj = db.projects.find((p) => p.key === key || p.id === key) ?? db.projects[0];
    return {
      ...proj,
      members: db.users.map((u) => ({ user: u, role: u.role })),
      labels: [{ id: 'lbl-1', name: 'automation', color: '#4f46e5' }],
    } as T;
  }

  if (clean === '/issues' && method === 'GET') {
    return { items: db.issues, total: db.issues.length, page: 1, pageSize: 50 } as T;
  }

  if (clean === '/issues' && method === 'POST') {
    const payload = (body ?? {}) as Record<string, unknown>;
    const proj = db.projects.find((p) => p.id === payload.projectId) ?? db.projects[0];
    const nextNum = db.issues.filter((i) => i.project.id === proj.id).length + 1;
    const created = {
      id: `iss-${Date.now()}`,
      key: `${proj.key}-${nextNum}`,
      title: String(payload.title ?? 'New Task'),
      description: String(payload.description ?? ''),
      type: String(payload.type ?? 'TASK'),
      priority: String(payload.priority ?? 'MEDIUM'),
      dueDate: (payload.dueDate as string) ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      project: { id: proj.id, key: proj.key, name: proj.name },
      status: WORKFLOW_STATUSES[0],
      assignee: db.users.find((u) => u.id === payload.assigneeId) ?? null,
      reporter: db.users[0],
      labels: [],
      comments: [],
    };
    db.issues.unshift(created as unknown as (typeof db.issues)[number]);
    saveDb(db);
    return created as T;
  }

  if (clean.startsWith('/issues/') && method === 'GET') {
    const key = clean.split('/')[2];
    const issue = db.issues.find((i) => i.key === key || i.id === key) ?? db.issues[0];
    return { ...issue, watchers: [], history: [] } as T;
  }

  if (clean.startsWith('/issues/') && method === 'PATCH') {
    const key = clean.split('/')[2];
    const payload = (body ?? {}) as Record<string, unknown>;
    const idx = db.issues.findIndex((i) => i.key === key || i.id === key);
    if (idx >= 0) {
      if (payload.statusId) {
        const st = WORKFLOW_STATUSES.find((s) => s.id === payload.statusId);
        if (st) db.issues[idx].status = st;
      }
      if (payload.title) db.issues[idx].title = String(payload.title);
      if (payload.priority) db.issues[idx].priority = String(payload.priority);
      db.issues[idx].updatedAt = new Date().toISOString();
      saveDb(db);
      return db.issues[idx] as T;
    }
  }

  if (clean === '/teams') return db.teams as T;
  if (clean === '/departments') return [{ id: 'dep-eng', name: 'Engineering' }, { id: 'dep-ops', name: 'Operations' }] as T;
  if (clean === '/users') return { items: db.users, total: db.users.length, page: 1, pageSize: 50 } as T;
  if (clean.startsWith('/users/')) {
    const id = clean.split('/')[2];
    return (db.users.find((u) => u.id === id) ?? db.users[0]) as T;
  }
  if (clean === '/notifications') {
    return {
      items: db.notifications,
      total: db.notifications.length,
      unreadCount: db.notifications.filter((n) => !n.isRead).length,
      page: 1,
      pageSize: 20,
    } as T;
  }
  if (clean === '/reports/summary') {
    return {
      byStatus: WORKFLOW_STATUSES.map((s) => ({ name: s.name, count: db.issues.filter((i) => i.status.id === s.id).length })),
      byPriority: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((p) => ({ name: p, count: db.issues.filter((i) => i.priority === p).length })),
      byProject: db.projects.map((p) => ({ key: p.key, name: p.name, total: db.issues.filter((i) => i.project.id === p.id).length })),
    } as T;
  }
  if (clean === '/audit') return { items: [], total: 0, page: 1, pageSize: 20 } as T;
  if (clean === '/organizations') return { items: [{ ...ORG, isActive: true, _count: { users: db.users.length, projects: db.projects.length } }], total: 1 } as T;
  if (clean === '/career/workspace') throw new Error('use_local_career');

  return {} as T;
}

export type { Role };
