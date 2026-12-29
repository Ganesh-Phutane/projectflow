# ProjectFlow

A multi-tenant project and task management platform (Jira-style): organizations, projects, tasks, Kanban and list views, dashboard, notifications, role-based access and an audit trail. Built from the ProjectFlow PRD (`Project Management Software.md`), **MVP scope only** (PRD section 18).

- **Frontend:** React 18 + TypeScript + Vite + Tailwind (`frontend/`, port 5173)
- **Backend:** NestJS 11 + Prisma 6 + PostgreSQL (`backend/`, port 3000)
- **Docs:** **[`docs/USER-GUIDE.md`](docs/USER-GUIDE.md) (how to use it, every feature, roles, login details)**, [`docs/REQUIREMENTS-ANALYSIS.md`](docs/REQUIREMENTS-ANALYSIS.md) (scope, decisions, requirement-to-test traceability) and [`docs/ER-DIAGRAM.md`](docs/ER-DIAGRAM.md)

## What is in the MVP, and what is not

| Built (MVP) | Not built yet (deferred) |
|---|---|
| Login, logout, refresh-token rotation, forgot/reset password, e-mail invitations | Sprints, backlog, story points, burndown/velocity (PRD Phase 2) |
| Super Admin → organizations → Organization Admin onboarding | Task dependencies, issue links, **Gantt/timeline view**, **calendar** |
| Users, departments, teams, roles (6) | Bug lifecycle beyond the `Bug` task type (severity, environment, retest, defect reports) (Phase 3) |
| Projects: create/edit, members, visibility, archive/restore, health, activity | **Attachments** / object storage (Phase 3) |
| Tasks: epic/story/task/subtask/bug/enhancement/test task, assign, labels, comments, watchers, history, duplicate, reopen, bulk update, search and filters | **Time tracking**, timesheets, resource-utilisation reports (Phase 4) |
| Kanban board (drag and drop) and list view | **Excel and PDF export** (CSV only) |
| Dashboard with filters and clickable KPI cards | Custom workflows, custom fields, custom issue types, approval stages (Phase 5) |
| In-app and e-mail notifications, due-date and overdue reminders | SSO / MFA, API keys, automation rules, subscriptions/billing |
| Basic project reports with CSV export | Configurable dashboard widgets, project templates, saved filters, mentions, recurring tasks |
| Role-based permissions, strict organization isolation, immutable audit log | **WebSockets** (notifications poll every 30 s), **Redis/BullMQ** (reminders run in-process), **S3** storage |

## Prerequisites

- Windows with PowerShell, **Node.js 20.12 or newer** (22 recommended)
- **PostgreSQL** running locally (tested target: PostgreSQL 18 service on `localhost:5432`)
- Optional: Microsoft Edge (used by the Playwright UI tests, no browser download needed)

## One-time setup

### 1. Create the database

Run in PowerShell (it asks for the `postgres` password; nobody else sees it):

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -c "CREATE ROLE projectflow LOGIN PASSWORD 'CHOOSE_A_PASSWORD';"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -c "CREATE DATABASE projectflow OWNER projectflow;"
```

A dedicated owner role is recommended. The API tests create and drop a schema named `pf_test` inside this database, which requires owning it. (Using the `postgres` user also works for local development; just put it in `DATABASE_URL`.)

You can create the empty `projectflow` database in any tool (psql as above, pgAdmin, DBeaver: right-click **Databases** → **Create New Database**; in DBeaver tick **Show all databases** in the connection settings first). Then, instead of editing `DATABASE_URL` by hand, run the helper below (or double-click `backend\setup-database.cmd`). It asks for the host, port, user, database and password (typed hidden), **tests the connection**, and only then rewrites the `DATABASE_URL` line of `.env`, URL-encoding the password for you:

```powershell
cd d:\Gauri\projectflow\backend
npm run db:configure
```

### 2. Configure the backend

```powershell
cd d:\Gauri\projectflow\backend
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"   # paste the output as JWT_SECRET
notepad .env
```

Fill in at least:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `postgresql://projectflow:CHOOSE_A_PASSWORD@localhost:5432/projectflow?schema=public` (URL-encode special characters in the password, e.g. `@` → `%40`) |
| `JWT_SECRET` | the random string generated above (32+ characters) |
| `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` | your platform login (password 10+ characters) |

