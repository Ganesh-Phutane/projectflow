import type {
  Dashboard,
  Health,
  Issue,
  IssueDetail,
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
const DB_KEY = 'pf_standalone_db_v3';
const USERS_KEY = 'pf_standalone_users_v3';

interface DemoAccount {
  password: string;
  user: Profile;
}

export const SAMPLE_ORGS = [
  { id: 'org-bharat', name: 'Bharat Tech Solutions Pvt Ltd', slug: 'bharat-tech' },
  { id: 'org-sahyadri', name: 'Sahyadri Retail Pvt Ltd', slug: 'sahyadri-retail' },
  { id: 'org-kaveri', name: 'Kaveri Healthcare Services', slug: 'kaveri-health' },
  { id: 'org-gangotri', name: 'Gangotri Finserv Ltd', slug: 'gangotri-finserv' },
] as const;

const ORGS = {
  bharat: SAMPLE_ORGS[0],
  sahyadri: SAMPLE_ORGS[1],
  kaveri: SAMPLE_ORGS[2],
  gangotri: SAMPLE_ORGS[3],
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

interface OrgProject extends ProjectSummary {
  organizationId: string;
}

interface OrgIssue extends Issue {
  organizationId: string;
}

interface OrgNotification {
  id: string;
  organizationId: string;
  userId?: string;
  type: string;
  title: string;
  body: string | null;
  issueId: string | null;
  projectId: string | null;
  readAt: string | null;
  createdAt: string;
}

interface StandaloneDb {
  orgs: { id: string; name: string; slug: string }[];
  projects: OrgProject[];
  issues: OrgIssue[];
  notifications: OrgNotification[];
}

function initialDb(): StandaloneDb {
  const projects: OrgProject[] = [
    // Bharat Tech Solutions
    {
      id: 'prj-jkra', organizationId: ORGS.bharat.id, key: 'JKRA', name: 'JLR K53 R2026x Automation',
      description: 'Automated regression and smoke coverage for the JLR K53 R2026x release.',
      status: 'ACTIVE', category: 'QA_AUTOMATION', priority: 'HIGH', visibility: 'ORGANIZATION',
      startDate: daysFromNow(-45), endDate: daysFromNow(35), archivedAt: null,
      manager: { id: 'u-priya', name: 'Priya Sharma' }, memberCount: 5,
      progress: { total: 3, done: 1, overdue: 1, open: 2, percent: 33, health: 'AT_RISK' },
    },
    {
      id: 'prj-hrms', organizationId: ORGS.bharat.id, key: 'HRMS', name: 'HR Management Application',
      description: 'Recruitment, onboarding, attendance, leave and statutory compliance.',
      status: 'ACTIVE', category: 'HR_OPERATIONS', priority: 'HIGH', visibility: 'ORGANIZATION',
      startDate: daysFromNow(-30), endDate: daysFromNow(25), archivedAt: null,
      manager: { id: 'u-priya', name: 'Priya Sharma' }, memberCount: 4,
      progress: { total: 2, done: 0, overdue: 0, open: 2, percent: 0, health: 'ON_TRACK' },
    },
    {
      id: 'prj-bsw', organizationId: ORGS.bharat.id, key: 'BSW', name: 'Bug Spotter Website',
      description: 'Public marketing website & defect triage portal.',
      status: 'ACTIVE', category: 'WEBSITE', priority: 'MEDIUM', visibility: 'ORGANIZATION',
      startDate: daysFromNow(-20), endDate: daysFromNow(45), archivedAt: null,
      manager: { id: 'u-rajesh', name: 'Rajesh Kumar' }, memberCount: 4,
      progress: { total: 2, done: 1, overdue: 0, open: 1, percent: 50, health: 'ON_TRACK' },
    },
    // Sahyadri Retail
    {
      id: 'prj-ret', organizationId: ORGS.sahyadri.id, key: 'RETAIL', name: 'Sahyadri Mobile Commerce',
      description: 'Customer shopping app, festive checkout & warehouse sync.',
      status: 'ACTIVE', category: 'MOBILE', priority: 'HIGH', visibility: 'ORGANIZATION',
      startDate: daysFromNow(-25), endDate: daysFromNow(30), archivedAt: null,
      manager: { id: 'u-sandeep', name: 'Sandeep Kulkarni' }, memberCount: 4,
      progress: { total: 2, done: 1, overdue: 0, open: 1, percent: 50, health: 'ON_TRACK' },
    },
    // Kaveri Healthcare
    {
      id: 'prj-kav', organizationId: ORGS.kaveri.id, key: 'KAV', name: 'Patient Portal & Telemedicine',
      description: 'Appointment booking, lab reports and clinical video consultations.',
      status: 'ACTIVE', category: 'SOFTWARE_DEVELOPMENT', priority: 'HIGH', visibility: 'ORGANIZATION',
      startDate: daysFromNow(-30), endDate: daysFromNow(40), archivedAt: null,
      manager: { id: 'u-ramesh', name: 'Ramesh Hegde' }, memberCount: 4,
      progress: { total: 2, done: 0, overdue: 1, open: 2, percent: 0, health: 'AT_RISK' },
    },
    // Gangotri Finserv
    {
      id: 'prj-fin', organizationId: ORGS.gangotri.id, key: 'KYC', name: 'KYC/AML & Loan Origination',
      description: 'Automated underwriting, KYC verification and RBI audit exports.',
      status: 'ACTIVE', category: 'SOFTWARE_DEVELOPMENT', priority: 'CRITICAL', visibility: 'ORGANIZATION',
      startDate: daysFromNow(-20), endDate: daysFromNow(25), archivedAt: null,
      manager: { id: 'u-amit', name: 'Amit Chopra' }, memberCount: 4,
      progress: { total: 2, done: 1, overdue: 0, open: 1, percent: 50, health: 'ON_TRACK' },
    },
  ];

  const issues: OrgIssue[] = [
    {
      id: 'iss-1', organizationId: ORGS.bharat.id, key: 'JKRA-1', number: 1, type: 'STORY',
      summary: 'Nightly regression run with Microsoft Teams summary',
      description: 'Runs at 02:00 IST on QA and posts pass/fail counts.', priority: 'HIGH',
      startDate: daysFromNow(-15), dueDate: daysFromNow(5), estimateHours: 8, completedAt: null,
      createdAt: daysFromNow(-15), updatedAt: daysFromNow(-1),
      project: { id: 'prj-jkra', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: { id: 'st-prog', name: 'In Progress', category: 'IN_PROGRESS' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' }, reporter: { id: 'u-anita', name: 'Anita Desai' },
      parent: null, labels: ['automation', 'ci'], commentCount: 2, subtaskCount: 0, isOverdue: false,
    },
    {
      id: 'iss-2', organizationId: ORGS.bharat.id, key: 'JKRA-2', number: 2, type: 'BUG',
      summary: 'Intermittent timeout on vehicle search step (step 4)',
      description: '3 out of 10 runs hit a 30s timeout on QA Chrome.', priority: 'CRITICAL',
      startDate: daysFromNow(-10), dueDate: daysFromNow(-2), estimateHours: 6, completedAt: null,
      createdAt: daysFromNow(-10), updatedAt: daysFromNow(-1),
      project: { id: 'prj-jkra', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: { id: 'st-test', name: 'Testing', category: 'IN_PROGRESS' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' }, reporter: { id: 'u-priya', name: 'Priya Sharma' },
      parent: null, labels: ['flaky', 'bug'], commentCount: 1, subtaskCount: 0, isOverdue: true,
    },
    {
      id: 'iss-3', organizationId: ORGS.bharat.id, key: 'JKRA-3', number: 3, type: 'TASK',
      summary: 'Build page objects for login and MFA flow',
      description: 'Covers login, OTP verification and password reset.', priority: 'MEDIUM',
      startDate: daysFromNow(-20), dueDate: daysFromNow(-5), estimateHours: 8, completedAt: daysFromNow(-6),
      createdAt: daysFromNow(-20), updatedAt: daysFromNow(-6),
      project: { id: 'prj-jkra', key: 'JKRA', name: 'JLR K53 R2026x Automation' },
      status: { id: 'st-done', name: 'Done', category: 'DONE' },
      assignee: { id: 'u-anita', name: 'Anita Desai' }, reporter: { id: 'u-priya', name: 'Priya Sharma' },
      parent: null, labels: ['ui'], commentCount: 0, subtaskCount: 0, isOverdue: false,
    },
    {
      id: 'iss-4', organizationId: ORGS.bharat.id, key: 'HRMS-1', number: 1, type: 'STORY',
      summary: 'Build employee self-service leave calendar',
      description: 'Monthly view with manager approval badges.', priority: 'MEDIUM',
      startDate: daysFromNow(-7), dueDate: daysFromNow(8), estimateHours: 10, completedAt: null,
      createdAt: daysFromNow(-7), updatedAt: daysFromNow(-2),
      project: { id: 'prj-hrms', key: 'HRMS', name: 'HR Management Application' },
      status: { id: 'st-todo', name: 'To Do', category: 'TODO' },
      assignee: { id: 'u-anita', name: 'Anita Desai' }, reporter: { id: 'u-priya', name: 'Priya Sharma' },
      parent: null, labels: ['frontend'], commentCount: 0, subtaskCount: 0, isOverdue: false,
    },
    {
      id: 'iss-5', organizationId: ORGS.bharat.id, key: 'HRMS-2', number: 2, type: 'TASK',
      summary: 'PF and ESI statutory export validation',
      description: 'Verify CSV export column formulas and rounding.', priority: 'HIGH',
      startDate: daysFromNow(-5), dueDate: daysFromNow(4), estimateHours: 5, completedAt: null,
      createdAt: daysFromNow(-5), updatedAt: daysFromNow(-1),
      project: { id: 'prj-hrms', key: 'HRMS', name: 'HR Management Application' },
      status: { id: 'st-rev', name: 'In Review', category: 'IN_PROGRESS' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' }, reporter: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      parent: null, labels: ['compliance'], commentCount: 1, subtaskCount: 0, isOverdue: false,
    },
    {
      id: 'iss-6', organizationId: ORGS.bharat.id, key: 'BSW-1', number: 1, type: 'ENHANCEMENT',
      summary: 'Publish 3D Career Studio onboarding banner',
      description: 'Interactive perspective stage for new workspace members.', priority: 'MEDIUM',
      startDate: daysFromNow(-4), dueDate: daysFromNow(9), estimateHours: 6, completedAt: daysFromNow(-1),
      createdAt: daysFromNow(-4), updatedAt: daysFromNow(-1),
      project: { id: 'prj-bsw', key: 'BSW', name: 'Bug Spotter Website' },
      status: { id: 'st-done', name: 'Done', category: 'DONE' },
      assignee: { id: 'u-sneha', name: 'Sneha Iyer' }, reporter: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      parent: null, labels: ['3d-ui'], commentCount: 0, subtaskCount: 0, isOverdue: false,
    },
    {
      id: 'iss-7', organizationId: ORGS.bharat.id, key: 'BSW-2', number: 2, type: 'TASK',
      summary: 'SEO metadata & OpenGraph preview cards',
      description: 'Add structured meta tags for product pages.', priority: 'LOW',
      startDate: daysFromNow(-2), dueDate: daysFromNow(12), estimateHours: 3, completedAt: null,
      createdAt: daysFromNow(-2), updatedAt: daysFromNow(-1),
      project: { id: 'prj-bsw', key: 'BSW', name: 'Bug Spotter Website' },
      status: { id: 'st-open', name: 'Open', category: 'TODO' },
      assignee: { id: 'u-priya', name: 'Priya Sharma' }, reporter: { id: 'u-rajesh', name: 'Rajesh Kumar' },
      parent: null, labels: ['seo'], commentCount: 0, subtaskCount: 0, isOverdue: false,
    },
    // Sahyadri Retail
    {
      id: 'iss-ret-1', organizationId: ORGS.sahyadri.id, key: 'RETAIL-1', number: 1, type: 'STORY',
      summary: 'GST e-invoicing checkout integration',
      description: 'Generate compliant GST invoices on order confirmation.', priority: 'HIGH',
      startDate: daysFromNow(-8), dueDate: daysFromNow(6), estimateHours: 8, completedAt: null,
      createdAt: daysFromNow(-8), updatedAt: daysFromNow(-1),
      project: { id: 'prj-ret', key: 'RETAIL', name: 'Sahyadri Mobile Commerce' },
      status: { id: 'st-prog', name: 'In Progress', category: 'IN_PROGRESS' },
      assignee: { id: 'u-sandeep', name: 'Sandeep Kulkarni' }, reporter: { id: 'u-sandeep', name: 'Sandeep Kulkarni' },
      parent: null, labels: ['gst'], commentCount: 0, subtaskCount: 0, isOverdue: false,
    },
    {
      id: 'iss-ret-2', organizationId: ORGS.sahyadri.id, key: 'RETAIL-2', number: 2, type: 'TASK',
      summary: 'Warehouse stock sync webhook',
      description: 'Real-time inventory updates every 60s.', priority: 'MEDIUM',
      startDate: daysFromNow(-12), dueDate: daysFromNow(-2), estimateHours: 5, completedAt: daysFromNow(-2),
      createdAt: daysFromNow(-12), updatedAt: daysFromNow(-2),
      project: { id: 'prj-ret', key: 'RETAIL', name: 'Sahyadri Mobile Commerce' },
      status: { id: 'st-done', name: 'Done', category: 'DONE' },
      assignee: { id: 'u-sandeep', name: 'Sandeep Kulkarni' }, reporter: { id: 'u-sandeep', name: 'Sandeep Kulkarni' },
      parent: null, labels: ['wms'], commentCount: 0, subtaskCount: 0, isOverdue: false,
    },
    // Kaveri Healthcare
    {
      id: 'iss-kav-1', organizationId: ORGS.kaveri.id, key: 'KAV-1', number: 1, type: 'BUG',
      summary: 'Lab PDF report download timeout on slow 4G',
      description: 'Optimize streaming response for patient lab PDFs.', priority: 'CRITICAL',
      startDate: daysFromNow(-9), dueDate: daysFromNow(-1), estimateHours: 6, completedAt: null,
      createdAt: daysFromNow(-9), updatedAt: daysFromNow(-1),
      project: { id: 'prj-kav', key: 'KAV', name: 'Patient Portal & Telemedicine' },
      status: { id: 'st-prog', name: 'In Progress', category: 'IN_PROGRESS' },
      assignee: { id: 'u-ramesh', name: 'Ramesh Hegde' }, reporter: { id: 'u-ramesh', name: 'Ramesh Hegde' },
      parent: null, labels: ['patient-portal'], commentCount: 0, subtaskCount: 0, isOverdue: true,
    },
    // Gangotri Finserv
    {
      id: 'iss-fin-1', organizationId: ORGS.gangotri.id, key: 'KYC-1', number: 1, type: 'STORY',
      summary: 'Automated PAN & Aadhaar KYC verification pipeline',
      description: 'Audit-logged KYC workflow with immutable trail.', priority: 'CRITICAL',
      startDate: daysFromNow(-10), dueDate: daysFromNow(4), estimateHours: 12, completedAt: null,
      createdAt: daysFromNow(-10), updatedAt: daysFromNow(-1),
      project: { id: 'prj-fin', key: 'KYC', name: 'KYC/AML & Loan Origination' },
      status: { id: 'st-rev', name: 'In Review', category: 'IN_PROGRESS' },
      assignee: { id: 'u-amit', name: 'Amit Chopra' }, reporter: { id: 'u-amit', name: 'Amit Chopra' },
      parent: null, labels: ['compliance'], commentCount: 0, subtaskCount: 0, isOverdue: false,
    },
  ];

  const notifications: OrgNotification[] = [
    {
      id: 'notif-1', organizationId: ORGS.bharat.id, type: 'TASK_ASSIGNED',
      title: 'Assigned to JKRA-1',
      body: 'Anita Desai assigned you to Nightly regression run with Microsoft Teams summary.',
      issueId: 'iss-1', projectId: 'prj-jkra', readAt: null, createdAt: daysFromNow(-1),
    },
    {
      id: 'notif-2', organizationId: ORGS.bharat.id, type: 'TASK_OVERDUE',
      title: 'JKRA-2 is overdue',
      body: 'Intermittent timeout on vehicle search step (step 4) passed its due date.',
      issueId: 'iss-2', projectId: 'prj-jkra', readAt: null, createdAt: daysFromNow(-1),
    },
  ];

  return { orgs: [...SAMPLE_ORGS], projects, issues, notifications };
}

function getDb(): StandaloneDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw) as StandaloneDb;
  } catch {
    // ignore
  }
  const db = initialDb();
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {}
  return db;
}

function saveDb(db: StandaloneDb) {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {}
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
  try { sessionStorage.removeItem(SESSION_KEY); } catch {}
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
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch {}
  return session;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role?: Role;
  organizationId?: string;
  organizationName?: string;
  sector?: string;
}

export function standaloneRegister(payload: RegisterPayload): Session {
  const key = payload.email.trim().toLowerCase();
  const customUsers = getCustomUsers();
  if (DEMO_ACCOUNTS[key] || customUsers[key]) {
    throw new Error('An account with this e-mail already exists. Please sign in.');
  }

  const db = getDb();
  let org = db.orgs.find((o) => o.id === payload.organizationId);
  if (!org) {
    const orgName = payload.organizationName?.trim() || `${payload.name.trim().split(' ')[0]}'s Workspace`;
    const slug = orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace';
    org = { id: `org-${crypto.randomUUID().slice(0, 8)}`, name: orgName, slug };
    db.orgs.push(org);

    const starterKey = orgName.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'PROJ';
    const prjId = `prj-${Date.now()}`;
    db.projects.unshift({
      id: prjId,
      organizationId: org.id,
      key: starterKey,
      name: `${org.name} Launch`,
      description: 'Starter project created during workspace onboarding.',
      status: 'ACTIVE',
      category: 'SOFTWARE_DEVELOPMENT',
      priority: 'HIGH',
      visibility: 'ORGANIZATION',
      startDate: daysFromNow(0),
      endDate: daysFromNow(30),
      archivedAt: null,
      manager: { id: 'pending', name: payload.name.trim() },
      memberCount: 1,
      progress: { total: 1, done: 0, overdue: 0, open: 1, percent: 0, health: 'ON_TRACK' },
    });
    db.issues.unshift({
      id: `iss-${Date.now()}`,
      organizationId: org.id,
      key: `${starterKey}-1`,
      number: 1,
      type: 'TASK',
      summary: 'Configure workspace & Career Studio goals',
      description: 'Review initial project milestones and complete Career Studio sector onboarding.',
      priority: 'HIGH',
      startDate: daysFromNow(0),
      dueDate: daysFromNow(7),
      estimateHours: 2,
      completedAt: null,
      createdAt: daysFromNow(0),
      updatedAt: daysFromNow(0),
      project: { id: prjId, key: starterKey, name: `${org.name} Launch` },
      status: { id: 'st-todo', name: 'To Do', category: 'TODO' },
      assignee: null,
      reporter: { id: 'pending', name: payload.name.trim() },
      parent: null,
      labels: ['onboarding'],
      commentCount: 0,
      subtaskCount: 0,
      isOverdue: false,
    });
    saveDb(db);
  }

  const role: Role = payload.role && payload.role !== 'SUPER_ADMIN' ? payload.role : 'MEMBER';
  const user: Profile = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    organizationId: org.id,
    email: key,
    name: payload.name.trim(),
    role,
    designation: `${role.replace('_', ' ')} · ${payload.sector || 'IT'}`,
    department: { id: 'dep-eng', name: 'Engineering' },
    organization: org,
  };

  // Update starter project/issue ownership if created for this new org
  const starterProj = db.projects.find((p) => p.organizationId === org!.id && p.manager.id === 'pending');
  if (starterProj) {
    starterProj.manager = { id: user.id, name: user.name };
    const starterIssue = db.issues.find((i) => i.organizationId === org!.id && i.reporter.id === 'pending');
    if (starterIssue) {
      starterIssue.reporter = { id: user.id, name: user.name };
      starterIssue.assignee = { id: user.id, name: user.name };
    }
    saveDb(db);
  }

  customUsers[key] = { password: payload.password, user };
  try { localStorage.setItem(USERS_KEY, JSON.stringify(customUsers)); } catch {}

  // Pre-seed Career Studio sector if chosen
  if (payload.sector) {
    try {
      const cKey = `pf_career_studio_${user.id}`;
      localStorage.setItem(
        cKey,
        JSON.stringify({
          profile: { preferredField: payload.sector, onboarded: true },
          resumes: [],
          applications: [],
          interviews: [],
          goals: [],
          learningActivities: [],
          savedOpportunities: [],
        }),
      );
    } catch {
      // ignore
    }
  }

  const session: Session = {
    accessToken: `standalone-${user.id}`,
    expiresIn: 3600,
    user,
  };
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch {}
  return session;
}

export function standaloneApi<T>(path: string, method = 'GET', body?: unknown): T {
  const db = getDb();
  const session = getStandaloneSession();
  const me = session?.user;
  const myOrgId = me?.organizationId ?? ORGS.bharat.id;
  const myRole: Role = me?.role ?? 'MEMBER';
  const clean = path.split('?')[0];

  const allUsers = [...Object.values(DEMO_ACCOUNTS), ...Object.values(getCustomUsers())];
  const orgUsers = allUsers
    .filter((a) => a.user.role !== 'SUPER_ADMIN' && a.user.organizationId === myOrgId)
    .map((a) => ({
      id: a.user.id,
      email: a.user.email,
      name: a.user.name,
      role: a.user.role,
      designation: a.user.designation,
      isActive: true,
      status: 'ACTIVE' as const,
      lastLoginAt: daysFromNow(0),
      createdAt: daysFromNow(-30),
      department: a.user.department,
      teams: [{ id: 'team-platform', name: 'Core Team' }],
    }));

  const orgProjects = db.projects.filter((p) => p.organizationId === myOrgId);
  const orgIssues = db.issues.filter((i) => i.organizationId === myOrgId);
  const isMemberOrViewer = myRole === 'MEMBER' || myRole === 'VIEWER';
  const visibleIssues = isMemberOrViewer && me
    ? orgIssues.filter((i) => i.assignee?.id === me.id || i.reporter?.id === me.id || orgProjects.some((p) => p.id === i.project.id))
    : orgIssues;

  if (clean === '/dashboard') {
    const scopedIssues = myRole === 'MEMBER' && me
      ? orgIssues.filter((i) => i.assignee?.id === me.id || i.reporter?.id === me.id)
      : visibleIssues;
    const activeProjects = orgProjects.filter((p) => p.status === 'ACTIVE').length;
    const totalTasks = scopedIssues.length;
    const completed = scopedIssues.filter((i) => i.status.category === 'DONE').length;
    const inProgress = scopedIssues.filter((i) => i.status.category === 'IN_PROGRESS').length;
    const overdue = scopedIssues.filter((i) => i.isOverdue && i.status.category !== 'DONE').length;
    const assignedToMe = orgIssues.filter((i) => i.assignee?.id === me?.id && i.status.category !== 'DONE').length;
    const openBugs = scopedIssues.filter((i) => i.type === 'BUG' && i.status.category !== 'DONE').length;
    const criticalBugs = scopedIssues.filter((i) => i.type === 'BUG' && i.priority === 'CRITICAL' && i.status.category !== 'DONE').length;

    const dash: Dashboard = {
      scope: myRole === 'MEMBER' ? 'OWN' : 'VISIBLE',
      kpis: { activeProjects, totalTasks, assignedToMe, completed, overdue, inProgress, openBugs, criticalBugs },
      projectProgress: orgProjects.map((p) => {
        const pIssues = orgIssues.filter((i) => i.project.id === p.id);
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
        count: scopedIssues.filter((i) => i.status.id === s.id).length,
      })),
      workload: orgUsers.slice(0, 6).map((u) => ({
        userId: u.id,
        name: u.name,
        designation: u.designation,
        assigned: orgIssues.filter((i) => i.assignee?.id === u.id).length,
        inProgress: orgIssues.filter((i) => i.assignee?.id === u.id && i.status.category === 'IN_PROGRESS').length,
        overdue: orgIssues.filter((i) => i.assignee?.id === u.id && i.isOverdue).length,
      })),
      upcomingDeadlines: scopedIssues
        .filter((i) => i.status.category !== 'DONE')
        .slice(0, 5)
        .map((i) => ({ id: i.id, key: i.key, summary: i.summary, priority: i.priority, dueDate: i.dueDate, assignee: i.assignee })),
      recentActivity: scopedIssues.slice(0, 5).map((i, idx) => ({
        id: `act-${idx}`,
        at: i.updatedAt,
        actor: i.assignee ?? { id: me?.id ?? 'u-1', name: me?.name ?? 'Team Member' },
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
    return { items: orgProjects, total: orgProjects.length, page: 1, pageSize: 50 } as T;
  }

  if (clean === '/projects' && method === 'POST') {
    const p = (body ?? {}) as Record<string, unknown>;
    const key = String(p.key || String(p.name || 'PRJ').slice(0, 4)).toUpperCase();
    const created: OrgProject = {
      id: `prj-${Date.now()}`,
      organizationId: myOrgId,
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
      memberCount: Math.max(1, orgUsers.length),
      progress: { total: 0, done: 0, overdue: 0, open: 0, percent: 0, health: 'ON_TRACK' },
    };
    db.projects.unshift(created);
    saveDb(db);
    return created as T;
  }

  if ((clean.startsWith('/projects/') && clean.endsWith('/report')) || clean.startsWith('/reports/project/')) {
    const key = clean.startsWith('/reports/project/') ? clean.split('/')[3] : clean.split('/')[2];
    const proj = orgProjects.find((p) => p.key === key || p.id === key) ?? orgProjects[0];
    const pIssues = proj ? orgIssues.filter((i) => i.project.id === proj.id) : [];
    const done = pIssues.filter((i) => i.status.category === 'DONE').length;
    const overdue = pIssues.filter((i) => i.isOverdue && i.status.category !== 'DONE').length;
    const report: ProjectReport = {
      project: proj
        ? { id: proj.id, key: proj.key, name: proj.name, status: proj.status, startDate: proj.startDate, endDate: proj.endDate }
        : { id: 'none', key: 'NONE', name: 'No Project', status: 'ACTIVE', startDate: null, endDate: null },
      scope: myRole === 'MEMBER' ? 'OWN' : 'ORG',
      generatedAt: new Date().toISOString(),
      summary: { total: pIssues.length, done, overdue, open: pIssues.length - done, unassigned: 0, percent: pIssues.length ? Math.round((done / pIssues.length) * 100) : 0, health: proj?.progress.health ?? 'ON_TRACK' },
      byStatus: WORKFLOW_STATUSES.map((s) => ({ name: s.name, category: s.category, count: pIssues.filter((i) => i.status.id === s.id).length })),
      byPriority: (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as Priority[]).map((pr) => ({ priority: pr, count: pIssues.filter((i) => i.priority === pr).length })),
      byType: (['EPIC', 'STORY', 'TASK', 'SUBTASK', 'BUG', 'ENHANCEMENT', 'TEST_TASK'] as Issue['type'][]).map((tp) => ({ type: tp, count: pIssues.filter((i) => i.type === tp).length })),
      completion: { last7Days: done, last30Days: done, avgCycleDays: 4 },
      overdue: pIssues.filter((i) => i.isOverdue).map((i) => ({ id: i.id, key: i.key, summary: i.summary, priority: i.priority, status: i.status.name, assignee: i.assignee, dueDate: i.dueDate, daysOverdue: 2 })),
      workload: orgUsers.slice(0, 5).map((u) => ({ userId: u.id, name: u.name, assigned: pIssues.filter((i) => i.assignee?.id === u.id).length, inProgress: 1, overdue: 0, completed: 1 })),
    };
    return report as T;
  }

  if (clean.startsWith('/projects/') && method === 'GET') {
    const key = clean.split('/')[2];
    const proj = orgProjects.find((p) => p.key === key || p.id === key) ?? orgProjects[0];
    const canManage = myRole === 'ORG_ADMIN' || myRole === 'PROJECT_MANAGER';
    const detail: ProjectDetail = {
      ...proj,
      members: orgUsers.map((u) => ({ id: u.id, name: u.name })),
      statuses: WORKFLOW_STATUSES,
      permissions: {
        canEdit: canManage,
        canManageMembers: canManage,
        canArchive: canManage,
        canCreateIssue: myRole !== 'VIEWER',
      },
    };
    return detail as T;
  }

  if (clean === '/issues' && method === 'GET') {
    const params = new URLSearchParams(path.split('?')[1] ?? '');
    let items = visibleIssues;
    if (params.get('assigneeId') === 'me' && me) {
      items = items.filter((i) => i.assignee?.id === me.id);
    }
    if (params.get('projectId')) {
      const pid = params.get('projectId');
      items = items.filter((i) => i.project.id === pid || i.project.key === pid);
    }
    return { items, total: items.length, page: 1, pageSize: 50 } as T;
  }

  if (clean === '/issues' && method === 'POST') {
    const payload = (body ?? {}) as Record<string, unknown>;
    const proj = orgProjects.find((p) => p.id === payload.projectId || p.key === payload.projectId) ?? orgProjects[0];
    const nextNum = orgIssues.filter((i) => i.project.id === proj.id).length + 1;
    const created: OrgIssue = {
      id: `iss-${Date.now()}`,
      organizationId: myOrgId,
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
    const issue = orgIssues.find((i) => i.key === key || i.id === key) ?? orgIssues[0];
    const isViewer = myRole === 'VIEWER';
    const isLeadPlus = myRole === 'ORG_ADMIN' || myRole === 'PROJECT_MANAGER' || myRole === 'TEAM_LEAD';
    const isMine = !!(me && (issue.assignee?.id === me.id || issue.reporter?.id === me.id));
    const detail: IssueDetail = {
      ...issue,
      comments: [],
      history: [],
      watchers: [],
      isWatching: false,
      subtasks: [],
      statuses: WORKFLOW_STATUSES,
      project: { ...issue.project, archived: false },
      permissions: {
        canEdit: !isViewer && (isLeadPlus || isMine),
        canAssign: isLeadPlus,
        canDelete: myRole === 'ORG_ADMIN' || myRole === 'PROJECT_MANAGER',
        canReopen: isLeadPlus,
        canComment: !isViewer,
        canRequestReassignment: myRole === 'MEMBER',
      },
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
    const lead = orgUsers.find((u) => u.role === 'TEAM_LEAD') ?? orgUsers[0];
    return [
      {
        id: 'team-platform',
        name: 'Core Team',
        description: 'Product engineering, QA & delivery',
        department: { id: 'dep-eng', name: 'Engineering' },
        lead: lead ? { id: lead.id, name: lead.name } : null,
        leadId: lead?.id ?? null,
        members: orgUsers.map((u) => ({ id: u.id, name: u.name, role: u.role, designation: u.designation, isActive: true })),
        memberCount: orgUsers.length,
      },
    ] as T;
  }

  if (clean === '/departments') {
    return [
      { id: 'dep-eng', name: 'Engineering', description: 'Product engineering, QA & DevOps', userCount: orgUsers.length, teamCount: 1 },
      { id: 'dep-ops', name: 'Operations', description: 'Business operations & delivery', userCount: Math.max(1, Math.floor(orgUsers.length / 2)), teamCount: 0 },
    ] as T;
  }
  if (clean === '/users') return { items: orgUsers, total: orgUsers.length, page: 1, pageSize: 50 } as T;
  if (clean.startsWith('/users/')) {
    const id = clean.split('/')[2];
    const found = orgUsers.find((u) => u.id === id) ?? orgUsers[0];
    const userIssues = orgIssues.filter((i) => i.assignee?.id === found.id);
    return {
      ...found,
      stats: {
        assignedOpen: userIssues.filter((i) => i.status.category !== 'DONE').length,
        inProgress: userIssues.filter((i) => i.status.category === 'IN_PROGRESS').length,
        overdue: userIssues.filter((i) => i.isOverdue && i.status.category !== 'DONE').length,
        completed: userIssues.filter((i) => i.status.category === 'DONE').length,
      },
      projects: orgProjects.map((p) => ({ id: p.id, key: p.key, name: p.name })),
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
      db.notifications = db.notifications.map((n) => (n.organizationId === myOrgId ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n));
      saveDb(db);
    }
    const orgNotifs = db.notifications.filter((n) => n.organizationId === myOrgId);
    return { items: orgNotifs, total: orgNotifs.length, unreadCount: orgNotifs.filter((n) => !n.readAt).length, page: 1, pageSize: 20 } as T;
  }
  if (clean === '/organization') {
    const org = me?.organization ?? ORGS.bharat;
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      createdAt: daysFromNow(-90),
      _count: { users: orgUsers.length, projects: orgProjects.length, teams: 1, departments: 2 },
    } as T;
  }
  if (clean === '/audit') return { items: [], total: 0, page: 1, pageSize: 20 } as T;
  if (clean === '/organizations') {
    const rows: OrganizationRow[] = db.orgs.map((o, idx) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      isActive: true,
      createdAt: daysFromNow(-60 + idx * 10),
      userCount: allUsers.filter((u) => u.user.organizationId === o.id).length || 1,
      projectCount: db.projects.filter((p) => p.organizationId === o.id).length,
    }));
    return { items: rows, total: rows.length, page: 1, pageSize: 20 } as T;
  }
  if (clean === '/career/workspace') throw new Error('use_local_career');

  return {} as T;
}

export type { Role };
