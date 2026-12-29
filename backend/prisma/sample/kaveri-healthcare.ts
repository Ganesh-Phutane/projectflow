import { Priority, ProjectCategory, ProjectStatus, ProjectVisibility, Role } from '@prisma/client';
import { CommentDef, doneAfter, IssueDef, OrgDataset, ProjectDef, TeamDef, UserDef } from './engine';

/** Kaveri Healthcare: a Bengaluru multi-speciality hospital group (patient portal, lab, pharmacy, tele-health). */
const users: UserDef[] = [
  { key: 'ramesh', name: 'Ramesh Hegde', email: 'ramesh.hegde', role: Role.ORG_ADMIN, designation: 'Chief Information Officer', department: 'Information Technology', lastSeenDaysAgo: 0 },
  { key: 'lakshmi', name: 'Lakshmi Narayanan', email: 'lakshmi.narayanan', role: Role.PROJECT_MANAGER, designation: 'Senior Project Manager', department: 'Information Technology', lastSeenDaysAgo: 0 },
  { key: 'shruti', name: 'Shruti Bhat', email: 'shruti.bhat', role: Role.PROJECT_MANAGER, designation: 'Clinical Informatics Manager', department: 'Clinical Informatics', lastSeenDaysAgo: 1 },
  { key: 'manjunath', name: 'Manjunath Gowda', email: 'manjunath.gowda', role: Role.TEAM_LEAD, designation: 'Technical Lead', department: 'Information Technology', lastSeenDaysAgo: 0 },
  { key: 'divya', name: 'Divya Rao', email: 'divya.rao', role: Role.TEAM_LEAD, designation: 'QA Lead', department: 'Quality & Compliance', lastSeenDaysAgo: 0 },
  { key: 'chetan', name: 'Chetan Shetty', email: 'chetan.shetty', role: Role.MEMBER, designation: 'Java Developer', department: 'Information Technology', lastSeenDaysAgo: 0 },
  { key: 'anusha', name: 'Anusha Krishnan', email: 'anusha.krishnan', role: Role.MEMBER, designation: 'Frontend Developer', department: 'Information Technology', lastSeenDaysAgo: 1 },
  { key: 'harish', name: 'Harish Murthy', email: 'harish.murthy', role: Role.MEMBER, designation: 'Integration Engineer (HL7 / FHIR)', department: 'Clinical Informatics', lastSeenDaysAgo: 0 },
  { key: 'bhavana', name: 'Bhavana Kamath', email: 'bhavana.kamath', role: Role.MEMBER, designation: 'QA Analyst', department: 'Quality & Compliance', lastSeenDaysAgo: 0 },
  { key: 'yashwanth', name: 'Yashwanth Naik', email: 'yashwanth.naik', role: Role.MEMBER, designation: 'DevOps Engineer', department: 'Information Technology', lastSeenDaysAgo: 2 },
  { key: 'sunita', name: 'Dr. Sunita Prabhu', email: 'sunita.prabhu', role: Role.VIEWER, designation: 'Medical Director', department: 'Hospital Operations', lastSeenDaysAgo: 3 },
];

const teams: TeamDef[] = [
  { name: 'Digital Health Engineering', description: 'Patient-facing apps and portals', department: 'Information Technology', lead: 'manjunath', members: ['chetan', 'anusha', 'yashwanth'] },
  { name: 'Clinical Integrations', description: 'HL7 / FHIR interfaces to lab analysers and hospital systems', department: 'Clinical Informatics', lead: 'shruti', members: ['harish', 'chetan'] },
  { name: 'Quality & Compliance Testing', description: 'Validation, NABH and data-protection testing', department: 'Quality & Compliance', lead: 'divya', members: ['bhavana'] },
];