**Never commit `.env`.** It is git-ignored.

### 3. Install, migrate, seed

```powershell
# backend
cd d:\Gauri\projectflow\backend
npm install
npx prisma generate
npx prisma migrate deploy     # creates all tables, including the append-only audit_logs trigger
npm run db:seed               # creates the Super Admin from .env (safe to re-run)

# frontend
cd ..\frontend
npm install
```

### 4. Run

Two terminals:

```powershell
cd d:\Gauri\projectflow\backend;  npm run dev      # API    http://localhost:3000/api   (Swagger: /api/docs)
cd d:\Gauri\projectflow\frontend; npm run dev      # App    http://localhost:5173
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` to the backend, so cookies are first-party and no CORS is involved.

## First-run walkthrough

> **Want sample data to look around first?** Run `npm run db:seed:demo` in `backend`. It loads four fictional Indian companies, each a separate organization (people in one cannot see the others): **Bharat Tech Solutions** (IT services: JLR K53 R2026x Automation, Bug Spotter Website, HR Management Application, Employee Portal, Payroll Integration), **Sahyadri Retail** (mobile app, warehouse system, festive sale site, GST e-invoicing), **Kaveri Healthcare** (patient portal, laboratory system, pharmacy, telemedicine) and **Gangotri Finserv** (loan origination, KYC/AML, collections app, RBI audit readiness). Together: 47 people in every role, 17 projects and 175 tasks of every type with comments, history, labels and notifications. Dates are relative to today, so there is always overdue, due-soon and recently finished work. Logins are `firstname.lastname@<company domain>` (for example `rajesh.kumar@bharattech.example`); the full list and the shared sample password are in [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md#2-login-details) and the `SAMPLE_PASSWORD` constant at the top of `backend/prisma/seed-demo.ts`. The data files are in `backend/prisma/sample/`. It is safe to re-run (already loaded companies are skipped), refuses to run when `NODE_ENV=production`, and touches nothing outside the sample organizations.

1. Sign in with `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD`. You land on **Organizations** (the Super Admin sees no tenant data by design).
2. **New organization** → organization name, admin's name and e-mail. With no SMTP configured, the app shows the admin's **invitation link in the dialog** (development mode only); copy it. The same text is also printed in the backend console.
3. Sign out, open the link, set a password. You are now that organization's **Organization Admin**.
4. **Teams & Members → Invite**: create a Project Manager, a Team Lead and a few Members. Each invitation link is shown the same way; open each one to activate the account. Optionally create departments and teams.
5. **Projects → New project**: pick the manager and members (the key, e.g. `JLR`, is generated from the name if left blank). Every project starts with the workflow Open → To Do → In Progress → In Review → Testing → Done.
6. Create tasks (`JLR-1`, `JLR-2`, …), assign them, then open the **Board** tab and drag cards between columns. Check **Dashboard**, **Notifications**, **Reports** (CSV export) and **Settings → Audit log**.

## Roles and permissions

| Action | Org Admin | Project Manager | Team Lead | Member | Viewer |
|---|---|---|---|---|---|
| Create projects | Yes | Yes | No | No | No |
| Edit / archive a project | Any | Only projects they manage | No | No | No |
| Invite users | Any role | Team Lead, Member, Viewer only | No | No | No |
| Edit / deactivate users, change roles | Yes | No | No | No | No |
| Departments, teams, org profile, audit log | Yes | No | No | No | No |
| Create tasks | Yes | Yes | Yes | Yes | No |
| Assign / reassign tasks | Yes | Yes | Yes | No (can self-assign an unassigned task, or request reassignment) | No |
| Update tasks | Any | Tasks in their projects | Tasks in their projects | Only tasks assigned to or reported by them | No |
| Delete tasks | Yes | Yes (their projects) | Only tasks they reported | No | No |
| Reopen a completed task | Yes | Yes | Yes | No | No |
| Comment | Yes | Yes | Yes | Yes | No |
| View reports | Whole organization | Projects they manage | Projects they belong to | Their own tasks only | No |

Platform **Super Admin** has no organization: it can only manage organizations (and see nothing inside them). Private projects are visible only to their members (others get a 404); organization-visible projects are readable by everyone but editable only by members. The UI hides what you cannot do, but the API enforces every rule (`backend/src/common/policy.ts`).

## Tests

```powershell
# Backend unit tests (RBAC matrix, hashing, CSV safety, dates, project health). No database needed.
cd d:\Gauri\projectflow\backend
npm test

# Backend API tests against real PostgreSQL (acceptance criteria, security, isolation).
npm run test:e2e

# Static checks
npm run typecheck
cd ..\frontend; npm run typecheck; npm run build

# Browser tests (Playwright, uses the installed Microsoft Edge; no browser download). Specs: frontend/e2e.
# They run against the API on the ISOLATED pf_test schema so no test companies appear in your real data:
cd d:\Gauri\projectflow\backend
npm run test:e2e        # once: (re)creates the pf_test schema
npm run build
npm run seed:e2e        # once: Super Admin inside pf_test
npm run start:e2e       # leave running (API on :3000, schema pf_test)
# second terminal, with the frontend dev server running (npm run dev) on :5173:
cd d:\Gauri\projectflow\frontend
npm run test:e2e
```

**Last verified run (1 December 2026, Windows 11, PostgreSQL 18):** backend unit tests **48 / 48**, API tests **115 / 115** (8 files), browser tests **12 / 12** (Edge), `tsc` clean in both packages, production build succeeds. An automated axe-core WCAG 2.2 AA scan of all 26 screens (desktop and mobile layouts, API mocked) reported **0 violations**. Not done: load testing against NFR-001, a manual screen-reader pass, and testing on Chrome/Firefox/Safari.

API test files (`backend/test/e2e`): `auth`, `organization-projects`, `issues`, `reports-notifications`, `dashboard`, `isolation`, `security`, `ratelimit`.

- The API tests read `DATABASE_URL` from `backend/.env` (or `TEST_DATABASE_URL`) and run in an isolated schema, **`pf_test`**, which is **dropped and recreated on every run** by `test/setup/global-setup.ts`. Your real data in `public` is never touched.
- Tests capture outgoing e-mail instead of sending it and use fast password hashing (`SCRYPT_COST=1024`).
- The acceptance-criteria-to-test mapping is in [`docs/REQUIREMENTS-ANALYSIS.md`](docs/REQUIREMENTS-ANALYSIS.md).

## Security notes

- **Passwords:** scrypt (memory-hard, salted); policy 10+ characters with a letter and a number. Reset and invitation tokens are random, stored only as SHA-256 hashes, single-use, and expire (1 hour / 7 days).
- **Sessions:** 15-minute access JWT (HS256, issuer + audience pinned) kept **in memory only**; refresh token in an `httpOnly; SameSite=Strict; Path=/api/auth` cookie, rotated on every use. Replaying an old refresh token revokes the whole token family. Role changes and deactivation take effect on the next request because the user is re-read from the database every time.
- **CSRF:** refresh/logout require the custom `X-PF-CSRF` header on top of `SameSite=Strict`; CORS allows exactly one origin (`FRONTEND_ORIGIN`).
- **Tenant isolation:** the organization id comes only from the verified token, never from the request. Other organizations' ids return **404**. Unknown request fields are rejected (blocks mass assignment).
- **Hardening:** helmet headers, rate limits (strict on sign-in/reset/invite endpoints), validated DTOs with whitelisting, Prisma parameterised queries, no HTML rendering of user text, CSV export neutralises spreadsheet formulas, no account enumeration on login/forgot-password.
- **Audit:** administrative actions, sign-ins, deletions and exports go to `audit_logs`, which a database trigger makes append-only.
- **Dev-only convenience:** invitation links are echoed to the admin's screen only when `EXPOSE_DEV_LINKS` is true (default outside production).

## Configuration (`backend/.env`)

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | **required** | PostgreSQL connection string |
| `JWT_SECRET` | **required** | 32+ characters |
| `NODE_ENV` | `development` | `production` flips the secure defaults below |
| `PORT` | `3000` | API port |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | The single allowed CORS origin |
| `APP_BASE_URL` | `FRONTEND_ORIGIN` | Base URL used in e-mailed links |
| `ACCESS_TOKEN_TTL_SECONDS` | `900` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | Refresh cookie lifetime |
| `COOKIE_SECURE` | `true` in production, else `false` | Set the `Secure` cookie flag (needs HTTPS) |
| `TRUST_PROXY` | `false` | Set `true` behind a reverse proxy so rate limits and audit use the real client IP |
| `SCRYPT_COST` | `32768` | Password hashing cost (min 1024; tests use 1024) |
| `SCHEDULER_ENABLED` | `true` | In-process due-date/overdue reminder job |
| `SCHEDULER_INTERVAL_MINUTES` | `15` | Reminder scan interval |
| `DUE_SOON_HOURS` | `48` | "Due soon" window |
| `EXPOSE_DEV_LINKS` | `true` outside production | Return invitation links in API responses |
| `THROTTLE_GLOBAL_LIMIT` | `300` | Requests per minute per client |
| `THROTTLE_AUTH_LIMIT` | `10` | Requests per minute on login/reset/invite endpoints |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | unset / `587` | If `SMTP_HOST` is empty, e-mails are logged to the backend console |
| `SMTP_FROM` | `ProjectFlow <no-reply@projectflow.local>` | Sender |
| `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` | unset | Used only by `npm run db:seed` |
| `ENV_FILE` | `.env` | Alternate env file path |
| `TEST_DATABASE_URL` | `DATABASE_URL` | Tests only; the `pf_test` schema is forced |

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Invalid environment configuration` on start | The message lists the missing/invalid variable; compare with `.env.example`. |
| `EADDRINUSE` on 3000 or 5173 | Another process owns the port. Change `PORT` in `.env` and start the frontend with `$env:API_URL="http://localhost:<port>"; npm run dev`. |
| Prisma `P1000` / `P1001` (authentication failed / cannot reach DB) | Check the user/password in `DATABASE_URL` (URL-encode special characters), and that the service runs: `Get-Service postgresql-x64-18`. |
| `permission denied` creating schema `pf_test` in tests | The database role must own the database (`CREATE DATABASE projectflow OWNER projectflow`). |
| Prisma errors that mention an unsupported PostgreSQL version | Prisma 6.19 is pinned; PostgreSQL 18 is newer than its official support list. If you hit a real incompatibility, point `DATABASE_URL` at a PostgreSQL 16/17 instance (the CI uses 16). |
| Seed says "already exists" but you forgot the password | The seed never overwrites an existing Super Admin. Use **Forgot password** on the login page; the reset link is printed in the backend console when SMTP is not configured. |
| No e-mails arrive | Expected without SMTP: they are printed in the backend console. Configure `SMTP_*` to send real mail. |
| Sent to login again right after signing in | Your browser blocks cookies for `localhost`, or the API is not reachable through the Vite proxy. The refresh cookie is scoped to `/api/auth`. |

## Production notes

1. Build and run the API: `npm run build` then `npm start` (after `npx prisma migrate deploy`). Never run `migrate dev` or the e2e tests against a production database.
2. Set `NODE_ENV=production` (this turns on `COOKIE_SECURE` and turns off `EXPOSE_DEV_LINKS`), a strong unique `JWT_SECRET`, HTTPS-based `FRONTEND_ORIGIN` / `APP_BASE_URL`, and real `SMTP_*` settings.
3. **Serve the frontend and the API from the same site** behind a reverse proxy over HTTPS (for example `/` → static `frontend/dist` with SPA fallback to `index.html`, `/api` → the backend). The refresh cookie is `SameSite=Strict` and CORS allows one origin, so a split-site deployment will not keep sessions. Set `TRUST_PROXY=true`.
4. Schedule PostgreSQL backups and test a restore. Rotate `JWT_SECRET` only when you accept signing everyone out.
5. Scaling out: rate limits are in memory per instance and the reminder job runs in every instance. Until Redis/BullMQ is added, set `SCHEDULER_ENABLED=true` on exactly one instance.
6. Performance targets (screens within 2 s, 99.9% uptime) must be verified under your own load profile; they are not proven by development testing.
