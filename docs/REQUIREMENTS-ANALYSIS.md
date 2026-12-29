# ProjectFlow – Requirement analysis and traceability

Source: *Project Management Software – Complete SRS & PRD* (ProjectFlow, version 1.0, 28 November 2026). This document records what the PRD asks for, how its ambiguities were resolved, and, requirement by requirement, where it is implemented and which test checks it.

> **Verification status:** the 47 backend unit tests pass. The API tests (`backend/test/e2e`) are written against the real database but only count as evidence once `npm run test:e2e` has been run on your machine (see README); this document does not claim they pass. Paths below are relative to `d:\Gauri\projectflow`.

## 1. Product summary

A centralised, multi-tenant platform where an organization manages projects, teams, tasks, bugs, sprints, deadlines and performance, with Jira-like capability, customizable workflows, reporting and role-based access. The PRD defines 11 modules, 20 screens, 6 roles (5 core + read-only Viewer), 32 database tables, a recommended stack, 16 acceptance criteria and a five-phase roadmap. Section 18 defines the **MVP release**, which is what has been built.

## 2. Scope

### MVP delivered (PRD section 18)

| MVP item | PRD source | Screens |
|---|---|---|
| Authentication and user management | s11, Workflow A | UI-001, 002, 003 |
| Organization and team management | Modules 7, 11 | UI-015, 016, 020 |
| Project creation | Module 2 | UI-005, 006, 007 |
| Task creation and assignment, status, priority, details, comments | Module 3 | UI-008, 009, 010 |
| Kanban and list views | Module 4 | UI-011 |
| Basic dashboard | Module 1 | UI-004 |
| Notifications | Module 10 | UI-019 |
| Role-based permissions | s2 | n/a |
| Basic project reports | Module 9 | UI-018 |
| Audit history | s7, NFR-009 | in UI-020 |

Not built screens: UI-012 Backlog, UI-013 Sprint Planning, UI-014 Bug Details, UI-017 Timesheet.

### Deferred, by PRD phase

| Deferred | PRD phase / source |
|---|---|
| Sprints, backlog, story points, burndown, velocity, retrospective notes | Phase 2 (Module 5) |
| Task dependencies / issue links ("blocked by", "relates to"), bug-to-task linking | Phase 2/3 |
| Bug lifecycle (severity, environment, retest, defect reports, leakage, duplicates), attachments, releases | Phase 3 (Module 6) |
| Time tracking, timesheets, resource utilisation, Excel/PDF export, workload capacity highlighting | Phase 4 (Modules 7-9) |
| Custom workflows/fields/issue types, approval workflow, automation, SSO, MFA, API keys, subscriptions | Phase 5 / s17 |
| Gantt/timeline, calendar, recurring tasks, saved filters, mentions, project templates, configurable dashboard widgets, CSV/Excel import | Not in the MVP list |
| Redis/BullMQ, S3-compatible storage, WebSockets | Infrastructure not needed at MVP scale |

Acceptance criteria out of MVP scope: **AC-010** (sprints), **AC-011** (bugs), **AC-012** (worklogs).

## 3. Ambiguities in the PRD and the decision taken

| # | Ambiguity | Decision |
|---|---|---|
| 1 | "5 roles" plus Viewer, but the matrix has 4 columns and omits Super Admin and Viewer | 6 roles: `SUPER_ADMIN` (platform, no organization), `ORG_ADMIN`, `PROJECT_MANAGER`, `TEAM_LEAD`, `MEMBER`, `VIEWER` (read-only). One role per user. |
| 2 | Manager "Limited" for Manage users | A Project Manager can invite Team Lead, Member and Viewer. They cannot change roles, deactivate users, or create Admins/Managers. |
| 3 | Lead "Limited" for Delete tasks | A Team Lead can delete only tasks they reported. |
| 4 | Member "No*" for Assign tasks | A Member can create tasks (unassigned or assigned to themselves), self-assign an unassigned task, and use "Request reassignment" (notifies the project manager and team leads). |
| 5 | Report scope All / Project / Team / Own | Admin = whole organization; Manager = projects they manage; Lead = projects they belong to; Member = only their own tasks; Viewer = none. |
| 6 | "Project manager" is both a role and a project field | The role is organization-wide. A project has `managerId` (must be a Project Manager or Admin). Per-project edits require being that manager (or Admin). |
| 7 | Phase 1 (s14) is narrower than the MVP (s18): Kanban, notifications, reports and audit sit in later phases | Follow s18, the explicit release definition. |
| 8 | Dashboard widgets include sprint progress and bug counts | 11 of the 12 widgets are built. "Open bugs / critical bugs" are computed from tasks of type Bug. Sprint progress is omitted until sprints exist. |
| 9 | `roles`, `permissions`, `user_roles` tables vs simple RBAC | Roles are an enum on `users`; the matrix lives in one pure policy file (`backend/src/common/policy.ts`). Tables return in Phase 5 with custom roles. |
| 10 | "Customizable workflow" in the MVP? | `issue_statuses` holds a workflow per project, seeded with the 6 default statuses (each with a TODO / IN_PROGRESS / DONE category). Admin editing UI is deferred; the schema is ready. |
| 11 | `POST /api/users` vs the invitation flow of Workflow A | `POST /api/users/invitations` is the real flow (e-mailed link, user sets own password). `POST /api/users` is an admin-only alias of the same operation. |
| 12 | Export "Excel, CSV and PDF" | CSV only in the MVP (satisfies AC-016). Excel/PDF in Phase 4. |
| 13 | ER diagram | The PRD file contains only diagram CSS, so the ER model is derived from the table list (see `docs/ER-DIAGRAM.md`). |
| 14 | Title says "Aira", body says "ProjectFlow" | The product is named **ProjectFlow**. |

