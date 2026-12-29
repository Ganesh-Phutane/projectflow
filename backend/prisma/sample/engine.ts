/**
 * Generic loader for sample organizations. A dataset (see the other files in this folder) describes
 * people, teams, projects, tasks and comments; this engine writes them the same way the real API would:
 * task keys come from a per-project counter, every task gets a "created" history row plus one row per
 * status change, completed tasks have a completion date, reporter + assignee + commenters watch their
 * tasks, and new projects get the default workflow. Notifications are derived from the data itself.
 *
 * Everything for one organization is written in ONE transaction: a failure leaves nothing behind.
 * Dates are relative to "today", so there is always overdue, due-soon and recently finished work.
 */
import { IssueType, NotificationType, Prisma, PrismaClient, Priority, ProjectCategory, ProjectStatus, ProjectVisibility, Role, StatusCategory } from '@prisma/client';
import { DEFAULT_STATUSES } from '../../src/projects/projects.service';

export interface UserDef {
  key: string;
  name: string;
  email: string; // local part; the dataset domain is appended
  role: Role;
  designation: string;
  department: string;
  lastSeenDaysAgo: number | null;
}
export interface TeamDef { name: string; description: string; department: string; lead: string; members: string[] }
export interface ProjectDef {
  key: string;
  name: string;
  description: string;
  category: ProjectCategory;
  priority: Priority;
  status: ProjectStatus;
  visibility: ProjectVisibility;
  startOffset: number; // days relative to today
  endOffset: number | null;
  manager: string;
  reviewer: string; // moves finished work to Done
  members: string[];
}
export interface IssueDef {
  ref: string;
  project: string;
  type: IssueType;
  summary: string;
  description?: string;
  priority: Priority;
  reporter: string;
  assignee?: string;
  parent?: string; // ref of an earlier issue
  due?: number; // days relative to today (negative = overdue)
  start?: number;
  estimate?: number;
  labels?: string[];
  createdDaysAgo: number;
  /** status changes after creation, oldest first: [status name, days ago]. Creation status is always "Open". */
  path?: Array<[string, number]>;
  extra?: Array<{ field: string; from: string | null; to: string | null; actor: string; daysAgo: number }>;
}
export interface CommentDef { issue: string; author: string; body: string; daysAgo: number }
export interface OrgDataset {
  name: string;
  slug: string;
  domain: string;
  adminKey: string;
  departments: Array<{ name: string; description: string }>;
  users: UserDef[];
  teams: TeamDef[];
  projects: ProjectDef[];
  issues: IssueDef[];
  comments: CommentDef[];
}

/** A task that went through the whole workflow and was closed `createdDaysAgo - 11` days ago. */
export const doneAfter = (createdDaysAgo: number): Array<[string, number]> => [
  ['To Do', createdDaysAgo - 1],
  ['In Progress', createdDaysAgo - 4],
  ['In Review', createdDaysAgo - 9],
  ['Done', createdDaysAgo - 11],
];

const DAY = 86_400_000;
const midnightUtc = () => {
  const n = new Date();
  return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate());
};
/** A timestamp `daysAgo` days back at `hour` o'clock UTC; never in the future. */
const at = (daysAgo: number, hour = 9) => new Date(Math.min(Date.now() - 60_000, midnightUtc() - daysAgo * DAY + hour * 3_600_000));
/** A date-only value (UTC midnight) `offset` days from today, for @db.Date columns. */
const dateOnly = (offset: number) => new Date(midnightUtc() + offset * DAY);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export const emailOf = (ds: OrgDataset, key: string) => `${ds.users.find((u) => u.key === key)!.email}@${ds.domain}`;

export interface LoadResult {
  status: 'loaded' | 'exists';
  users?: number;
  teams?: number;
  projects?: number;
  issues?: number;
  comments?: number;
  notifications?: number;
}

