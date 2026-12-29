# ProjectFlow – User Guide

ProjectFlow is a web application for running projects and tasks in a company: who works on what, how far along it is, what is late, and what happened and when. Think of it as a lightweight Jira. This guide explains how to open it, how to sign in, what every screen does, and who is allowed to do what.

**Contents**

1. [Open the application](#1-open-the-application)
2. [Login details](#2-login-details)
3. [The ideas behind it (read this once)](#3-the-ideas-behind-it)
4. [A 10-minute tour](#4-a-10-minute-tour)
5. [Feature guide, screen by screen](#5-feature-guide-screen-by-screen)
6. [Roles and permissions](#6-roles-and-permissions)
7. [Everyday workflows](#7-everyday-workflows)
8. [Rules worth knowing](#8-rules-worth-knowing)
9. [What is not included yet](#9-what-is-not-included-yet)
10. [Troubleshooting](#10-troubleshooting)
11. [For whoever maintains it](#11-for-whoever-maintains-it)
12. [Appendix: every sample login](#appendix-every-sample-login)

---

## 1. Open the application

ProjectFlow has two parts that must both be running: the **API** (the server and database access) and the **app** (the pages you see in the browser). PostgreSQL, the database, runs as a Windows service and starts with your PC.

**Start it** (two terminals in VS Code, *Terminal → New Terminal*, one for each):

| Terminal | Commands |
|---|---|
| 1 – API | `cd d:\Gauri\projectflow\backend` then `npm run dev` |
| 2 – App | `cd d:\Gauri\projectflow\frontend` then `npm run dev` |

Then open **http://localhost:5173** in your browser.

- The API prints `ProjectFlow API listening on http://localhost:3000/api`. The app prints `Local: http://localhost:5173/`.
- To stop, click into a terminal and press **Ctrl + C**.
- Servers started this way stop when you restart the PC or close the terminals. Start them again the same way.
- Interactive API documentation (Swagger) is at **http://localhost:3000/api/docs** while the API is running.

---

## 2. Login details

**Quick copy: the five accounts you will use most**

| Account | E-mail | Password |
|---|---|---|
| Platform administrator (Super Admin) | `admin@projectflow.local` | `z2BRCw-DxFtG8sf8QHCnguJfa1` |
| Bharat Tech Solutions: Organization Admin | `rajesh.kumar@bharattech.example` | `Bharat@2026` |
| Sahyadri Retail: Organization Admin | `sandeep.kulkarni@sahyadriretail.example` | `Bharat@2026` |
| Kaveri Healthcare: Organization Admin | `ramesh.hegde@kaverihealth.example` | `Bharat@2026` |
| Gangotri Finserv: Organization Admin | `amit.chopra@gangotrifinserv.example` | `Bharat@2026` |

Every other person in the four companies is listed with their password in the [appendix](#appendix-every-sample-login). Sign in at **http://localhost:5173**.

### 2.1 Platform administrator (Super Admin)

| | |
|---|---|
| Address | http://localhost:5173 |
| E-mail | `admin@projectflow.local` |
| Password | `z2BRCw-DxFtG8sf8QHCnguJfa1` (the same value is on line 12 of `backend.env`) |

The Super Admin manages **companies only**: it creates organizations, invites their first administrator, and can suspend or reactivate a company. It deliberately cannot see any company's projects or tasks. After signing in you land on the **Organizations** page.

> **This guide contains a real password (the Super Admin one above).** Keep the file private. Delete that row before you share, upload or commit this document.

### 2.2 Sample companies (fake data to explore with)

Four fictional Indian companies are already loaded. Each is a separate organization, so people in one cannot see the others.

**Password for every sample account: `Bharat@2026`**

| Company | Administrator | Sign in with | Password | People | Projects | Tasks |
|---|---|---|---|---|---|---|
| Bharat Tech Solutions Pvt Ltd | Rajesh Kumar | `rajesh.kumar@bharattech.example` | `Bharat@2026` | 14 | 5 | 67 |
| Sahyadri Retail Pvt Ltd | Sandeep Kulkarni | `sandeep.kulkarni@sahyadriretail.example` | `Bharat@2026` | 11 | 4 | 36 |
| Kaveri Healthcare Services | Ramesh Hegde | `ramesh.hegde@kaverihealth.example` | `Bharat@2026` | 11 | 4 | 37 |
| Gangotri Finserv Ltd | Amit Chopra | `amit.chopra@gangotrifinserv.example` | `Bharat@2026` | 11 | 4 | 35 |

To see how permissions differ, sign in as different people in the same company. These work in **Bharat Tech Solutions** (use the same pattern for the other companies; the full list is in the [appendix](#appendix-every-sample-login)):

| Try this person | Role | What you will notice |
|---|---|---|
| `rajesh.kumar@bharattech.example` | Organization Admin | Sees everything, including **Settings & Administration** and the audit log |
| `priya.sharma@bharattech.example` | Project Manager | Creates projects and manages the ones she runs |
| `anita.desai@bharattech.example` | Team Lead | Creates and assigns tasks, reopens finished work |
| `sneha.iyer@bharattech.example` | Member | Edits only her own tasks; can comment on others; cannot assign |
| `suresh.patel@bharattech.example` | Viewer | Read-only: no create, edit or comment controls |

Use a private/incognito window to stay signed in as two different people at the same time.

### 2.3 Your own company

Sign in as the Super Admin, click **New organization**, enter the company name and the administrator's name and e-mail. Because no mail server is configured, the dialog shows the **invitation link**; copy it, open it in a private window and choose a password. See [workflow A](#workflow-a--onboard-a-company).

### 2.4 Password rules

At least 10 characters, with at least one letter and one number. Forgot it? On the sign-in page choose **Forgot your password?**. With no mail server set up, the reset link is printed in the **API terminal** instead of being e-mailed.

---

## 3. The ideas behind it

| Term | Meaning |
|---|---|
| **Organization** | One company. Everything belongs to exactly one organization and is invisible to the others. |
| **Project** | A body of work with a team, dates, a manager and its own workflow. Each has a short **key** such as `JKRA` or `HRMS`. |
| **Task** (also "issue") | One piece of work. Its ID is the project key plus a number, such as `HRMS-9`. Task types: **Epic** (large requirement), **Story** (user-facing feature), **Task**, **Subtask**, **Bug**, **Enhancement**, **Test Task**. |
| **Workflow / status** | The stages a task moves through. Every project starts with **Open → To Do → In Progress → In Review → Testing → Done**. "Done" closes a task. |
| **Priority** | Critical, High, Medium or Low. |
| **Project members** | The people attached to a project. Only members can work on its tasks. |
| **Visibility** | **Private** projects are visible only to their members. **Organization** projects can be read by everyone in the company but edited only by members. |
| **Health** | A live signal per project: **On track**, **At risk** (something is overdue), **Off track** (more than 20 % of open work is overdue, or the end date passed with work still open) or **Completed**. |
| **Watchers** | People following a task. They are notified of comments. Reporters, assignees and anyone who comments follow automatically. |

---

## 4. A 10-minute tour

1. Sign in as `rajesh.kumar@bharattech.example` (password above).
2. **Dashboard:** read the eight number cards, click **Overdue** to jump to the late tasks, then return and look at *Project progress*, *Tasks by status* and *Team workload*.
3. **Projects:** open **HR Management Application**. Note the health badge, progress bar and manager.
4. **Board tab:** drag a card from *In Progress* to *In Review*. The card moves and the change is saved. Open the card.
5. **Task page (`HRMS-9`):** read the description, comments and **History** tab; change the priority; write a comment.
6. **Reports tab:** see the charts, the overdue table and workload, then click **Export tasks (CSV)**.
7. **Teams & Members:** look at people, teams and departments; click **Invite** to see how people are added.
8. **Notifications:** the bell shows unread items; click one to jump to the task.
9. **Settings & Administration → Audit log:** every sign-in, invitation and project change is recorded.
10. Sign out, sign in as `sneha.iyer@bharattech.example` and try to edit someone else's task: the controls are read-only.

---

## 5. Feature guide, screen by screen

The left menu shows only what your role may use.

### 5.1 Dashboard

A live summary of the work you can see. Everything is recomputed each time and refreshes every minute.

**Number cards** (click any card to open the matching task list):

| Card | Counts |
|---|---|
| Active projects | Projects with status *Active* |
| Total tasks | All tasks in projects you can see |
| Assigned to me | Open (not done) tasks assigned to you |
| In progress | Tasks in an *In Progress* stage (In Progress, In Review, Testing) |
| Completed | Tasks that are done |
| Overdue | Open tasks whose due date has passed |
| Open bugs / Critical bugs | Open tasks of type *Bug* (and those with Critical priority) |

**Charts and lists:** *Project progress* (percent done and health per project), *Tasks by status*, *Team workload* (open, in-progress and overdue tasks per person; members see only themselves), *Upcoming deadlines* (next 14 days), *Recent activity*.

**Filters** at the top: project, team, "created from / to" dates, and status. The numbers update as you change them.

### 5.2 Projects

**Project list:** every project you can access, with manager, status, health and progress. Search by name or key; tick **Show archived** to see archived projects. Admins and Project Managers see **New project**.

**Create a project** (*Admin or Project Manager*): name, optional key (generated from the name if blank, for example "JLR K53 R2026x Automation" becomes `JKRA`), description, project manager, category, priority, status, start and end dates, visibility, and at least one team member. The key is permanent because task IDs are built from it.

**Project page**, with five tabs:

| Tab | What it does |
|---|---|
| **Board** | Kanban board, one column per status. Drag a card to change its status. Filter by assignee, priority or text. |
| **List** | The project's tasks in a table with filters, sorting and bulk edit. |
| **Reports** | Charts, completion statistics, overdue tasks and workload, with CSV export. |
| **Members** | Who is in the project. The manager can add or remove people; someone who still has open tasks must have them reassigned first. |
| **Activity** | Recent task changes and project updates, newest first. |

**Edit** changes name, description, manager, dates, status, priority and visibility. **Archive** hides a project and makes it read-only; **Restore** brings it back.

### 5.3 Creating and working on tasks

Click **Create task** on a project page, or on *My Tasks* / *All Issues*.

| Field | Notes |
|---|---|
| Project, Type, Summary | Required. Summary is the short title (up to 250 characters). |
| Description | Free text. Put acceptance criteria here. |
| Priority | Critical, High, Medium (default) or Low. |
| Assignee | Must be a member of the project. Members can only assign to themselves. |
| Epic / Parent | A task can sit under an **Epic**; a **Subtask** must sit under a task. |
| Start / Due date, Estimate | Dates must be in order. The estimate is in hours. |
| Labels | Comma separated tags (up to 10), for example `api, login`. |

New tasks start in **Open**. The task gets its next ID automatically, for example `BSW-17`.

**The task page** (click any task):

- **Edit in place:** click the pencil beside the title or description. The panel on the right changes status, assignee, priority, dates, estimate and labels immediately.
- **Comments:** write, read and discuss. Watchers are notified.
- **History:** a log of every change: who, what, from what, to what, and when.
- **Subtasks / child issues:** add and review them below the description.
- **Buttons:** *Watch / Unwatch*, *Duplicate*, *Reopen* (for finished tasks), *Delete*, and for members *Request reassignment*.

**Task types at a glance:** Epic (a large requirement that groups stories and tasks), Story (a feature seen by users), Task (general work), Subtask (a smaller step under a task), Bug (a defect), Enhancement (an improvement request), Test Task (testing work).

### 5.4 Board (Kanban)

Each column is a status and shows how many tasks it holds. **Drag a card** to another column to change its status; the move is saved at once. If you are not allowed (for example it is not your task), the card snaps back and a message says why. You can also move cards with the keyboard: focus a card, press **Space**, use the **arrow keys**, then **Space** again. Cards in a column are ordered by priority. The board shows up to 200 tasks; use the filters for more.

### 5.5 My Tasks

Everything assigned to you, with *Open (not done)* selected by default. Change the status filter to see finished work.

### 5.6 All Issues: search and filters

Search every task you can see by **key** (type `HRMS-9`) or by words in the title and description. Combine filters: project, status (open / to do / in progress / done), assignee (*me*, *unassigned* or a person), priority, type and **Overdue only**. Filters combine with AND. The address bar always reflects the filters, so you can **bookmark or share the URL** to share a view.

**Sorting and paging:** click a column heading to sort; 25 tasks per page.

**Bulk edit:** tick several rows. When you are looking at one project you can set the **status**, **assignee** and **priority** of all selected tasks at once. In a mixed list you can set priority (and assignee if you can assign). Each task is checked individually; if some are not allowed, the others still change and you are told which failed.

### 5.7 Teams & Members

Three tabs:

- **Members:** everyone in the company, with role, department, teams and status (**Active**, **Invited** while waiting to accept, **Deactivated**). Search and filter by role and status. Click a name to open the **employee profile**.
- **Teams:** groups of people with a lead (for example "Quality Engineering"). Admins create, edit and delete teams.
- **Departments:** the company's departments. A department with people or teams cannot be deleted.

**Invite someone** (*Admin: any role. Project Manager: Team Lead, Member or Viewer only*): enter name, e-mail and role. They appear immediately as *Invited*. The invitation link is shown in the dialog (and e-mailed if a mail server is configured). It is valid for 7 days; **Resend invite** issues a fresh link and cancels the old one.

**Edit a person** (*Admin only*): name, role, designation, department, and an **active** switch. Deactivating someone signs them out immediately and blocks login; their history stays. The last remaining admin cannot be removed or demoted.

**Employee profile:** designation, department, teams and projects, counts of open, in-progress, overdue and completed tasks, and recent task history (limited to projects you can see).

### 5.8 Reports

Pick a project (or open the **Reports** tab on it):

- Summary cards: total, completed, open, overdue, unassigned and health.
- **Tasks by status** and **Tasks by priority** charts.
- Completed in the last 7 / 30 days and average cycle time (created to done).
- **Overdue tasks** table and **Workload by person**.
- **Export (CSV)** buttons for *tasks*, *overdue* and *workload*. Files open in Excel. Text that could be mistaken for a formula is made safe automatically.

What you see depends on your role: admins see any project; a Project Manager sees projects they manage; a Team Lead sees projects they belong to; a Member sees only their own tasks; a Viewer has no reports.

### 5.9 Notifications

The bell in the top bar shows the number of unread notifications (it refreshes every 30 seconds). Click one to open the task and mark it read. **Mark all read** clears everything.

| You are notified when | Who is told |
|---|---|
| A task is assigned to you | The assignee |
| A task is reassigned | The new assignee |
| Someone comments | Everyone watching the task, except the commenter |
| A task is completed | The reporter, the project manager and team leads in the project |
| A finished task is reopened | The assignee and the reporter |
| A member asks for reassignment | The project manager and team leads |
| A due date is within 2 days | The assignee |
| A task is overdue | The assignee, the project manager and team leads (once per day) |
| You are added to a project | You |

The due-date check runs automatically every 15 minutes while the API is running. E-mail copies are sent only when a mail server is configured (see section 11); otherwise they are printed in the API terminal.

### 5.10 Settings & Administration (Organization Admin only)

| Tab | Purpose |
|---|---|
| **Organization** | Rename the company; see counts of people, projects, teams and departments. |
| **Audit log** | A permanent record of sign-ins (and failed attempts), invitations, role changes, project changes, deletions and report exports, with who, when and from which IP. Filter by category. It cannot be edited or erased, even by an administrator. |
| **Workflow** | Shows the standard six statuses every project uses. (Custom workflows come in a later phase.) |
| **Security** | A summary of the protections in place. |

### 5.11 Organizations (Super Admin only)

Lists every company with its number of people and projects. **New organization** creates a company and invites its administrator. **Suspend** blocks all of a company's users from signing in (their data is kept); **Reactivate** restores access.

---

## 6. Roles and permissions

| Action | Org Admin | Project Manager | Team Lead | Member | Viewer |
|---|---|---|---|---|---|
| See dashboards and the projects they have access to | Yes | Yes | Yes | Yes | Yes |
| Create projects | Yes | Yes | No | No | No |
| Edit / archive a project | Any | Only projects they manage | No | No | No |
| Change project members | Any | Only projects they manage | No | No | No |
| Invite people | Any role | Team Lead, Member, Viewer | No | No | No |
| Edit, deactivate people; change roles | Yes | No | No | No | No |
| Departments, teams, organization settings, audit log | Yes | No | No | No | No |
| Create tasks | Yes | Yes | Yes | Yes | No |
| Assign and reassign tasks | Yes | Yes | Yes | Only to themselves (or **request reassignment**) | No |
| Edit a task | Any | Tasks in their projects | Tasks in their projects | Tasks assigned to or reported by them | No |
| Move a task to *Done* | Yes | Yes | Yes | Own tasks | No |
| Move a task **out of** *Done* (reopen) | Yes | Yes | Yes | No | No |
| Delete a task | Yes | Yes (their projects) | Only tasks they reported | No | No |
| Comment | Yes | Yes | Yes | Yes | No |
| Watch / unwatch | Yes | Yes | Yes | Yes | Yes |
| View project reports | All | Projects they manage | Projects they belong to | Their own tasks only | No |

**Who can see which project:** admins see all projects in the company. Everyone else sees the projects they manage or belong to, plus any project marked *visible to the whole organization* (read-only unless they are a member). A **private** project they are not in simply does not exist for them.

The **Super Admin** is separate from all of this: it manages companies and cannot see inside them.

The interface hides what you cannot do, but the server enforces every rule as well.

---

## 7. Everyday workflows

### Workflow A – Onboard a company

1. **Super Admin:** *Organizations → New organization*; enter the company and administrator details; copy the invitation link.
2. **Administrator:** open the link in a private window, choose a password, **Activate account**.
3. *Teams & Members → Departments:* add departments. *Teams:* create teams.
4. *Teams & Members → Members → Invite:* invite managers, leads, members and viewers; open each link (or e-mail it) so each person sets a password.
5. Adjust roles and departments with **Edit**.

### Workflow B – Plan and run a project

1. **Project Manager:** *Projects → New project*: pick a manager and the team, set dates and visibility.
2. **Team Lead:** create **Epics** for the big requirements, then **Stories** and **Tasks** under them. Assign each to someone and set due dates and estimates.
3. **Team:** work the tasks (workflow C).
4. **Team Lead:** review work that reaches *In Review*, send it back or move it to *Done*.
5. **Project Manager:** watch the project's **health**, **Reports** and **Dashboard**; reassign overdue work; at the end set the project status to *Completed* or **Archive** it.

### Workflow C – Do the work (a team member)

1. Open **My Tasks** and click a task.
2. Read the description and acceptance criteria. Move it to **In Progress** (task page or board).
3. Update the estimate if needed; add comments and questions for others.
4. When finished, move it to **In Review** (or **Testing**); the lead reviews and moves it to **Done**.
5. Overloaded? Open the task and choose **Request reassignment** with a reason. Your project manager and leads are notified.

### Workflow D – Handle a bug

1. A tester creates a task of type **Bug** with steps to reproduce, expected and actual results in the description; sets priority (Critical for blockers).
2. Assign it to a developer. They move it to **In Progress**, fix it, then move it to **Testing**.
3. The tester retests: **Done** if fixed. If it still fails, a lead moves it back (reopen) with a comment.
4. Open and critical bugs are counted on the Dashboard.

### Workflow E – Weekly review (a manager)

1. **Dashboard:** click **Overdue**; reassign or re-date each late task.
2. *Reports* on each project: check the overdue and workload tables for people with too much open work.
3. **Export** the tasks CSV for the status meeting or for management.
4. Read **Recent activity** and the project **Activity** tab for what changed.

---

## 8. Rules worth knowing

- **Task IDs never repeat.** Deleted tasks disappear from lists but their numbers are never reused.
- **A project key cannot be changed** after creation.
- **Archived projects are read-only** (no new tasks, edits or comments) until restored.
- **People with open tasks cannot be removed from a project** until the tasks are reassigned.
- **A project manager's role cannot be taken away** while they still manage an active project.
- **Dates** are plain calendar dates. A task is *overdue* from the day after its due date while it is not done.
- **Sessions:** you stay signed in across page reloads for up to 7 days. Signing out ends the session on the server.
- **Deactivating** a person revokes their access at once but keeps everything they did.
- **Deleting a task** is a soft delete: it leaves boards and lists; the deletion is recorded in the audit log.
- **Sample data** cannot be wiped with one click (the audit log is permanent by design). To retire a sample company, **suspend** it as Super Admin.

---

## 9. What is not included yet

Built to the first-release definition in your requirements document (section 18). Planned for later phases and **not** in this version:

- **Phase 2:** sprints, backlog, story points, burndown and velocity charts, task dependencies, Gantt/timeline and calendar views.
- **Phase 3:** a dedicated bug lifecycle (severity, environment, retest cycle), file attachments, release tracking.
- **Phase 4:** time tracking and timesheets, resource utilisation, Excel and PDF export (CSV is available now), real-time push updates.
- **Phase 5:** custom workflows, custom fields and issue types, automation rules, SSO / multi-factor sign-in, public API keys, subscription plans.

The full requirement-by-requirement status is in [`REQUIREMENTS-ANALYSIS.md`](REQUIREMENTS-ANALYSIS.md).

---

## 10. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| The page does not open at all | The servers are not running. Start both (section 1). |
| "Invalid email or password" | Check for a typo. The password is case-sensitive. Sample accounts all use `Bharat@2026`. Use the Super Admin only at `admin@projectflow.local`. |
| Super Admin sees only "Organizations" | Correct by design. Sign in as a company administrator to see projects. |
| Signed out unexpectedly | Your session ended or you were deactivated. Sign in again. |
| "You are not allowed to modify this task" | A Member can edit only tasks assigned to or reported by them. Ask a Team Lead or Project Manager. |
| A card jumps back on the board | The move was refused (for example reopening a *Done* task needs a Team Lead). The message tells you why. |
| Cannot find a project | It may be private and you are not a member, or it is archived (tick *Show archived*). |
| No invitation e-mail arrives | No mail server is configured. Copy the link shown in the invite dialog instead. |
| Notifications look stale | The bell refreshes every 30 seconds; reload the page to refresh immediately. |
| Port 3000 or 5173 already in use | Another copy is running. Close the old terminal (Ctrl + C) and start again. |
| API will not start: "Invalid environment configuration" | `backend\.env` is missing a value. Compare it with `.env.example`. |
| API will not start: database authentication failed | The password in `DATABASE_URL` is wrong. Run `npm run db:configure` in `backend`. |
| DBeaver does not list `projectflow` | Edit the connection and tick **Show all databases** (or set Database to `projectflow`), then press F5. |

---

## 11. For whoever maintains it

**Where the data lives:** PostgreSQL 18 on this PC (`localhost:5432`), database **`projectflow`**, schema **`public`**. Files: `C:\Program Files\PostgreSQL\18\data`. The automated tests use a separate schema, `pf_test`, in the same database and never touch `public`.

**Project layout**

| Folder | Contents |
|---|---|
| `backend` | The API (NestJS, Prisma, PostgreSQL). `src` = code, `prisma` = schema, migrations and sample data, `test` = automated tests |
| `frontend` | The web app (React, TypeScript, Vite, Tailwind). `src` = code, `e2e` = browser tests |
| `docs` | This guide, the requirement analysis and traceability matrix, the database diagram |

**Useful commands** (run inside `backend` unless stated)

| Command | What it does |
|---|---|
| `npm run dev` | Start the API with automatic reload |
| `npm run db:configure` | Safely set the database login in `.env` (tests the connection first) |
| `npx prisma migrate deploy` | Create or update the database tables |
| `npm run db:seed` | Create the Super Admin from `.env` |
| `npm run db:seed:demo` | Load the sample companies (skips any already loaded) |
| `npm test` | Unit tests |
| `npm run test:e2e` | API tests (115) against the isolated `pf_test` schema |
| `npm run typecheck` | Type checks |
| in `frontend`: `npm run dev` / `npm run build` / `npm run test:e2e` | Start the app / production build / browser tests (see the README for the full recipe) |

**Configuration** is in `backend\.env` (never commit it): database URL, token secret, Super Admin login, and optional mail settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). Once SMTP is set, invitations, resets and notification e-mails are sent for real.

**Security in short:** passwords are stored only as salted scrypt hashes; sessions use a short-lived token plus a rotating http-only cookie; data is isolated per company on the server for every request; sign-in and reset endpoints are rate limited; the audit log is append-only at the database level.

More detail: [`README.md`](../README.md) (setup, tests, production notes), [`REQUIREMENTS-ANALYSIS.md`](REQUIREMENTS-ANALYSIS.md), [`ER-DIAGRAM.md`](ER-DIAGRAM.md).

---

## Appendix: every sample login

**Every account below uses the password in the last column.** These are fictional people at fictional companies on reserved example domains; e-mail can never be delivered to them.

### Bharat Tech Solutions Pvt Ltd

Domain: `@bharattech.example` · **JKRA** JLR K53 R2026x Automation · **BSW** Bug Spotter Website Development · **HRMS** HR Management Application · **EPD** Employee Portal Development · **PAYR** Payroll Integration Phase 1

| Name | Role | Designation | Sign in with | Password |
|---|---|---|---|---|
| Rajesh Kumar | Organization Admin | Director of Engineering | `rajesh.kumar@bharattech.example` | `Bharat@2026` |
| Priya Sharma | Project Manager | Senior Project Manager | `priya.sharma@bharattech.example` | `Bharat@2026` |
| Arjun Mehta | Project Manager | Delivery Manager | `arjun.mehta@bharattech.example` | `Bharat@2026` |
| Anita Desai | Team Lead | Engineering Lead, Backend | `anita.desai@bharattech.example` | `Bharat@2026` |
| Vikram Singh | Team Lead | QA Lead | `vikram.singh@bharattech.example` | `Bharat@2026` |
| Sneha Iyer | Member (developer / tester) | Senior Software Engineer | `sneha.iyer@bharattech.example` | `Bharat@2026` |
| Rohan Gupta | Member (developer / tester) | Software Engineer | `rohan.gupta@bharattech.example` | `Bharat@2026` |
| Kavya Nair | Member (developer / tester) | Frontend Developer | `kavya.nair@bharattech.example` | `Bharat@2026` |
| Aditya Verma | Member (developer / tester) | QA Engineer | `aditya.verma@bharattech.example` | `Bharat@2026` |
| Meera Reddy | Member (developer / tester) | Test Automation Engineer | `meera.reddy@bharattech.example` | `Bharat@2026` |
| Karthik Subramanian | Member (developer / tester) | DevOps Engineer | `karthik.subramanian@bharattech.example` | `Bharat@2026` |
| Pooja Joshi | Member (developer / tester) | UI/UX Designer | `pooja.joshi@bharattech.example` | `Bharat@2026` |
| Neha Kapoor | Member (developer / tester) | HR Business Partner | `neha.kapoor@bharattech.example` | `Bharat@2026` |
| Suresh Patel | Viewer (read-only) | VP Operations (programme sponsor) | `suresh.patel@bharattech.example` | `Bharat@2026` |

### Sahyadri Retail Pvt Ltd

Domain: `@sahyadriretail.example` · **MAPP** Sahyadri Mobile App Revamp · **WMS** Warehouse Management System · **FEST** Diwali Festive Sale Website · **GSTI** GST e-Invoicing Integration

| Name | Role | Designation | Sign in with | Password |
|---|---|---|---|---|
| Sandeep Kulkarni | Organization Admin | Chief Technology Officer | `sandeep.kulkarni@sahyadriretail.example` | `Bharat@2026` |
| Madhuri Joshi | Project Manager | Programme Manager | `madhuri.joshi@sahyadriretail.example` | `Bharat@2026` |
| Nitin Patil | Project Manager | E-commerce Product Manager | `nitin.patil@sahyadriretail.example` | `Bharat@2026` |
| Swati Deshmukh | Team Lead | Android Team Lead | `swati.deshmukh@sahyadriretail.example` | `Bharat@2026` |
| Omkar Bhosale | Team Lead | QA Lead | `omkar.bhosale@sahyadriretail.example` | `Bharat@2026` |
| Tejas Shinde | Member (developer / tester) | Backend Engineer | `tejas.shinde@sahyadriretail.example` | `Bharat@2026` |
| Rutuja Kamat | Member (developer / tester) | Android Developer | `rutuja.kamat@sahyadriretail.example` | `Bharat@2026` |
| Siddharth Rane | Member (developer / tester) | React Developer | `siddharth.rane@sahyadriretail.example` | `Bharat@2026` |
| Pallavi More | Member (developer / tester) | QA Engineer | `pallavi.more@sahyadriretail.example` | `Bharat@2026` |
| Aniket Gaikwad | Member (developer / tester) | Warehouse Systems Analyst | `aniket.gaikwad@sahyadriretail.example` | `Bharat@2026` |
| Vandana Pawar | Viewer (read-only) | Head of Retail Operations | `vandana.pawar@sahyadriretail.example` | `Bharat@2026` |

### Kaveri Healthcare Services

Domain: `@kaverihealth.example` · **PPORT** Patient Portal and Mobile App · **LIS** Laboratory Information System · **PHARM** Pharmacy Inventory and Billing · **TELE** Telemedicine Platform

| Name | Role | Designation | Sign in with | Password |
|---|---|---|---|---|
| Ramesh Hegde | Organization Admin | Chief Information Officer | `ramesh.hegde@kaverihealth.example` | `Bharat@2026` |
| Lakshmi Narayanan | Project Manager | Senior Project Manager | `lakshmi.narayanan@kaverihealth.example` | `Bharat@2026` |
| Shruti Bhat | Project Manager | Clinical Informatics Manager | `shruti.bhat@kaverihealth.example` | `Bharat@2026` |
| Manjunath Gowda | Team Lead | Technical Lead | `manjunath.gowda@kaverihealth.example` | `Bharat@2026` |
| Divya Rao | Team Lead | QA Lead | `divya.rao@kaverihealth.example` | `Bharat@2026` |
| Chetan Shetty | Member (developer / tester) | Java Developer | `chetan.shetty@kaverihealth.example` | `Bharat@2026` |
| Anusha Krishnan | Member (developer / tester) | Frontend Developer | `anusha.krishnan@kaverihealth.example` | `Bharat@2026` |
| Harish Murthy | Member (developer / tester) | Integration Engineer (HL7 / FHIR) | `harish.murthy@kaverihealth.example` | `Bharat@2026` |
| Bhavana Kamath | Member (developer / tester) | QA Analyst | `bhavana.kamath@kaverihealth.example` | `Bharat@2026` |
| Yashwanth Naik | Member (developer / tester) | DevOps Engineer | `yashwanth.naik@kaverihealth.example` | `Bharat@2026` |
| Dr. Sunita Prabhu | Viewer (read-only) | Medical Director | `sunita.prabhu@kaverihealth.example` | `Bharat@2026` |

### Gangotri Finserv Ltd

Domain: `@gangotrifinserv.example` · **LOS** Loan Origination System · **KYC** KYC and AML Automation · **COLL** Collections Mobile App · **RBI** RBI Audit Readiness

| Name | Role | Designation | Sign in with | Password |
|---|---|---|---|---|
| Amit Chopra | Organization Admin | Head of Technology | `amit.chopra@gangotrifinserv.example` | `Bharat@2026` |
| Ritu Malhotra | Project Manager | Programme Director | `ritu.malhotra@gangotrifinserv.example` | `Bharat@2026` |
| Harpreet Kaur | Project Manager | Product Owner, Lending | `harpreet.kaur@gangotrifinserv.example` | `Bharat@2026` |
| Gaurav Saxena | Team Lead | Engineering Manager | `gaurav.saxena@gangotrifinserv.example` | `Bharat@2026` |
| Shalini Bansal | Team Lead | QA Manager | `shalini.bansal@gangotrifinserv.example` | `Bharat@2026` |
| Nikhil Agarwal | Member (developer / tester) | Senior Backend Engineer | `nikhil.agarwal@gangotrifinserv.example` | `Bharat@2026` |
| Tanvi Khanna | Member (developer / tester) | Full-stack Developer | `tanvi.khanna@gangotrifinserv.example` | `Bharat@2026` |
| Ishaan Tiwari | Member (developer / tester) | Data Engineer | `ishaan.tiwari@gangotrifinserv.example` | `Bharat@2026` |
| Ritika Sethi | Member (developer / tester) | QA Engineer | `ritika.sethi@gangotrifinserv.example` | `Bharat@2026` |
| Varun Bhatia | Member (developer / tester) | Security Engineer | `varun.bhatia@gangotrifinserv.example` | `Bharat@2026` |
| Deepak Sinha | Viewer (read-only) | Chief Risk Officer | `deepak.sinha@gangotrifinserv.example` | `Bharat@2026` |