### Further decisions made while building

- E-mail addresses are unique across the platform (login needs no organization slug).
- Cross-organization and invisible-project lookups return **404**, not 403, so ids cannot be probed.
- An Organization Admin may act on every project in the organization, but must be added as a project member to be an assignee.
- Archived projects are read-only; they can be restored.
- Departments and teams are hard-deleted (no history depends on them); users, projects, tasks and comments are soft-deleted (`deleted_at`). The MVP exposes archive/deactivate, not delete, for projects and users.
- Any member of a project (not Viewer) can comment on its tasks; anyone who can see a task can watch it.
- A just-rotated refresh token replayed within 10 s is treated as a benign two-tab race (401, session kept); a later replay revokes the whole family.
- Notifications poll every 30 s (no WebSockets); due-soon/overdue reminders run in-process every 15 minutes, at most once per person per task per day.

## 4. Traceability matrix

Status: **Implemented**, **Partial**, **Deferred**. "Tests" lists only what exists in `backend/src/**/*.spec.ts` and `backend/test/e2e/` at the time of writing; where there is no automated test the cell says so.

### Dashboard (Module 1)

| ID | Requirement | Implementation | Tests | Status |
|---|---|---|---|---|
| FR-DASH-001 | Dashboard based on user role | `backend/src/dashboard/dashboard.module.ts` (Members/Viewers see their own workload; scope follows project visibility); `frontend/src/pages/dashboard-projects.tsx` | `dashboard.e2e-spec.ts` › KPIs for an admin; "limited by visibility and role" | Implemented |
| FR-DASH-002 | Filter by project, date, team, status | `DashboardQuery` in `dashboard.module.ts`; filter form in `dashboard-projects.tsx` | `dashboard.e2e-spec.ts` › filters by project, team, status and creation date; bad filter input; `isolation.e2e-spec.ts` (filters never cross organizations) | Implemented |
| FR-DASH-003 | Dynamic task counts | Live queries per request; the page refetches every 60 s | `dashboard.e2e-spec.ts` › counts update dynamically; "assigned to me and project progress reflect live data" | Implemented |
| FR-DASH-004 | KPI cards open the task list | KPI cards link to `/issues` with matching filters (`dashboard-projects.tsx`, `IssuesService.list`) | `issues.e2e-spec.ts` › search, filters (the same filters); the link wiring itself is UI-only | Implemented |
| FR-DASH-005 | Project progress charts | Project progress bars and status chart (`dashboard-projects.tsx`, Recharts) | `dashboard.e2e-spec.ts` (progress data); `health.spec.ts` (progress/health maths); chart rendering is UI-only | Implemented |
| FR-DASH-006 | Configurable widgets | Not built; the widget set is fixed | n/a | **Deferred** |

### Projects (Module 2)

| ID | Requirement | Implementation | Tests | Status |
|---|---|---|---|---|
| FR-PROJ-001 | Create multiple projects | `ProjectsService.create` (`backend/src/projects/projects.service.ts`) | `organization-projects.e2e-spec.ts` › AC-003 | Implemented |
| FR-PROJ-002 | Unique project key | `ProjectsService.uniqueKey`, unique index `(organization_id, key)` | same › honours an explicit key / generated keys | Implemented |
| FR-PROJ-003 | Assign managers and members | `create`, `setMembers`, `MemberPicker` UI | same › AC-004 | Implemented |
| FR-PROJ-004 | Configure project permissions | Visibility (private / organization), membership and manager rules only; no per-project permission editing | same › visibility | **Partial** |
| FR-PROJ-005 | Archive and restore | `ProjectsService.setArchived` | same › archive and restore | Implemented |
| FR-PROJ-006 | Project health and progress | `backend/src/projects/health.ts`, `countsFor` | `health.spec.ts`; `organization-projects.e2e-spec.ts` › health and progress | Implemented |
| FR-PROJ-007 | Project activity log | `ProjectsService.activity` + Activity tab; audit entries for project changes | `organization-projects.e2e-spec.ts` › records project activity | Implemented |
| FR-PROJ-008 | Project templates | Not built | n/a | **Deferred** |

