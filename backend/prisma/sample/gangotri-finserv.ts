import { Priority, ProjectCategory, ProjectStatus, ProjectVisibility, Role } from '@prisma/client';
import { CommentDef, doneAfter, IssueDef, OrgDataset, ProjectDef, TeamDef, UserDef } from './engine';

/** Gangotri Finserv: an NBFC (Mumbai and Delhi) offering personal and business loans. */
const users: UserDef[] = [
  { key: 'amit', name: 'Amit Chopra', email: 'amit.chopra', role: Role.ORG_ADMIN, designation: 'Head of Technology', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'ritu', name: 'Ritu Malhotra', email: 'ritu.malhotra', role: Role.PROJECT_MANAGER, designation: 'Programme Director', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'harpreet', name: 'Harpreet Kaur', email: 'harpreet.kaur', role: Role.PROJECT_MANAGER, designation: 'Product Owner, Lending', department: 'Lending Products', lastSeenDaysAgo: 0 },
  { key: 'gaurav', name: 'Gaurav Saxena', email: 'gaurav.saxena', role: Role.TEAM_LEAD, designation: 'Engineering Manager', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'shalini', name: 'Shalini Bansal', email: 'shalini.bansal', role: Role.TEAM_LEAD, designation: 'QA Manager', department: 'Technology', lastSeenDaysAgo: 1 },
  { key: 'nikhil', name: 'Nikhil Agarwal', email: 'nikhil.agarwal', role: Role.MEMBER, designation: 'Senior Backend Engineer', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'tanvi', name: 'Tanvi Khanna', email: 'tanvi.khanna', role: Role.MEMBER, designation: 'Full-stack Developer', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'ishaan', name: 'Ishaan Tiwari', email: 'ishaan.tiwari', role: Role.MEMBER, designation: 'Data Engineer', department: 'Data & Analytics', lastSeenDaysAgo: 2 },
  { key: 'ritika', name: 'Ritika Sethi', email: 'ritika.sethi', role: Role.MEMBER, designation: 'QA Engineer', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'varun', name: 'Varun Bhatia', email: 'varun.bhatia', role: Role.MEMBER, designation: 'Security Engineer', department: 'Risk & Compliance', lastSeenDaysAgo: 1 },
  { key: 'deepak', name: 'Deepak Sinha', email: 'deepak.sinha', role: Role.VIEWER, designation: 'Chief Risk Officer', department: 'Risk & Compliance', lastSeenDaysAgo: 6 },
];

const teams: TeamDef[] = [
  { name: 'Lending Platform', description: 'Loan origination, underwriting rules and disbursement', department: 'Technology', lead: 'gaurav', members: ['nikhil', 'tanvi', 'ishaan'] },
  { name: 'Quality Engineering', description: 'Functional, API and security testing', department: 'Technology', lead: 'shalini', members: ['ritika', 'varun'] },
  { name: 'Risk Technology', description: 'KYC, AML and regulatory reporting systems', department: 'Risk & Compliance', lead: 'ritu', members: ['varun', 'ishaan', 'nikhil'] },
];