const projects: ProjectDef[] = [
  { key: 'PPORT', name: 'Patient Portal and Mobile App', description: 'Book appointments, download reports, pay bills with UPI and link ABHA health IDs.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.HIGH, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.ORGANIZATION, startOffset: -70, endOffset: 45, manager: 'lakshmi', reviewer: 'manjunath', members: ['lakshmi', 'manjunath', 'chetan', 'anusha', 'bhavana', 'divya', 'sunita'] },
  { key: 'LIS', name: 'Laboratory Information System', description: 'Sample tracking, analyser interfaces, critical-value alerts and NABL-compliant reports.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.HIGH, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.PRIVATE, startOffset: -95, endOffset: 25, manager: 'shruti', reviewer: 'manjunath', members: ['shruti', 'manjunath', 'harish', 'chetan', 'divya', 'bhavana'] },
  { key: 'PHARM', name: 'Pharmacy Inventory and Billing', description: 'Batch and expiry tracking, GST billing, drug-interaction alerts and automatic reordering.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.MEDIUM, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.PRIVATE, startOffset: -45, endOffset: 70, manager: 'lakshmi', reviewer: 'manjunath', members: ['lakshmi', 'manjunath', 'chetan', 'harish', 'bhavana', 'yashwanth'] },
  { key: 'TELE', name: 'Telemedicine Platform', description: 'Video consultations with e-prescriptions, planned for the next quarter.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.MEDIUM, status: ProjectStatus.PLANNING, visibility: ProjectVisibility.ORGANIZATION, startOffset: -10, endOffset: 150, manager: 'shruti', reviewer: 'manjunath', members: ['shruti', 'manjunath', 'anusha', 'yashwanth', 'sunita'] },
];

const issues: IssueDef[] = [
  // ---- PPORT
  { ref: 'pEpic', project: 'PPORT', type: 'EPIC', summary: 'Patient portal 2.0', description: 'One app for appointments, reports, payments and health records.', priority: 'HIGH', reporter: 'lakshmi', assignee: 'manjunath', due: 40, createdDaysAgo: 66, path: [['To Do', 65], ['In Progress', 60]], labels: ['portal'] },
  { ref: 'pBook', project: 'PPORT', type: 'STORY', summary: 'Book, reschedule and cancel appointments by doctor and speciality', priority: 'HIGH', reporter: 'manjunath', assignee: 'anusha', parent: 'pEpic', due: 5, createdDaysAgo: 50, path: [['To Do', 49], ['In Progress', 35], ['In Review', 3]], labels: ['appointments'] },
  { ref: 'pOtp', project: 'PPORT', type: 'TASK', summary: 'Login with mobile number and OTP', priority: 'HIGH', reporter: 'manjunath', assignee: 'chetan', parent: 'pEpic', estimate: 10, createdDaysAgo: 62, path: doneAfter(62), labels: ['security', 'login'] },
  { ref: 'pRep', project: 'PPORT', type: 'STORY', summary: 'Download lab and radiology reports as PDF', priority: 'HIGH', reporter: 'lakshmi', assignee: 'chetan', parent: 'pEpic', due: -4, createdDaysAgo: 40, path: [['To Do', 39], ['In Progress', 26], ['Testing', 5]], labels: ['reports'] },
  { ref: 'pUpi', project: 'PPORT', type: 'TASK', summary: 'Pay hospital bills with UPI and cards through Razorpay', priority: 'CRITICAL', reporter: 'lakshmi', assignee: 'chetan', parent: 'pEpic', due: 8, estimate: 18, createdDaysAgo: 28, path: [['To Do', 27], ['In Progress', 10]], labels: ['payments'] },
  { ref: 'pAbha', project: 'PPORT', type: 'TASK', summary: 'Link and verify the ABHA health ID (Ayushman Bharat Digital Mission)', priority: 'MEDIUM', reporter: 'shruti', assignee: 'chetan', parent: 'pEpic', due: 20, createdDaysAgo: 18, path: [['To Do', 17]], labels: ['abdm', 'compliance'] },
  { ref: 'pDpdp', project: 'PPORT', type: 'TASK', summary: 'Consent screens for personal health data as per the DPDP Act', priority: 'HIGH', reporter: 'divya', assignee: 'anusha', due: 12, createdDaysAgo: 15, path: [['To Do', 14], ['In Progress', 6]], labels: ['compliance'] },
  { ref: 'pFont', project: 'PPORT', type: 'BUG', summary: 'Kannada text overlaps on the doctor profile card', priority: 'LOW', reporter: 'bhavana', assignee: 'anusha', createdDaysAgo: 8, labels: ['localisation'] },
  { ref: 'pSlot', project: 'PPORT', type: 'BUG', summary: 'The same appointment slot can be booked by two patients', description: 'Two patients booked Dr. Rao 10:30 on the same day within a few seconds of each other.', priority: 'CRITICAL', reporter: 'bhavana', assignee: 'chetan', due: 1, createdDaysAgo: 4, path: [['To Do', 4], ['In Progress', 2]], labels: ['appointments', 'concurrency'] },
  { ref: 'pUat', project: 'PPORT', type: 'TEST_TASK', summary: 'UAT with front-desk staff and 20 volunteer patients', priority: 'HIGH', reporter: 'lakshmi', assignee: 'divya', due: 15, createdDaysAgo: 5, path: [['To Do', 4]], labels: ['uat'] },
  { ref: 'pLang', project: 'PPORT', type: 'ENHANCEMENT', summary: 'Voice-assisted navigation for senior citizens', priority: 'LOW', reporter: 'sunita', createdDaysAgo: 11, labels: ['accessibility'] },
  { ref: 'pA11y', project: 'PPORT', type: 'TASK', summary: 'Accessibility audit against WCAG 2.2 AA and fixes', priority: 'MEDIUM', reporter: 'divya', assignee: 'anusha', due: 25, createdDaysAgo: 9, labels: ['accessibility'] },
  // ---- LIS
  { ref: 'lEpic', project: 'LIS', type: 'EPIC', summary: 'Automated sample-to-report workflow', priority: 'HIGH', reporter: 'shruti', assignee: 'manjunath', due: 20, createdDaysAgo: 90, path: [['To Do', 89], ['In Progress', 85]], labels: ['lab'] },
  { ref: 'lHl7', project: 'LIS', type: 'STORY', summary: 'HL7 interface for the Roche cobas and Sysmex analysers', priority: 'HIGH', reporter: 'shruti', assignee: 'harish', parent: 'lEpic', due: -5, estimate: 30, createdDaysAgo: 70, path: [['To Do', 69], ['In Progress', 55], ['In Review', 9], ['Testing', 4]], labels: ['hl7', 'integration'] },
  { ref: 'lBarcode', project: 'LIS', type: 'TASK', summary: 'Barcode sample labels with patient name, UHID and test codes', priority: 'MEDIUM', reporter: 'shruti', assignee: 'chetan', parent: 'lEpic', estimate: 8, createdDaysAgo: 80, path: doneAfter(80), labels: ['printing'] },
  { ref: 'lCrit', project: 'LIS', type: 'TASK', summary: 'Critical value alerts by SMS and on screen for the treating doctor', priority: 'CRITICAL', reporter: 'shruti', assignee: 'harish', parent: 'lEpic', due: 6, estimate: 14, createdDaysAgo: 30, path: [['To Do', 29], ['In Progress', 12]], labels: ['patient-safety'] },
  { ref: 'lNabl', project: 'LIS', type: 'TASK', summary: 'NABL-compliant report format with reference ranges and method', priority: 'HIGH', reporter: 'divya', assignee: 'chetan', parent: 'lEpic', due: 14, createdDaysAgo: 25, path: [['To Do', 24], ['In Progress', 9]], labels: ['compliance'] },
  { ref: 'lRange', project: 'LIS', type: 'BUG', summary: 'Haemoglobin reference range is wrong for children under 12', priority: 'CRITICAL', reporter: 'bhavana', assignee: 'chetan', due: -1, createdDaysAgo: 6, path: [['To Do', 6], ['In Progress', 5], ['In Review', 1]], labels: ['patient-safety'] },
  { ref: 'lDup', project: 'LIS', type: 'BUG', summary: 'Duplicate results are posted when the analyser resends a message', priority: 'HIGH', reporter: 'harish', assignee: 'harish', due: 3, createdDaysAgo: 5, path: [['To Do', 5], ['In Progress', 2]], labels: ['hl7'] },
  { ref: 'lVal', project: 'LIS', type: 'TEST_TASK', summary: 'Analyser interface validation with 200 patient samples', priority: 'HIGH', reporter: 'divya', assignee: 'bhavana', due: 9, estimate: 24, createdDaysAgo: 12, path: [['To Do', 11], ['In Progress', 4]], labels: ['validation'] },
  { ref: 'lAudit', project: 'LIS', type: 'ENHANCEMENT', summary: 'Audit trail for result edits (who changed what and why)', priority: 'MEDIUM', reporter: 'divya', createdDaysAgo: 16, labels: ['compliance'] },
  { ref: 'lBackup', project: 'LIS', type: 'TASK', summary: 'Disaster recovery drill for the LIS database', priority: 'MEDIUM', reporter: 'shruti', assignee: 'manjunath', due: 30, createdDaysAgo: 7 },
  // ---- PHARM
  { ref: 'phEpic', project: 'PHARM', type: 'EPIC', summary: 'Batch-level pharmacy inventory', priority: 'MEDIUM', reporter: 'lakshmi', assignee: 'manjunath', due: 60, createdDaysAgo: 42, path: [['To Do', 41], ['In Progress', 35]], labels: ['pharmacy'] },
  { ref: 'phBatch', project: 'PHARM', type: 'STORY', summary: 'Track batch numbers and expiry dates at goods receipt', priority: 'HIGH', reporter: 'lakshmi', assignee: 'chetan', parent: 'phEpic', due: 7, createdDaysAgo: 38, path: [['To Do', 37], ['In Progress', 24], ['In Review', 2]], labels: ['inventory'] },
  { ref: 'phExp', project: 'PHARM', type: 'TASK', summary: 'Near-expiry report and alerts 90, 60 and 30 days before expiry', priority: 'MEDIUM', reporter: 'lakshmi', assignee: 'chetan', parent: 'phEpic', due: 18, createdDaysAgo: 20, path: [['To Do', 19]], labels: ['inventory'] },
  { ref: 'phGst', project: 'PHARM', type: 'TASK', summary: 'GST invoice with HSN codes and 5 / 12 / 18 percent slabs', priority: 'HIGH', reporter: 'lakshmi', assignee: 'chetan', estimate: 12, createdDaysAgo: 40, path: doneAfter(40), labels: ['gst'] },
  { ref: 'phDdi', project: 'PHARM', type: 'STORY', summary: 'Drug-drug interaction and allergy warnings at dispensing', priority: 'CRITICAL', reporter: 'shruti', assignee: 'harish', parent: 'phEpic', due: 30, estimate: 28, createdDaysAgo: 22, path: [['To Do', 21], ['In Progress', 8]], labels: ['patient-safety'] },
  { ref: 'phRound', project: 'PHARM', type: 'BUG', summary: 'Bill total is off by one paisa for strips sold in loose tablets', priority: 'MEDIUM', reporter: 'bhavana', assignee: 'chetan', due: -3, createdDaysAgo: 10, path: [['To Do', 10], ['In Progress', 7]], labels: ['billing'] },
  { ref: 'phReorder', project: 'PHARM', type: 'ENHANCEMENT', summary: 'Automatic reorder suggestions based on 30 day consumption', priority: 'LOW', reporter: 'lakshmi', createdDaysAgo: 13, labels: ['inventory'] },
  { ref: 'phHis', project: 'PHARM', type: 'TASK', summary: 'Sync prescriptions from the hospital information system', priority: 'HIGH', reporter: 'lakshmi', assignee: 'harish', due: 24, createdDaysAgo: 9, path: [['To Do', 8]], labels: ['integration'] },
  { ref: 'phTest', project: 'PHARM', type: 'TEST_TASK', summary: 'Test scenarios for returns, credit notes and expired stock write-off', priority: 'MEDIUM', reporter: 'divya', assignee: 'bhavana', due: 16, createdDaysAgo: 6 },
  // ---- TELE
  { ref: 'tEpic', project: 'TELE', type: 'EPIC', summary: 'Video consultation with e-prescription', priority: 'MEDIUM', reporter: 'shruti', assignee: 'manjunath', createdDaysAgo: 9, path: [['To Do', 8]], labels: ['telemedicine'] },
  { ref: 'tVendor', project: 'TELE', type: 'TASK', summary: 'Evaluate video SDKs (Twilio, Agora, Jitsi) for low-bandwidth rural networks', priority: 'HIGH', reporter: 'shruti', assignee: 'yashwanth', parent: 'tEpic', due: 10, createdDaysAgo: 8, path: [['To Do', 7], ['In Progress', 3]], labels: ['research'] },
  { ref: 'tGuide', project: 'TELE', type: 'TASK', summary: 'Review the Telemedicine Practice Guidelines (2020) and consent requirements', priority: 'MEDIUM', reporter: 'shruti', assignee: 'shruti', due: 14, createdDaysAgo: 7, labels: ['compliance'] },
  { ref: 'tUx', project: 'TELE', type: 'TASK', summary: 'Wireframes for the waiting room and consultation screen', priority: 'MEDIUM', reporter: 'shruti', assignee: 'anusha', due: 20, createdDaysAgo: 5 },
  { ref: 'tRx', project: 'TELE', type: 'STORY', summary: 'Doctor writes an e-prescription with digital signature', priority: 'MEDIUM', reporter: 'shruti', parent: 'tEpic', createdDaysAgo: 4 },
  { ref: 'tPilot', project: 'TELE', type: 'ENHANCEMENT', summary: 'Pilot with the cardiology follow-up clinic', priority: 'LOW', reporter: 'sunita', createdDaysAgo: 3 },
];

const comments: CommentDef[] = [
  { issue: 'pBook', author: 'anusha', body: 'Doctor-wise availability calendar is done. Reschedule rules still to add.', daysAgo: 8 },
  { issue: 'pBook', author: 'manjunath', body: 'Good progress. Please make sure cancelled slots are released immediately.', daysAgo: 3 },
  { issue: 'pRep', author: 'chetan', body: 'Reports are fetched from the LIS API. Radiology images will follow in the next story.', daysAgo: 10 },
  { issue: 'pRep', author: 'bhavana', body: 'PDF opens fine on mobile, but the logo is blurry at 100 percent zoom.', daysAgo: 4 },
  { issue: 'pUpi', author: 'chetan', body: 'Razorpay test mode works. Waiting for the live merchant account from finance.', daysAgo: 5 },
  { issue: 'pSlot', author: 'bhavana', body: 'Reproduced with two browsers and a 1 second gap. Needs a database level lock.', daysAgo: 3 },
  { issue: 'pSlot', author: 'chetan', body: 'Adding a unique constraint on doctor, date and slot. Deploying to staging today.', daysAgo: 1 },
  { issue: 'pDpdp', author: 'divya', body: 'Legal has approved the consent wording in English. Hindi and Kannada versions pending.', daysAgo: 4 },
  { issue: 'lHl7', author: 'harish', body: 'cobas is connected. Sysmex sends results in a different segment order, handled with a mapping.', daysAgo: 14 },
  { issue: 'lHl7', author: 'divya', body: 'Validation found 3 mismatches in the units for platelet counts.', daysAgo: 4 },
  { issue: 'lRange', author: 'bhavana', body: 'Child ranges are using the adult table. Verified with the pathologist.', daysAgo: 5 },
  { issue: 'lRange', author: 'shruti', body: 'Patient safety issue, please prioritise and notify the lab head once fixed.', daysAgo: 5 },
  { issue: 'lRange', author: 'chetan', body: 'Fix is in review with new unit tests for all age bands.', daysAgo: 1 },
  { issue: 'lCrit', author: 'harish', body: 'SMS gateway is integrated. Working on escalation if the doctor does not acknowledge in 15 minutes.', daysAgo: 6 },
  { issue: 'lDup', author: 'harish', body: 'Message control ID is now used to ignore resent messages.', daysAgo: 1 },
  { issue: 'phBatch', author: 'chetan', body: 'Batch capture and FEFO picking are done. Ready for review.', daysAgo: 3 },
  { issue: 'phDdi', author: 'harish', body: 'Using the licensed drug database. Allergy checks are next.', daysAgo: 7 },
  { issue: 'phDdi', author: 'shruti', body: 'Please involve the chief pharmacist in the severity grading.', daysAgo: 6 },
  { issue: 'phRound', author: 'bhavana', body: 'Seen on loose tablet sales at 3 rupees per tablet and quantity 7.', daysAgo: 9 },
  { issue: 'tVendor', author: 'yashwanth', body: 'Jitsi self-hosted has the lowest cost but needs a TURN server for rural networks.', daysAgo: 2 },
];

export const dataset: OrgDataset = {
  name: 'Kaveri Healthcare Services',
  slug: 'kaveri-healthcare',
  domain: 'kaverihealth.example',
  adminKey: 'ramesh',
  departments: [
    { name: 'Information Technology', description: 'Hospital applications and infrastructure' },
    { name: 'Clinical Informatics', description: 'Clinical systems and standards (HL7, FHIR, ABDM)' },
    { name: 'Quality & Compliance', description: 'NABH, NABL and data-protection compliance' },
    { name: 'Hospital Operations', description: 'Medical administration and patient services' },
  ],
  users,
  teams,
  projects,
  issues,
  comments,
};