### Tasks (Module 3)

| ID | Requirement | Implementation | Tests | Status |
|---|---|---|---|---|
| FR-TASK-001 | Create tasks in a project | `IssuesService.create` (`backend/src/issues/issues.service.ts`) | `issues.e2e-spec.ts` › AC-005 | Implemented |
| FR-TASK-002 | Unique IDs like `JLR-101` | Atomic per-project counter `projects.issue_counter`, unique `(project_id, number)` | same › sequential key; concurrent creation | Implemented |
| FR-TASK-003 | Assign tasks to team members | `create`, `applyUpdate`; assignee must be a project member | same › AC-005, AC-006/007 | Implemented |
| FR-TASK-004 | Task dependencies | No link model or UI (`issue_links` not created) | n/a | **Deferred** |
| FR-TASK-005 | Subtasks | `validateParent` (epic → task → subtask hierarchy); subtasks panel in the task page | same › epic / task / subtask hierarchy | Implemented |
| FR-TASK-006 | Link bugs to development tasks | Bug is a task type and can sit under an epic; there is no bug-to-task link | n/a | **Deferred** |
| FR-TASK-007 | Comments and attachments | Comments: `IssuesService.comment`. Attachments need object storage and upload validation | `issues.e2e-spec.ts`, `reports-notifications.e2e-spec.ts` (comments) | **Partial** (comments only) |
| FR-TASK-008 | Task history | `issue_history`, written for every changed field | same › AC-008 | Implemented |
| FR-TASK-009 | Duplicate tasks | `IssuesService.duplicate` | same › duplicates a task | Implemented |
| FR-TASK-010 | Search and filter | `IssuesService.list` (AND across fields, OR within a field, sort whitelist, pagination); `IssueFilterBar` | same › search, filters, sorting and pagination | Implemented |
| FR-TASK-011 | Bulk updates | `PATCH /api/issues/bulk`, per-task authorisation | same › bulk updates | Implemented |
| FR-TASK-012 | Reopen completed tasks | `IssuesService.reopen`, status-move rule | same › reopening completed tasks | Implemented |
| FR-TASK-013 | Created / updated / completion dates | `created_at`, `updated_at`, `completed_at` | same › stamps the completion date | Implemented |

### Board, notifications, reports, administration

| Requirement | Implementation | Tests | Status |
|---|---|---|---|
| Kanban board with drag and drop (Module 4A) | `frontend/src/components/issues/KanbanBoard.tsx` (optimistic move, rollback on refusal) | API side: `issues.e2e-spec.ts` › AC-009. Browser: `frontend/e2e/board.spec.ts` (keyboard drag moves the card and persists; a refused move snaps back with the reason) | Implemented, verified |
| List view with filter, sort, bulk update (4B) | `IssueTable.tsx` | `issues.e2e-spec.ts` | Implemented |
| Gantt / timeline (4C) | n/a | n/a | **Deferred** |
| Default workflow; per-project workflow | `DEFAULT_STATUSES` in `projects.service.ts`; admin editing not built | `organization-projects.e2e-spec.ts` › AC-003 | **Partial** |
| Notifications (Module 10) | `backend/src/notifications/notifications.module.ts` (in-app + SMTP e-mail; Slack/Teams not built) | `reports-notifications.e2e-spec.ts` › AC-014 | Implemented (bug-reported, sprint events deferred) |
| Reports 1-3 and workload (Module 9) | `backend/src/reports/reports.module.ts`, `ProjectReportView.tsx` | `reports-notifications.e2e-spec.ts` › AC-013 | Implemented (other reports deferred) |
| Administration: org profile, users and roles, departments and teams, audit log | `organizations.module.ts`, `users.module.ts`, `org-structure.module.ts`, `audit.module.ts` | `organization-projects.e2e-spec.ts`, `isolation.e2e-spec.ts` | Implemented (custom types/fields/statuses/priorities, notification and security settings, retention: deferred) |

### Acceptance criteria (PRD section 13)