const projects: ProjectDef[] = [
  { key: 'LOS', name: 'Loan Origination System', description: 'End-to-end digital personal loans: eKYC, bureau check, eligibility, e-mandate and e-sign.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.HIGH, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.PRIVATE, startOffset: -85, endOffset: 35, manager: 'harpreet', reviewer: 'gaurav', members: ['harpreet', 'gaurav', 'nikhil', 'tanvi', 'ishaan', 'shalini', 'ritika', 'deepak'] },
  { key: 'KYC', name: 'KYC and AML Automation', description: 'PAN and Aadhaar verification, video KYC, sanctions screening and suspicious transaction reporting.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.HIGH, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.PRIVATE, startOffset: -55, endOffset: 60, manager: 'ritu', reviewer: 'gaurav', members: ['ritu', 'gaurav', 'varun', 'ishaan', 'nikhil', 'shalini', 'ritika', 'deepak'] },
  { key: 'COLL', name: 'Collections Mobile App', description: 'Field collection agents get optimised routes, UPI payment links and offline mode.', category: ProjectCategory.MOBILE, priority: Priority.MEDIUM, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.ORGANIZATION, startOffset: -35, endOffset: 80, manager: 'harpreet', reviewer: 'gaurav', members: ['harpreet', 'gaurav', 'tanvi', 'nikhil', 'ritika'] },
  { key: 'RBI', name: 'RBI Audit Readiness', description: 'Gaps identified in the last inspection: data localisation, audit logs, access reviews and DR drills.', category: ProjectCategory.OTHER, priority: Priority.HIGH, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.PRIVATE, startOffset: -40, endOffset: 25, manager: 'ritu', reviewer: 'gaurav', members: ['ritu', 'gaurav', 'varun', 'nikhil', 'deepak'] },
];

const issues: IssueDef[] = [
  // ---- LOS
  { ref: 'lEpic', project: 'LOS', type: 'EPIC', summary: 'Instant personal loan journey (apply to disbursal in 10 minutes)', priority: 'HIGH', reporter: 'harpreet', assignee: 'gaurav', due: 30, createdDaysAgo: 80, path: [['To Do', 79], ['In Progress', 75]], labels: ['lending'] },
  { ref: 'lKyc', project: 'LOS', type: 'STORY', summary: 'eKYC with Aadhaar OTP and PAN verification', priority: 'CRITICAL', reporter: 'harpreet', assignee: 'nikhil', parent: 'lEpic', estimate: 24, createdDaysAgo: 75, path: doneAfter(75), labels: ['kyc'] },
  { ref: 'lBureau', project: 'LOS', type: 'TASK', summary: 'Fetch the CIBIL and Experian bureau score during underwriting', priority: 'HIGH', reporter: 'gaurav', assignee: 'nikhil', parent: 'lEpic', due: -3, estimate: 16, createdDaysAgo: 50, path: [['To Do', 49], ['In Progress', 35], ['In Review', 5]], labels: ['bureau'] },
  { ref: 'lRules', project: 'LOS', type: 'STORY', summary: 'Configurable eligibility rules (income, FOIR, age, pin code serviceability)', description: 'Credit team can change cut-offs without a release. Every decision must store the rule version used.', priority: 'HIGH', reporter: 'harpreet', assignee: 'tanvi', parent: 'lEpic', due: 9, estimate: 30, createdDaysAgo: 45, path: [['To Do', 44], ['In Progress', 20]], labels: ['rules'] },
  { ref: 'lMandate', project: 'LOS', type: 'TASK', summary: 'e-Mandate registration for EMI auto-debit (NPCI NACH)', priority: 'HIGH', reporter: 'harpreet', assignee: 'nikhil', parent: 'lEpic', due: 14, estimate: 18, createdDaysAgo: 30, path: [['To Do', 29], ['In Progress', 11]], labels: ['payments'] },
  { ref: 'lSign', project: 'LOS', type: 'TASK', summary: 'e-Sign the loan agreement with Aadhaar eSign', priority: 'MEDIUM', reporter: 'gaurav', assignee: 'tanvi', parent: 'lEpic', due: 20, createdDaysAgo: 18, path: [['To Do', 17]], labels: ['esign'] },
  { ref: 'lEmi', project: 'LOS', type: 'BUG', summary: 'EMI calculator rounds the last instalment incorrectly for 36 month loans', description: 'Loan of 2,50,000 at 14.5 percent for 36 months: the last EMI is off by 4 rupees.', priority: 'HIGH', reporter: 'ritika', assignee: 'tanvi', due: -2, createdDaysAgo: 9, path: [['To Do', 9], ['In Progress', 6]], labels: ['calculation'] },
  { ref: 'lDup', project: 'LOS', type: 'BUG', summary: 'Applicant can submit two applications with the same PAN within a minute', priority: 'CRITICAL', reporter: 'ritika', assignee: 'nikhil', due: 1, createdDaysAgo: 4, path: [['To Do', 4], ['In Progress', 2]], labels: ['kyc', 'concurrency'] },
  { ref: 'lSec', project: 'LOS', type: 'TEST_TASK', summary: 'Penetration test on the application APIs before go-live', priority: 'CRITICAL', reporter: 'shalini', assignee: 'ritika', due: 12, estimate: 30, createdDaysAgo: 10, path: [['To Do', 9]], labels: ['security'] },
  { ref: 'lPerf', project: 'LOS', type: 'TEST_TASK', summary: 'Performance test with 500 applications per minute', priority: 'HIGH', reporter: 'shalini', assignee: 'ritika', due: 16, createdDaysAgo: 8 },
  { ref: 'lWhats', project: 'LOS', type: 'ENHANCEMENT', summary: 'Send application status updates on WhatsApp', priority: 'LOW', reporter: 'harpreet', createdDaysAgo: 14, labels: ['engagement'] },
  { ref: 'lPart', project: 'LOS', type: 'ENHANCEMENT', summary: 'Part-payment and foreclosure calculator for customers', priority: 'MEDIUM', reporter: 'harpreet', assignee: 'tanvi', due: 40, createdDaysAgo: 7 },
  // ---- KYC
  { ref: 'kEpic', project: 'KYC', type: 'EPIC', summary: 'Automated KYC and AML checks', priority: 'HIGH', reporter: 'ritu', assignee: 'varun', due: 55, createdDaysAgo: 52, path: [['To Do', 51], ['In Progress', 48]], labels: ['compliance'] },
  { ref: 'kPan', project: 'KYC', type: 'TASK', summary: 'Real-time PAN verification with name match score', priority: 'HIGH', reporter: 'ritu', assignee: 'nikhil', parent: 'kEpic', estimate: 10, createdDaysAgo: 48, path: doneAfter(48), labels: ['kyc'] },
  { ref: 'kVideo', project: 'KYC', type: 'STORY', summary: 'Video KYC with liveness detection and agent review queue', priority: 'HIGH', reporter: 'ritu', assignee: 'ishaan', parent: 'kEpic', due: 15, estimate: 40, createdDaysAgo: 40, path: [['To Do', 39], ['In Progress', 22]], labels: ['video-kyc'] },
  { ref: 'kSanc', project: 'KYC', type: 'TASK', summary: 'Sanctions and PEP screening against the UN, OFAC and domestic lists', priority: 'CRITICAL', reporter: 'varun', assignee: 'varun', parent: 'kEpic', due: -4, estimate: 20, createdDaysAgo: 35, path: [['To Do', 34], ['In Progress', 20]], labels: ['aml'] },
  { ref: 'kStr', project: 'KYC', type: 'STORY', summary: 'Suspicious transaction report (STR) generation for FIU-IND', priority: 'HIGH', reporter: 'ritu', assignee: 'ishaan', parent: 'kEpic', due: 28, createdDaysAgo: 25, path: [['To Do', 24]], labels: ['aml', 'reporting'] },
  { ref: 'kRefresh', project: 'KYC', type: 'TASK', summary: 'Periodic KYC refresh reminders (2, 8 and 10 year cycles by risk category)', priority: 'MEDIUM', reporter: 'ritu', assignee: 'nikhil', due: 32, createdDaysAgo: 15 },
  { ref: 'kFalse', project: 'KYC', type: 'BUG', summary: 'Too many false matches for common names in sanctions screening', priority: 'HIGH', reporter: 'varun', assignee: 'varun', due: 5, createdDaysAgo: 8, path: [['To Do', 8], ['In Progress', 3]], labels: ['aml'] },
  { ref: 'kLive', project: 'KYC', type: 'BUG', summary: 'Liveness check fails in low light on entry-level Android phones', priority: 'MEDIUM', reporter: 'ritika', assignee: 'ishaan', createdDaysAgo: 6, labels: ['video-kyc'] },
  { ref: 'kTest', project: 'KYC', type: 'TEST_TASK', summary: 'Test the screening engine with 1,000 known matches and non-matches', priority: 'HIGH', reporter: 'shalini', assignee: 'ritika', due: 10, createdDaysAgo: 9, path: [['To Do', 8]] },
  // ---- COLL
  { ref: 'cEpic', project: 'COLL', type: 'EPIC', summary: 'Field collections app for 350 agents', priority: 'MEDIUM', reporter: 'harpreet', assignee: 'gaurav', due: 70, createdDaysAgo: 32, path: [['To Do', 31], ['In Progress', 28]], labels: ['mobile'] },
  { ref: 'cRoute', project: 'COLL', type: 'STORY', summary: 'Daily route plan sorted by pin code and promise-to-pay date', priority: 'HIGH', reporter: 'harpreet', assignee: 'tanvi', parent: 'cEpic', due: 13, createdDaysAgo: 28, path: [['To Do', 27], ['In Progress', 14]], labels: ['routing'] },
  { ref: 'cUpi', project: 'COLL', type: 'TASK', summary: 'Generate a UPI payment link or QR code for the customer at the doorstep', priority: 'HIGH', reporter: 'harpreet', assignee: 'nikhil', parent: 'cEpic', due: 18, createdDaysAgo: 20, path: [['To Do', 19], ['In Progress', 9]], labels: ['payments'] },
  { ref: 'cOffline', project: 'COLL', type: 'STORY', summary: 'Work offline in low connectivity areas and sync later', priority: 'MEDIUM', reporter: 'gaurav', assignee: 'tanvi', parent: 'cEpic', due: 30, createdDaysAgo: 18, path: [['To Do', 17]], labels: ['offline'] },
  { ref: 'cGps', project: 'COLL', type: 'BUG', summary: 'Check-in location is wrong when GPS accuracy is above 100 metres', priority: 'MEDIUM', reporter: 'ritika', assignee: 'tanvi', due: 4, createdDaysAgo: 5, path: [['To Do', 5]], labels: ['location'] },
  { ref: 'cReceipt', project: 'COLL', type: 'TASK', summary: 'Print or SMS a collection receipt in the customer language', priority: 'LOW', reporter: 'harpreet', assignee: 'nikhil', createdDaysAgo: 10 },
  { ref: 'cUat', project: 'COLL', type: 'TEST_TASK', summary: 'Field pilot with 20 agents in the Pune region', priority: 'MEDIUM', reporter: 'harpreet', assignee: 'ritika', due: 35, createdDaysAgo: 3 },
  // ---- RBI
  { ref: 'rEpic', project: 'RBI', type: 'EPIC', summary: 'Close the open findings from the RBI inspection', priority: 'HIGH', reporter: 'ritu', assignee: 'ritu', due: 22, createdDaysAgo: 38, path: [['To Do', 37], ['In Progress', 35]], labels: ['rbi'] },
  { ref: 'rLocal', project: 'RBI', type: 'TASK', summary: 'Confirm that all payment data is stored only in India', priority: 'CRITICAL', reporter: 'ritu', assignee: 'nikhil', parent: 'rEpic', due: -6, createdDaysAgo: 34, path: [['To Do', 33], ['In Progress', 20], ['In Review', 8]], labels: ['data-localisation'] },
  { ref: 'rLogs', project: 'RBI', type: 'TASK', summary: 'Immutable audit logs for admin access to customer data', priority: 'HIGH', reporter: 'ritu', assignee: 'varun', parent: 'rEpic', due: 8, estimate: 16, createdDaysAgo: 30, path: [['To Do', 29], ['In Progress', 14]], labels: ['audit'] },
  { ref: 'rAccess', project: 'RBI', type: 'TASK', summary: 'Quarterly user access review and removal of dormant accounts', priority: 'MEDIUM', reporter: 'ritu', assignee: 'varun', parent: 'rEpic', estimate: 8, createdDaysAgo: 36, path: doneAfter(36), labels: ['access'] },
  { ref: 'rDr', project: 'RBI', type: 'TEST_TASK', summary: 'Disaster recovery drill: restore the loan database within the 4 hour RTO', priority: 'HIGH', reporter: 'ritu', assignee: 'nikhil', due: 15, createdDaysAgo: 12, path: [['To Do', 11]], labels: ['dr'] },
  { ref: 'rPolicy', project: 'RBI', type: 'TASK', summary: 'Update the IT policy and the cyber crisis management plan', priority: 'MEDIUM', reporter: 'ritu', assignee: 'ritu', due: 18, createdDaysAgo: 14, path: [['To Do', 13], ['In Progress', 6]], labels: ['policy'] },
  { ref: 'rVapt', project: 'RBI', type: 'TASK', summary: 'Close the 7 high findings from the latest VAPT report', priority: 'CRITICAL', reporter: 'varun', assignee: 'varun', due: 3, createdDaysAgo: 16, path: [['To Do', 15], ['In Progress', 9]], labels: ['security'] },
];

const comments: CommentDef[] = [
  { issue: 'lBureau', author: 'nikhil', body: 'CIBIL integration works in UAT. Experian is waiting for the production IP whitelisting.', daysAgo: 7 },
  { issue: 'lBureau', author: 'gaurav', body: 'Moving to review. Please add retries with a circuit breaker.', daysAgo: 5 },
  { issue: 'lRules', author: 'tanvi', body: 'Rule engine supports versioning. Working on the screen for the credit team.', daysAgo: 6 },
  { issue: 'lRules', author: 'harpreet', body: 'Credit wants to simulate a rule change on last month\'s applications before publishing.', daysAgo: 4 },
  { issue: 'lMandate', author: 'nikhil', body: 'Sponsor bank sandbox is working. Production onboarding takes about 2 weeks.', daysAgo: 6 },
  { issue: 'lEmi', author: 'ritika', body: 'Reproduced with three loan amounts. Sheet attached.', daysAgo: 8 },
  { issue: 'lEmi', author: 'tanvi', body: 'The last instalment is calculated before rounding the others. Fixing.', daysAgo: 5 },
  { issue: 'lDup', author: 'ritika', body: 'Two applications were created 400 ms apart in the test.', daysAgo: 3 },
  { issue: 'lDup', author: 'nikhil', body: 'Adding a unique index on PAN for open applications.', daysAgo: 1 },
  { issue: 'lSec', author: 'shalini', body: 'External vendor starts on Monday. Please freeze the API contract until Friday.', daysAgo: 3 },
  { issue: 'kVideo', author: 'ishaan', body: 'Liveness model hits 96 percent in good light. Working on low-light cases.', daysAgo: 9 },
  { issue: 'kSanc', author: 'varun', body: 'List ingestion is automated daily. Fuzzy matching thresholds need calibration.', daysAgo: 11 },
  { issue: 'kSanc', author: 'ritu', body: 'This is overdue and RBI will ask about it. Can we get a plan today?', daysAgo: 4 },
  { issue: 'kFalse', author: 'varun', body: 'Added a secondary match on date of birth and father\'s name.', daysAgo: 2 },
  { issue: 'cRoute', author: 'tanvi', body: 'Route sorting is done. Using Google Maps distance matrix for ordering.', daysAgo: 6 },
  { issue: 'cUpi', author: 'nikhil', body: 'Dynamic QR works. Settlement reports will come from the gateway.', daysAgo: 4 },
  { issue: 'rLocal', author: 'nikhil', body: 'One analytics bucket was in Singapore. Moved to Mumbai and verified.', daysAgo: 10 },
  { issue: 'rLocal', author: 'ritu', body: 'Please attach the cloud provider confirmation for the audit file.', daysAgo: 7 },
  { issue: 'rVapt', author: 'varun', body: '4 of 7 findings fixed. Remaining 3 depend on a library upgrade.', daysAgo: 2 },
  { issue: 'rDr', author: 'nikhil', body: 'Drill scheduled for Saturday night. Business has been informed.', daysAgo: 3 },
];

export const dataset: OrgDataset = {
  name: 'Gangotri Finserv Ltd',
  slug: 'gangotri-finserv',
  domain: 'gangotrifinserv.example',
  adminKey: 'amit',
  departments: [
    { name: 'Technology', description: 'Engineering, QA and infrastructure' },
    { name: 'Lending Products', description: 'Product management for loans' },
    { name: 'Risk & Compliance', description: 'Credit risk, AML and regulatory compliance' },
    { name: 'Data & Analytics', description: 'Data engineering and reporting' },
  ],
  users,
  teams,
  projects,
  issues,
  comments,
};