export async function loadDataset(prisma: PrismaClient, ds: OrgDataset, passwordHash: string): Promise<LoadResult> {
  if (await prisma.organization.findUnique({ where: { slug: ds.slug }, select: { id: true } })) return { status: 'exists' };
  const clash = await prisma.user.findMany({ where: { email: { in: ds.users.map((u) => emailOf(ds, u.key)) } }, select: { email: true } });
  if (clash.length) throw new Error(`${ds.name}: these e-mail addresses are already used outside this organization: ${clash.map((c) => c.email).join(', ')}. Nothing was changed.`);

  return prisma.$transaction(
    async (tx) => {
      const org = await tx.organization.create({ data: { name: ds.name, slug: ds.slug, createdAt: at(180) } });
      const orgId = org.id;

      // ---- departments, users, teams ----------------------------------------------------------
      const departments = new Map<string, string>();
      for (const d of ds.departments) departments.set(d.name, (await tx.department.create({ data: { organizationId: orgId, name: d.name, description: d.description } })).id);

      const userId = new Map<string, string>();
      for (const u of ds.users) {
        const dep = departments.get(u.department);
        if (!dep) throw new Error(`${ds.name}: unknown department "${u.department}" for ${u.name}`);
        const row = await tx.user.create({
          data: {
            organizationId: orgId,
            email: emailOf(ds, u.key),
            name: u.name,
            role: u.role,
            designation: u.designation,
            departmentId: dep,
            passwordHash,
            lastLoginAt: u.lastSeenDaysAgo === null ? null : at(u.lastSeenDaysAgo, 5),
            createdAt: at(175),
          },
        });
        userId.set(u.key, row.id);
      }
      const uid = (k: string) => {
        const id = userId.get(k);
        if (!id) throw new Error(`${ds.name}: unknown person "${k}"`);
        return id;
      };
      const nameOf = (k: string) => ds.users.find((u) => u.key === k)!.name;

      const teamRows: Array<{ id: string; name: string; size: number }> = [];
      for (const t of ds.teams) {
        const team = await tx.team.create({
          data: {
            organizationId: orgId,
            name: t.name,
            description: t.description,
            departmentId: departments.get(t.department),
            leadId: uid(t.lead),
            members: { create: [...new Set([t.lead, ...t.members])].map((k) => ({ userId: uid(k), organizationId: orgId })) },
          },
        });
        teamRows.push({ id: team.id, name: t.name, size: new Set([t.lead, ...t.members]).size });
      }

      // ---- projects with the default workflow ---------------------------------------------------
      interface Runtime { id: string; def: ProjectDef; counter: number; statuses: Map<string, { id: string; category: StatusCategory }> }
      const projects = new Map<string, Runtime>();
      for (const def of ds.projects) {
        const members = [...new Set([def.manager, def.reviewer, ...def.members])];
        const p = await tx.project.create({
          data: {
            organizationId: orgId,
            name: def.name,
            key: def.key,
            description: def.description,
            managerId: uid(def.manager),
            category: def.category,
            priority: def.priority,
            status: def.status,
            visibility: def.visibility,
            startDate: dateOnly(def.startOffset),
            endDate: def.endOffset === null ? null : dateOnly(def.endOffset),
            createdById: uid(def.manager),
            updatedById: uid(def.manager),
            createdAt: at(Math.max(-def.startOffset, 1)),
            members: { create: members.map((k) => ({ userId: uid(k), organizationId: orgId })) },
            statuses: { create: DEFAULT_STATUSES.map((s, position) => ({ ...s, position, organizationId: orgId })) },
          },
          include: { statuses: true },
        });
        projects.set(def.key, { id: p.id, def, counter: 0, statuses: new Map(p.statuses.map((s) => [s.name, { id: s.id, category: s.category }])) });
      }

      // ---- labels --------------------------------------------------------------------------------
      const labelId = new Map<string, string>();
      for (const name of [...new Set(ds.issues.flatMap((i) => i.labels ?? []))].sort()) {
        labelId.set(name, (await tx.label.create({ data: { organizationId: orgId, name } })).id);
      }

      // ---- issues + history + watchers ----------------------------------------------------------
      interface Made { id: string; key: string; summary: string; projectId: string; done: boolean; lastEventDaysAgo: number; def: IssueDef }
      const made = new Map<string, Made>();
      for (const s of ds.issues) {
        const proj = projects.get(s.project);
        if (!proj) throw new Error(`${ds.name}: task "${s.ref}" refers to unknown project ${s.project}`);
        const number = ++proj.counter; // same rule as the API: the project's counter is the source of task numbers
        const key = `${proj.def.key}-${number}`;
        const path = s.path ?? [];
        const finalName = path.length ? path[path.length - 1]![0] : 'Open';
        const status = proj.statuses.get(finalName);
        if (!status) throw new Error(`${ds.name}: unknown status "${finalName}" for ${s.ref}`);
        const lastEventDaysAgo = path.length ? path[path.length - 1]![1] : s.createdDaysAgo;
        const createdAt = at(s.createdDaysAgo, 9);
        const lastEvent = path.length ? at(lastEventDaysAgo, 15) : createdAt;
        const reporter = uid(s.reporter);
        const assignee = s.assignee ? uid(s.assignee) : null;

        const issue = await tx.issue.create({
          data: {
            organizationId: orgId,
            projectId: proj.id,
            number,
            type: s.type,
            summary: s.summary,
            description: s.description,
            statusId: status.id,
            priority: s.priority,
            assigneeId: assignee,
            reporterId: reporter,
            parentId: s.parent ? made.get(s.parent)!.id : null,
            startDate: s.start === undefined ? null : dateOnly(s.start),
            dueDate: s.due === undefined ? null : dateOnly(s.due),
            estimateHours: s.estimate ?? null,
            completedAt: status.category === StatusCategory.DONE ? lastEvent : null,
            createdAt,
            updatedAt: lastEvent,
            createdById: reporter,
            updatedById: assignee ?? reporter,
          },
        });
        made.set(s.ref, { id: issue.id, key, summary: s.summary, projectId: proj.id, done: status.category === StatusCategory.DONE, lastEventDaysAgo, def: s });

        const history: Prisma.IssueHistoryCreateManyInput[] = [{ organizationId: orgId, issueId: issue.id, actorId: reporter, field: 'created', newValue: key, createdAt }];
        let previous = 'Open';
        for (const [name, daysAgo] of path) {
          history.push({
            organizationId: orgId,
            issueId: issue.id,
            actorId: name === 'Done' ? uid(proj.def.reviewer) : (assignee ?? reporter), // reviewer closes work, owner moves it otherwise
            field: 'status',
            oldValue: previous,
            newValue: name,
            createdAt: at(daysAgo, 15),
          });
          previous = name;
        }
        for (const e of s.extra ?? []) history.push({ organizationId: orgId, issueId: issue.id, actorId: uid(e.actor), field: e.field, oldValue: e.from, newValue: e.to, createdAt: at(e.daysAgo, 11) });
        await tx.issueHistory.createMany({ data: history });

        const issueLabelIds = (s.labels ?? []).map((l) => labelId.get(l)!);
        if (issueLabelIds.length) await tx.issueLabel.createMany({ data: issueLabelIds.map((id) => ({ issueId: issue.id, labelId: id, organizationId: orgId })) });
        await tx.watcher.createMany({ data: [...new Set([reporter, ...(assignee ? [assignee] : [])])].map((userId) => ({ issueId: issue.id, userId, organizationId: orgId })) });
      }
      for (const proj of projects.values()) {
        // the counter must equal the highest task number or the next real task would reuse a key
        await tx.project.update({ where: { id: proj.id }, data: { issueCounter: proj.counter } });
      }

      // ---- comments (commenters follow the task, as in the API) ----------------------------------
      for (const c of ds.comments) {
        const issue = made.get(c.issue);
        if (!issue) throw new Error(`${ds.name}: comment refers to unknown task ${c.issue}`);
        await tx.issueComment.create({ data: { organizationId: orgId, issueId: issue.id, authorId: uid(c.author), body: c.body, createdAt: at(c.daysAgo, 13) } });
        await tx.watcher.createMany({ data: [{ issueId: issue.id, userId: uid(c.author), organizationId: orgId }], skipDuplicates: true });
      }

      // ---- notifications, derived from the data ---------------------------------------------------
      const notes: Prisma.NotificationCreateManyInput[] = [];
      const push = (to: string, type: NotificationType, title: string, issueRef: string | null, read: boolean, daysAgo: number, body?: string | null) => {
        const i = issueRef ? made.get(issueRef) : undefined;
        notes.push({
          organizationId: orgId,
          userId: uid(to),
          type,
          title,
          body: body === undefined ? (i?.summary ?? null) : body,
          issueId: i?.id ?? null,
          projectId: i?.projectId ?? null,
          readAt: read ? at(Math.max(daysAgo - 1, 0), 10) : null,
          createdAt: at(daysAgo, 10),
        });
      };
      for (const [ref, m] of made) {
        const s = m.def;
        if (s.assignee && !m.done && s.due !== undefined) {
          const manager = projects.get(s.project)!.def.manager;
          if (s.due < 0) {
            push(s.assignee, NotificationType.TASK_OVERDUE, `${m.key} is overdue (was due ${iso(dateOnly(s.due))})`, ref, false, 0);
            if (s.due <= -2 && manager !== s.assignee) push(manager, NotificationType.TASK_OVERDUE, `${m.key} is overdue (was due ${iso(dateOnly(s.due))})`, ref, false, 1);
          } else if (s.due <= 3) {
            push(s.assignee, NotificationType.TASK_DUE_SOON, `${m.key} is due ${iso(dateOnly(s.due))}`, ref, false, 0);
          }
        }
        if (s.assignee && s.assignee !== s.reporter && s.createdDaysAgo <= 10) push(s.assignee, NotificationType.TASK_ASSIGNED, `${m.key} was assigned to you`, ref, s.createdDaysAgo > 6, s.createdDaysAgo);
        if (m.done && m.lastEventDaysAgo <= 20 && s.reporter !== s.assignee) push(s.reporter, NotificationType.TASK_COMPLETED, `${m.key} was completed`, ref, true, m.lastEventDaysAgo);
      }
      for (const c of ds.comments) {
        const m = made.get(c.issue)!;
        for (const to of new Set([m.def.assignee, m.def.reporter])) {
          if (to && to !== c.author) push(to, NotificationType.TASK_COMMENT, `${nameOf(c.author)} commented on ${m.key}`, c.issue, c.daysAgo > 3, c.daysAgo, c.body);
        }
      }
      for (const p of projects.values()) {
        for (const k of new Set([p.def.reviewer, ...p.def.members])) {
          if (k !== p.def.manager) push(k, NotificationType.PROJECT_ADDED, `You were added to project ${p.def.key} – ${p.def.name}`, null, true, Math.max(-p.def.startOffset, 1), null);
        }
      }
      await tx.notification.createMany({ data: notes });

      // ---- audit trail (append-only table) ---------------------------------------------------------
      const meta = { source: 'sample-data' };
      const audit = (action: string, actor: string | null, entityType: string, entityId: string, metadata: Prisma.InputJsonValue, daysAgo: number): Prisma.AuditLogCreateManyInput => ({
        organizationId: orgId,
        actorId: actor ? uid(actor) : null,
        action,
        entityType,
        entityId,
        metadata,
        createdAt: at(daysAgo, 8),
      });
      await tx.auditLog.createMany({
        data: [
          audit('organization.created', null, 'organization', orgId, { ...meta, name: ds.name, slug: ds.slug }, 180),
          ...ds.users.filter((u) => u.key !== ds.adminKey).map((u) => audit('user.invited', ds.adminKey, 'user', uid(u.key), { ...meta, email: emailOf(ds, u.key), role: u.role }, 175)),
          ...[...departments.entries()].map(([name, id]) => audit('department.created', ds.adminKey, 'department', id, { ...meta, name }, 174)),
          ...teamRows.map((t) => audit('team.created', ds.adminKey, 'team', t.id, { ...meta, name: t.name, members: t.size }, 173)),
          ...[...projects.values()].map((p) => audit('project.created', p.def.manager, 'project', p.id, { ...meta, key: p.def.key, name: p.def.name, members: new Set([p.def.manager, p.def.reviewer, ...p.def.members]).size }, Math.max(-p.def.startOffset, 1))),
        ],
      });

      return { status: 'loaded' as const, users: ds.users.length, teams: teamRows.length, projects: projects.size, issues: made.size, comments: ds.comments.length, notifications: notes.length };
    },
    { maxWait: 15_000, timeout: 180_000 },
  );
}