**Verification status (1 December 2026):** every "Implemented" row below was exercised by the automated suites against a real PostgreSQL 18 database: 115 API tests across 8 files, 48 unit tests, and 12 browser tests in Edge (`frontend/e2e`: login/logout, Workflow A onboarding, Workflows B+C, Kanban, AC-007 read-only task, AC-015 "not found" across organizations, viewer restrictions, notifications bell, CSV export). Rows marked Deferred have no implementation and no tests. Two defects were found and fixed by the browser and API runs: the invite dialog kept showing the previous invitation link after "Done", and a search for `%` matched everything because Prisma does not escape LIKE wildcards. Oversized request bodies now return 413 instead of 500, and CORS now sends no headers at all to unknown origins.

| AC | Criterion | Implementation | Test (describe / it) | Status |
|---|---|---|---|---|
| AC-001 | Admin can create an organization | `OrganizationsService.create` (Super Admin creates it and registers its admin) | `organization-projects.e2e-spec.ts` › AC-001 | Implemented |
| AC-002 | Admin can add and invite employees | `UsersService.invite`, `InvitationService`, accept-invite in `AuthService` | same › AC-002; `auth.e2e-spec.ts` › invitations | Implemented |
| AC-003 | Admin can create multiple projects | `ProjectsService.create` | same › AC-003 | Implemented |
| AC-004 | Project Manager can assign members | `ProjectsService.setMembers` | same › AC-004 | Implemented |
| AC-005 | Team Lead can create and assign tasks | `IssuesService.create` | `issues.e2e-spec.ts` › AC-005 | Implemented |
| AC-006 | Employee can update assigned tasks | `IssuesService.applyUpdate` + `Policy.canUpdateIssue` | same › AC-006 / AC-007 | Implemented |
| AC-007 | Employee cannot modify others' tasks | same | same › AC-007; `policy.spec.ts` | Implemented |
| AC-008 | History records status changes | `issue_history` | same › AC-008 | Implemented |
| AC-009 | Board reflects task updates | `GET /api/issues` grouped by status; `KanbanBoard.tsx` | same › AC-009 (API) | Implemented |
| AC-010 | Sprint planning and closure | n/a | n/a | **Deferred** |
| AC-011 | Tester can create and reopen bugs | Bug exists only as a task type; no bug lifecycle | n/a | **Deferred** |
| AC-012 | Worklogs calculate actual effort | n/a | n/a | **Deferred** |
| AC-013 | Reports reflect the underlying records | `ReportsService.projectReport` | `reports-notifications.e2e-spec.ts` › AC-013 | Implemented |
| AC-014 | Notifications for configured events | `NotificationsService` and the call sites in `issues.service.ts` / `projects.service.ts` | same › AC-014 | Implemented |
| AC-015 | Organization data is isolated | `AccessService`, `orgIdOf`, global `AuthGuard` | `isolation.e2e-spec.ts` | Implemented |
| AC-016 | Authorized users can export reports | `ReportsService.exportCsv` (CSV) | `reports-notifications.e2e-spec.ts` › AC-016 | Implemented (CSV only) |

### Non-functional and security requirements

| Requirement | Where | Evidence | Status |
|---|---|---|---|
| NFR-001 performance (2 s) | Route-level code splitting, indexed queries | Not load-tested; must be verified under an agreed load profile | Not verified |
| NFR-003 HTTPS | Deployment concern; `COOKIE_SECURE`, helmet | README production notes | Documented |
| NFR-004 / NFR-012 authorization and isolation | `policy.ts`, `AccessService`, `AuthGuard` | `policy.spec.ts`, `isolation.e2e-spec.ts` | Implemented |
| NFR-006 responsive | Tailwind layouts, mobile drawer | Manual | Implemented |
| NFR-009 auditability | `audit_logs` (append-only trigger) | `security.e2e-spec.ts` › audit trail (records, admin-only, append-only at the database level); `isolation.e2e-spec.ts` (audit scoping) | Implemented |
| NFR-010 API documentation | Swagger at `/api/docs` | Manual | Implemented |
| NFR-011 accessibility (WCAG 2.2 AA target) | Labelled controls, focus styles, contrast tokens, keyboard-operable board | axe-core scan (wcag2a/2aa/21a/21aa/22aa) of 26 screens, desktop and mobile, API mocked: 0 violations after fixing 5 findings (account-menu name, nested interactive board cards, target size, definition-list markup, link-only-by-colour). Manual screen-reader pass not done | Largely verified |
| NFR-002, NFR-005, NFR-008 uptime, scale-out, backups | Operations | README notes (in-memory rate limits and the scheduler are per instance) | Not in scope of the code |
| s11 security list | scrypt, token rotation, rate limits, CSRF header, validation, CSV safety, helmet headers, CORS | `auth.e2e-spec.ts`, `security.e2e-spec.ts` (auth gate, error envelope, headers, CORS, body limits), `ratelimit.e2e-spec.ts`, `isolation.e2e-spec.ts`, `common.spec.ts` | Implemented (MFA, file-upload validation, encryption at rest: deferred / infrastructure) |
