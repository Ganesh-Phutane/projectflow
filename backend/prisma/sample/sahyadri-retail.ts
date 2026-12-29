import { Priority, ProjectCategory, ProjectStatus, ProjectVisibility, Role } from '@prisma/client';
import { CommentDef, IssueDef, OrgDataset, ProjectDef, TeamDef, UserDef } from './engine';

/** Sahyadri Retail: a Pune-based omnichannel retail chain (stores, mobile app, warehouses, festive sales). */
const users: UserDef[] = [
  { key: 'sandeep', name: 'Sandeep Kulkarni', email: 'sandeep.kulkarni', role: Role.ORG_ADMIN, designation: 'Chief Technology Officer', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'madhuri', name: 'Madhuri Joshi', email: 'madhuri.joshi', role: Role.PROJECT_MANAGER, designation: 'Programme Manager', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'nitin', name: 'Nitin Patil', email: 'nitin.patil', role: Role.PROJECT_MANAGER, designation: 'E-commerce Product Manager', department: 'E-commerce', lastSeenDaysAgo: 1 },
  { key: 'swati', name: 'Swati Deshmukh', email: 'swati.deshmukh', role: Role.TEAM_LEAD, designation: 'Android Team Lead', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'omkar', name: 'Omkar Bhosale', email: 'omkar.bhosale', role: Role.TEAM_LEAD, designation: 'QA Lead', department: 'Quality', lastSeenDaysAgo: 0 },
  { key: 'tejas', name: 'Tejas Shinde', email: 'tejas.shinde', role: Role.MEMBER, designation: 'Backend Engineer', department: 'Technology', lastSeenDaysAgo: 0 },
  { key: 'rutuja', name: 'Rutuja Kamat', email: 'rutuja.kamat', role: Role.MEMBER, designation: 'Android Developer', department: 'Technology', lastSeenDaysAgo: 1 },
  { key: 'siddharth', name: 'Siddharth Rane', email: 'siddharth.rane', role: Role.MEMBER, designation: 'React Developer', department: 'E-commerce', lastSeenDaysAgo: 0 },
  { key: 'pallavi', name: 'Pallavi More', email: 'pallavi.more', role: Role.MEMBER, designation: 'QA Engineer', department: 'Quality', lastSeenDaysAgo: 0 },
  { key: 'aniket', name: 'Aniket Gaikwad', email: 'aniket.gaikwad', role: Role.MEMBER, designation: 'Warehouse Systems Analyst', department: 'Supply Chain', lastSeenDaysAgo: 2 },
  { key: 'vandana', name: 'Vandana Pawar', email: 'vandana.pawar', role: Role.VIEWER, designation: 'Head of Retail Operations', department: 'Operations', lastSeenDaysAgo: 4 },
];

const teams: TeamDef[] = [
  { name: 'Mobile Squad', description: 'Android and iOS customer app', department: 'Technology', lead: 'swati', members: ['rutuja', 'tejas'] },
  { name: 'Commerce Platform', description: 'Website, checkout and promotions engine', department: 'E-commerce', lead: 'nitin', members: ['siddharth', 'tejas'] },
  { name: 'Quality Engineering', description: 'Functional, performance and release testing', department: 'Quality', lead: 'omkar', members: ['pallavi'] },
];

const projects: ProjectDef[] = [
  { key: 'MAPP', name: 'Sahyadri Mobile App Revamp', description: 'Rebuild of the customer app for Android and iOS: faster catalogue, UPI checkout, store pickup and loyalty points.', category: ProjectCategory.MOBILE, priority: Priority.HIGH, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.ORGANIZATION, startOffset: -60, endOffset: 50, manager: 'madhuri', reviewer: 'swati', members: ['madhuri', 'swati', 'rutuja', 'tejas', 'pallavi', 'omkar', 'vandana'] },
  { key: 'WMS', name: 'Warehouse Management System', description: 'Inbound, putaway, picking and dispatch for the Bhiwandi and Pune warehouses with barcode scanning.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.HIGH, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.PRIVATE, startOffset: -80, endOffset: 20, manager: 'madhuri', reviewer: 'swati', members: ['madhuri', 'swati', 'tejas', 'aniket', 'omkar', 'pallavi'] },
  { key: 'FEST', name: 'Diwali Festive Sale Website', description: 'Campaign microsite, deal engine and high-traffic checkout for the Diwali sale.', category: ProjectCategory.WEBSITE, priority: Priority.CRITICAL, status: ProjectStatus.ACTIVE, visibility: ProjectVisibility.ORGANIZATION, startOffset: -30, endOffset: 12, manager: 'nitin', reviewer: 'omkar', members: ['nitin', 'siddharth', 'tejas', 'pallavi', 'omkar', 'vandana'] },
  { key: 'GSTI', name: 'GST e-Invoicing Integration', description: 'Generate IRN and QR codes for B2B invoices through the GST portal. On hold until the vendor API credentials arrive.', category: ProjectCategory.SOFTWARE_DEVELOPMENT, priority: Priority.HIGH, status: ProjectStatus.ON_HOLD, visibility: ProjectVisibility.PRIVATE, startOffset: -40, endOffset: 60, manager: 'nitin', reviewer: 'swati', members: ['nitin', 'swati', 'tejas', 'aniket'] },
];

const issues: IssueDef[] = [
  // ---- MAPP
  { ref: 'mEpic', project: 'MAPP', type: 'EPIC', summary: 'Customer app v3: faster catalogue, UPI checkout and loyalty', priority: 'HIGH', reporter: 'madhuri', assignee: 'swati', due: 45, createdDaysAgo: 58, path: [['To Do', 57], ['In Progress', 54]], labels: ['mobile'] },
  { ref: 'mCat', project: 'MAPP', type: 'STORY', summary: 'Catalogue loads in under 2 seconds on 4G with infinite scroll', priority: 'HIGH', reporter: 'swati', assignee: 'rutuja', parent: 'mEpic', due: 6, createdDaysAgo: 40, path: [['To Do', 39], ['In Progress', 25], ['In Review', 2]], labels: ['performance'] },
  { ref: 'mUpi', project: 'MAPP', type: 'STORY', summary: 'Pay with any UPI app (PhonePe, Google Pay, Paytm, BHIM)', description: 'Use the UPI intent flow, handle the pending state and show a clear failure message with a retry.', priority: 'CRITICAL', reporter: 'madhuri', assignee: 'tejas', parent: 'mEpic', due: -3, estimate: 20, createdDaysAgo: 35, path: [['To Do', 34], ['In Progress', 22], ['Testing', 4]], labels: ['payments'] },
  { ref: 'mPick', project: 'MAPP', type: 'TASK', summary: 'Store pickup: choose a store and a time slot', priority: 'MEDIUM', reporter: 'swati', assignee: 'rutuja', parent: 'mEpic', due: 14, estimate: 12, createdDaysAgo: 20, path: [['To Do', 19], ['In Progress', 7]], labels: ['pickup'] },
  { ref: 'mLoyal', project: 'MAPP', type: 'TASK', summary: 'Show loyalty points balance and expiry on the profile screen', priority: 'MEDIUM', reporter: 'madhuri', assignee: 'rutuja', parent: 'mEpic', due: 21, createdDaysAgo: 12, path: [['To Do', 11]], labels: ['loyalty'] },
  { ref: 'mCrash', project: 'MAPP', type: 'BUG', summary: 'App crashes on Android 9 when opening the cart with more than 20 items', description: 'Steps: add 21 items, open cart.\nActual: crash (OutOfMemoryError).\nDevices: Redmi 6, Samsung J7.', priority: 'CRITICAL', reporter: 'pallavi', assignee: 'rutuja', due: 1, createdDaysAgo: 5, path: [['To Do', 5], ['In Progress', 3]], labels: ['crash', 'android'] },
  { ref: 'mHindi', project: 'MAPP', type: 'BUG', summary: 'Marathi product names are cut off in the search results', priority: 'MEDIUM', reporter: 'pallavi', assignee: 'rutuja', createdDaysAgo: 7, labels: ['localisation'] },
  { ref: 'mPush', project: 'MAPP', type: 'ENHANCEMENT', summary: 'Personalised push notifications for abandoned carts', priority: 'LOW', reporter: 'madhuri', createdDaysAgo: 9, labels: ['engagement'] },
  { ref: 'mUat', project: 'MAPP', type: 'TEST_TASK', summary: 'Regression test on 12 popular Android devices before the beta release', priority: 'HIGH', reporter: 'omkar', assignee: 'pallavi', due: 9, estimate: 16, createdDaysAgo: 8, path: [['To Do', 7]], labels: ['android'] },
  { ref: 'mDesign', project: 'MAPP', type: 'TASK', summary: 'Finalise the new design system and component library', priority: 'MEDIUM', reporter: 'madhuri', assignee: 'swati', estimate: 14, createdDaysAgo: 55, path: [['To Do', 54], ['In Progress', 50], ['In Review', 44], ['Done', 40]], labels: ['design'] },
  { ref: 'mAnalytics', project: 'MAPP', type: 'TASK', summary: 'Integrate Firebase Analytics events for the purchase funnel', priority: 'LOW', reporter: 'madhuri', assignee: 'tejas', due: 30, createdDaysAgo: 6 },
  { ref: 'mPlay', project: 'MAPP', type: 'TASK', summary: 'Prepare Play Store listing and the staged rollout plan', priority: 'LOW', reporter: 'madhuri', assignee: 'madhuri', due: 40, createdDaysAgo: 4 },
  // ---- WMS
  { ref: 'wEpic', project: 'WMS', type: 'EPIC', summary: 'Barcode-driven inbound and outbound flow', priority: 'HIGH', reporter: 'madhuri', assignee: 'swati', due: 15, createdDaysAgo: 75, path: [['To Do', 74], ['In Progress', 70]], labels: ['warehouse'] },
  { ref: 'wGrn', project: 'WMS', type: 'STORY', summary: 'Goods receipt (GRN) against purchase orders with quantity variance alerts', priority: 'HIGH', reporter: 'aniket', assignee: 'tejas', parent: 'wEpic', due: -6, createdDaysAgo: 60, path: [['To Do', 59], ['In Progress', 45], ['In Review', 10], ['Testing', 5]], labels: ['inbound'] },
  { ref: 'wPick', project: 'WMS', type: 'STORY', summary: 'Wave picking with the shortest-path route inside the warehouse', priority: 'HIGH', reporter: 'swati', assignee: 'tejas', parent: 'wEpic', due: 10, estimate: 24, createdDaysAgo: 40, path: [['To Do', 39], ['In Progress', 20]], labels: ['outbound'] },
  { ref: 'wScan', project: 'WMS', type: 'TASK', summary: 'Handheld scanner app for Zebra TC21 devices', priority: 'MEDIUM', reporter: 'aniket', assignee: 'aniket', parent: 'wEpic', due: 12, createdDaysAgo: 30, path: [['To Do', 29], ['In Progress', 16]], labels: ['scanner'] },
  { ref: 'wBin', project: 'WMS', type: 'TASK', summary: 'Bin location master and putaway rules', priority: 'MEDIUM', reporter: 'aniket', assignee: 'tejas', parent: 'wEpic', estimate: 10, createdDaysAgo: 70, path: doneIn(70), labels: ['inbound'] },
  { ref: 'wMis', project: 'WMS', type: 'BUG', summary: 'Stock count mismatch after cycle count for items with multiple batches', priority: 'HIGH', reporter: 'aniket', assignee: 'tejas', due: -2, createdDaysAgo: 11, path: [['To Do', 11], ['In Progress', 6]], labels: ['inventory'] },
  { ref: 'wBar', project: 'WMS', type: 'BUG', summary: 'Barcode labels print too small on the 50 mm roll', priority: 'LOW', reporter: 'pallavi', assignee: 'aniket', createdDaysAgo: 9, labels: ['printing'] },
  { ref: 'wUat', project: 'WMS', type: 'TEST_TASK', summary: 'UAT with the Bhiwandi warehouse supervisors', priority: 'HIGH', reporter: 'madhuri', assignee: 'omkar', due: 8, createdDaysAgo: 7, path: [['To Do', 6]], labels: ['uat'] },
  { ref: 'wRep', project: 'WMS', type: 'ENHANCEMENT', summary: 'Daily dispatch and pending orders dashboard for supervisors', priority: 'LOW', reporter: 'madhuri', createdDaysAgo: 14 },
  { ref: 'wInteg', project: 'WMS', type: 'TASK', summary: 'Sync stock levels with the e-commerce catalogue every 5 minutes', priority: 'HIGH', reporter: 'swati', assignee: 'tejas', due: 18, estimate: 12, createdDaysAgo: 10, path: [['To Do', 9]], labels: ['integration'] },
  // ---- FEST
  { ref: 'fEpic', project: 'FEST', type: 'EPIC', summary: 'Diwali sale readiness', priority: 'CRITICAL', reporter: 'nitin', assignee: 'nitin', due: 10, createdDaysAgo: 28, path: [['To Do', 27], ['In Progress', 25]], labels: ['campaign'] },
  { ref: 'fLand', project: 'FEST', type: 'STORY', summary: 'Campaign landing page with a live countdown and deal tiles', priority: 'HIGH', reporter: 'nitin', assignee: 'siddharth', parent: 'fEpic', due: 3, createdDaysAgo: 22, path: [['To Do', 21], ['In Progress', 12], ['In Review', 1]], labels: ['ui'] },
  { ref: 'fDeal', project: 'FEST', type: 'TASK', summary: 'Flash-deal engine with per-customer purchase limits', priority: 'CRITICAL', reporter: 'nitin', assignee: 'tejas', parent: 'fEpic', due: 4, estimate: 20, createdDaysAgo: 20, path: [['To Do', 19], ['In Progress', 10]], labels: ['promotions'] },
  { ref: 'fLoad', project: 'FEST', type: 'TEST_TASK', summary: 'Load test checkout for 5,000 concurrent users', priority: 'CRITICAL', reporter: 'omkar', assignee: 'pallavi', due: 6, estimate: 12, createdDaysAgo: 10, path: [['To Do', 9]], labels: ['performance'] },
  { ref: 'fCoupon', project: 'FEST', type: 'BUG', summary: 'Coupon FESTIVE20 applies twice when the cart is refreshed', priority: 'CRITICAL', reporter: 'pallavi', assignee: 'tejas', due: 0, createdDaysAgo: 3, path: [['To Do', 3], ['In Progress', 1]], labels: ['promotions', 'checkout'] },
  { ref: 'fCdn', project: 'FEST', type: 'TASK', summary: 'Put product images behind the CDN with WebP conversion', priority: 'HIGH', reporter: 'nitin', assignee: 'siddharth', parent: 'fEpic', estimate: 6, createdDaysAgo: 24, path: doneIn(24), labels: ['performance'] },
  { ref: 'fSms', project: 'FEST', type: 'TASK', summary: 'Order confirmation SMS in English, Hindi and Marathi', priority: 'MEDIUM', reporter: 'nitin', assignee: 'tejas', due: 7, createdDaysAgo: 8, path: [['To Do', 7]], labels: ['notifications'] },
  { ref: 'fEmi', project: 'FEST', type: 'ENHANCEMENT', summary: 'No-cost EMI badge on eligible products', priority: 'MEDIUM', reporter: 'nitin', assignee: 'siddharth', due: 9, createdDaysAgo: 6 },
  { ref: 'fCheck', project: 'FEST', type: 'TEST_TASK', summary: 'Cross-browser checkout test on Chrome, Edge and Safari mobile', priority: 'HIGH', reporter: 'omkar', assignee: 'pallavi', due: 5, createdDaysAgo: 5, path: [['To Do', 4]], labels: ['checkout'] },
  // ---- GSTI (on hold)
  { ref: 'gEpic', project: 'GSTI', type: 'EPIC', summary: 'IRN and QR code generation for B2B invoices', priority: 'HIGH', reporter: 'nitin', assignee: 'swati', createdDaysAgo: 38, path: [['To Do', 37]], labels: ['gst'] },
  { ref: 'gApi', project: 'GSTI', type: 'TASK', summary: 'Obtain GSP sandbox credentials and whitelist the server IP', priority: 'HIGH', reporter: 'nitin', assignee: 'nitin', parent: 'gEpic', due: -10, createdDaysAgo: 36, path: [['To Do', 35], ['In Progress', 30]], labels: ['gst', 'blocked'] },
  { ref: 'gMap', project: 'GSTI', type: 'TASK', summary: 'Map invoice fields to the e-invoice JSON schema (INV-01)', priority: 'MEDIUM', reporter: 'swati', assignee: 'tejas', parent: 'gEpic', estimate: 12, createdDaysAgo: 34, path: [['To Do', 33], ['In Progress', 28], ['In Review', 20]], labels: ['gst'] },
  { ref: 'gCancel', project: 'GSTI', type: 'STORY', summary: 'Cancel an IRN within the 24 hour window', priority: 'MEDIUM', reporter: 'nitin', assignee: 'tejas', parent: 'gEpic', createdDaysAgo: 30, labels: ['gst'] },
  { ref: 'gRecon', project: 'GSTI', type: 'TASK', summary: 'Monthly reconciliation of IRNs with GSTR-1', priority: 'LOW', reporter: 'aniket', createdDaysAgo: 25, labels: ['gst'] },
];

const comments: CommentDef[] = [
  { issue: 'mCat', author: 'rutuja', body: 'Catalogue renders in 1.6 s on 4G in our test. Ready for review.', daysAgo: 3 },
  { issue: 'mCat', author: 'swati', body: 'Please add a skeleton loader before we merge.', daysAgo: 2 },
  { issue: 'mUpi', author: 'tejas', body: 'The PhonePe callback sometimes arrives after the app is in the background. Handling the pending state.', daysAgo: 8 },
  { issue: 'mUpi', author: 'madhuri', body: 'This blocks the beta date. Can we have it in testing by Friday?', daysAgo: 5 },
  { issue: 'mUpi', author: 'pallavi', body: 'Tested Google Pay and BHIM. PhonePe still shows a blank screen on cancel.', daysAgo: 2 },
  { issue: 'mCrash', author: 'pallavi', body: 'Reproduced on Redmi 6. Heap dump attached.', daysAgo: 4 },
  { issue: 'mCrash', author: 'rutuja', body: 'Cart images are loaded at full size. Switching to thumbnails.', daysAgo: 2 },
  { issue: 'wGrn', author: 'tejas', body: 'Variance alert threshold is configurable per supplier now (default 2 percent).', daysAgo: 7 },
  { issue: 'wGrn', author: 'omkar', body: 'Two scenarios fail with partial deliveries, see the test sheet.', daysAgo: 4 },
  { issue: 'wMis', author: 'aniket', body: 'Seen on 14 SKUs at Bhiwandi after last Saturday\'s cycle count.', daysAgo: 9 },
  { issue: 'wMis', author: 'tejas', body: 'Batch quantities are summed before the variance is posted. Fix coming today.', daysAgo: 3 },
  { issue: 'wScan', author: 'aniket', body: 'Pilot with 5 pickers went well. Battery drain is a concern, checking.', daysAgo: 6 },
  { issue: 'fDeal', author: 'tejas', body: 'Redis counters are in place for stock-limited deals. Load testing next.', daysAgo: 4 },
  { issue: 'fDeal', author: 'nitin', body: 'Marketing wants a "only 5 left" label. Please expose the remaining count in the API.', daysAgo: 3 },
  { issue: 'fCoupon', author: 'pallavi', body: 'Happens when the cart page is refreshed during the apply request.', daysAgo: 2 },
  { issue: 'fCoupon', author: 'tejas', body: 'Making coupon application idempotent. Will push in an hour.', daysAgo: 1 },
  { issue: 'fLand', author: 'siddharth', body: 'Ready for review. Countdown uses server time so it cannot be tampered with.', daysAgo: 1 },
  { issue: 'gApi', author: 'nitin', body: 'Still waiting for the GSP to respond. Escalated to their account manager.', daysAgo: 12 },
  { issue: 'gMap', author: 'tejas', body: 'Mapping is complete. Needs the sandbox to validate against the real schema.', daysAgo: 20 },
];

/** Closed `daysAgo` days after creation with the standard review path. */
function doneIn(created: number): Array<[string, number]> {
  return [['To Do', created - 1], ['In Progress', created - 4], ['In Review', created - 9], ['Done', created - 11]];
}

export const dataset: OrgDataset = {
  name: 'Sahyadri Retail Pvt Ltd',
  slug: 'sahyadri-retail',
  domain: 'sahyadriretail.example',
  adminKey: 'sandeep',
  departments: [
    { name: 'Technology', description: 'Mobile, backend and infrastructure' },
    { name: 'E-commerce', description: 'Website, catalogue and promotions' },
    { name: 'Quality', description: 'Testing and release sign-off' },
    { name: 'Supply Chain', description: 'Warehouses and logistics systems' },
    { name: 'Operations', description: 'Stores and retail operations' },
  ],
  users,
  teams,
  projects,
  issues,
  comments,
};
