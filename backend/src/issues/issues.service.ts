import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { IssueType, NotificationType, Prisma, Role, StatusCategory } from '@prisma/client';
import { AccessService, ISSUE_KEY_RE, ProjectWithAccess } from '../access/access.module';
import { AuditService } from '../audit/audit.module';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { ClientInfo } from '../common/decorators';
import { parseDateOnly, todayUtc, toDateOnly } from '../common/dates';
import { pageArgs } from '../common/pagination';
import { escapeLike } from '../common/search';
import { Policy } from '../common/policy';
import { NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  BulkUpdateDto,
  CommentDto,
  CreateIssueDto,
  IssueQuery,
  ReassignmentRequestDto,
  UpdateIssueDto,
} from './dto/issues.dto';

export const issueInclude = {
  project: { select: { id: true, key: true, name: true } },
  status: { select: { id: true, name: true, category: true } },
  assignee: { select: { id: true, name: true } },
  reporter: { select: { id: true, name: true } },
  parent: { select: { id: true, number: true, summary: true, type: true, project: { select: { key: true } } } },
  labels: { select: { label: { select: { name: true } } } },
  _count: { select: { comments: { where: { deletedAt: null } }, children: { where: { deletedAt: null } } } },
} satisfies Prisma.IssueInclude;

type IssueRow = Prisma.IssueGetPayload<{ include: typeof issueInclude }>;

export const issueKey = (i: { number: number; project: { key: string } }) => `${i.project.key}-${i.number}`;

export function serializeIssue(i: IssueRow, today = todayUtc()) {
  const { labels, parent, _count, organizationId: _o, deletedAt: _d, createdById: _c, updatedById: _u, ...rest } = i;
  return {
    ...rest,
    key: issueKey(i),
    startDate: toDateOnly(i.startDate),
    dueDate: toDateOnly(i.dueDate),
    labels: labels.map((l) => l.label.name).sort(),
    parent: parent ? { id: parent.id, key: issueKey({ number: parent.number, project: parent.project }), summary: parent.summary, type: parent.type } : null,
    commentCount: _count.comments,
    subtaskCount: _count.children,
    isOverdue: !!i.dueDate && i.dueDate < today && i.status.category !== StatusCategory.DONE,
  };
}

const normalizeLabels = (labels: string[] | undefined) =>
  [...new Set((labels ?? []).map((l) => l.trim().toLowerCase()).filter(Boolean))];

const clip = (s: string | null | undefined, n = 200) => (s == null ? null : s.length > n ? `${s.slice(0, n)}…` : s);

@Injectable()
export class IssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------------ helpers
  private async load(user: AuthUser, idOrKey: string) {
    const ref = await this.access.getIssueRef(user, idOrKey);
    const issue = await this.prisma.issue.findUniqueOrThrow({ where: { id: ref.id }, include: issueInclude });
    const project = await this.access.getProject(user, issue.projectId);
    const statuses = await this.prisma.issueStatus.findMany({
      where: { projectId: project.id },
      orderBy: { position: 'asc' },
      select: { id: true, name: true, category: true, position: true },
    });
    return { issue, project, statuses };
  }

  private permissions(user: AuthUser, issue: IssueRow, project: ProjectWithAccess) {
    const live = !project.archivedAt;
    const ref = { assigneeId: issue.assigneeId, reporterId: issue.reporterId };
    return {
      canEdit: live && Policy.canUpdateIssue(user.role, user.id, ref, project.isMember),
      canAssign: live && project.isMember && Policy.canAssign(user.role),
      canDelete: live && Policy.canDeleteIssue(user.role, user.id, ref, project.isMember),
      canReopen: live && project.isMember && Policy.canReopen(user.role) && issue.status.category === StatusCategory.DONE,
      canComment: live && project.isMember && Policy.canComment(user.role),
      canRequestReassignment: live && Policy.canRequestReassignment(user.role) && issue.assigneeId === user.id,
    };
  }

  private assertProjectMember(project: ProjectWithAccess, userId: string, what: string) {
    if (!project.members.some((m) => m.userId === userId) && project.managerId !== userId) {
      throw new BadRequestException(`${what} must be a member of project ${project.key}`);
    }
  }

  private async validateParent(orgId: string, projectId: string, type: IssueType, parentId: string | null | undefined, selfId?: string) {
    if (type === IssueType.EPIC) {
      if (parentId) throw new BadRequestException('An epic cannot have a parent');
      return null;
    }
    if (!parentId) {
      if (type === IssueType.SUBTASK) throw new BadRequestException('A subtask needs a parent task');
      return null;
    }
    if (parentId === selfId) throw new BadRequestException('A task cannot be its own parent');
    const parent = await this.prisma.issue.findFirst({ where: { id: parentId, organizationId: orgId, projectId, deletedAt: null }, select: { type: true } });
    if (!parent) throw new BadRequestException('Parent must be an existing task in the same project');
    if (parent.type === IssueType.SUBTASK) throw new BadRequestException('A subtask cannot be a parent');
    if (type === IssueType.SUBTASK && parent.type === IssueType.EPIC) throw new BadRequestException('Subtasks belong under a task, not directly under an epic');
    if (type !== IssueType.SUBTASK && parent.type !== IssueType.EPIC) throw new BadRequestException('Only an epic can contain this type of work item; use a subtask for smaller work under a task');
    return parentId;
  }

  private checkDates(start: Date | null | undefined, due: Date | null | undefined) {
    if (start && due && due < start) throw new BadRequestException('dueDate cannot be before startDate');
  }

  private async setLabels(tx: Prisma.TransactionClient, orgId: string, issueId: string, names: string[]) {
    await tx.issueLabel.deleteMany({ where: { issueId } });
    for (const name of names) {
      const label = await tx.label.upsert({ where: { organizationId_name: { organizationId: orgId, name } }, create: { organizationId: orgId, name }, update: {} });
      await tx.issueLabel.create({ data: { issueId, labelId: label.id, organizationId: orgId } });
    }
  }

  private async leadsAndManager(project: ProjectWithAccess): Promise<string[]> {
    const leads = await this.prisma.projectMember.findMany({
      where: { projectId: project.id, user: { role: Role.TEAM_LEAD, isActive: true, deletedAt: null } },
      select: { userId: true },
    });
    return [project.managerId, ...leads.map((l) => l.userId)];
  }

  // ------------------------------------------------------------------- reads
  async list(user: AuthUser, q: IssueQuery) {
    const orgId = orgIdOf(user);
    const { skip, take, page, pageSize } = pageArgs(q);
    const today = todayUtc();
    const me = (v: string) => (v === 'me' ? user.id : v);
    const and: Prisma.IssueWhereInput[] = [];

    if (q.projectId?.length) {
      const ids = q.projectId.filter((v) => /^[0-9a-f-]{36}$/i.test(v));
      const keys = q.projectId.filter((v) => !ids.includes(v)).map((k) => k.toUpperCase());
      and.push({ OR: [...(ids.length ? [{ projectId: { in: ids } }] : []), ...(keys.length ? [{ project: { key: { in: keys } } }] : [])] });
    }
    if (q.statusId?.length) and.push({ statusId: { in: q.statusId } });
    if (q.statusCategory?.length) and.push({ status: { category: { in: q.statusCategory } } });
    if (q.assigneeId?.length) {
      const wantsNone = q.assigneeId.includes('unassigned');
      const ids = q.assigneeId.filter((v) => v !== 'unassigned').map(me);
      and.push({ OR: [...(ids.length ? [{ assigneeId: { in: ids } }] : []), ...(wantsNone ? [{ assigneeId: null }] : [])] });
    }
    if (q.reporterId?.length) and.push({ reporterId: { in: q.reporterId.map(me) } });
    if (q.priority?.length) and.push({ priority: { in: q.priority } });
    if (q.type?.length) and.push({ type: { in: q.type } });
    if (q.label?.length) and.push({ labels: { some: { label: { name: { in: q.label.map((l) => l.toLowerCase()) } } } } });
    if (q.parentId) and.push({ parentId: q.parentId });
    if (q.dueFrom || q.dueTo) {
      and.push({ dueDate: { ...(q.dueFrom ? { gte: parseDateOnly(q.dueFrom, 'dueFrom') } : {}), ...(q.dueTo ? { lte: parseDateOnly(q.dueTo, 'dueTo') } : {}) } });
    }
    if (q.createdFrom || q.createdTo) {
      and.push({ createdAt: { ...(q.createdFrom ? { gte: parseDateOnly(q.createdFrom, 'createdFrom') } : {}), ...(q.createdTo ? { lt: new Date(parseDateOnly(q.createdTo, 'createdTo').getTime() + 86_400_000) } : {}) } });
    }
    if (q.overdue) and.push({ dueDate: { lt: today }, status: { category: { not: StatusCategory.DONE } } });
    if (q.q?.trim()) {
      const term = q.q.trim();
      const m = ISSUE_KEY_RE.exec(term.toUpperCase());
      and.push({
        OR: [
          { summary: { contains: escapeLike(term), mode: 'insensitive' } },
          { description: { contains: escapeLike(term), mode: 'insensitive' } },
          ...(m ? [{ number: Number(m[2]), project: { key: m[1] } }] : []),
        ],
      });
    }

    const where: Prisma.IssueWhereInput = {
      organizationId: orgId,
      deletedAt: null,
      project: { AND: [this.access.visibleProjectsWhere(user), q.includeArchived ? {} : { archivedAt: null }] },
      ...(and.length ? { AND: and } : {}),
    };
    const dir = q.order ?? (q.sort === 'dueDate' || q.sort === 'priority' ? 'asc' : 'desc');
    const orderBy: Prisma.IssueOrderByWithRelationInput[] = [
      { [q.sort ?? 'createdAt']: dir } as Prisma.IssueOrderByWithRelationInput,
      { createdAt: 'desc' },
    ];
    const [rows, total] = await Promise.all([
      this.prisma.issue.findMany({ where, include: issueInclude, orderBy, skip, take }),
      this.prisma.issue.count({ where }),
    ]);
    return { items: rows.map((r) => serializeIssue(r, today)), total, page, pageSize };
  }

  async get(user: AuthUser, idOrKey: string) {
    const orgId = orgIdOf(user);
    const { issue, project, statuses } = await this.load(user, idOrKey);
    const [comments, history, watchers, children] = await Promise.all([
      this.prisma.issueComment.findMany({
        where: { issueId: issue.id, organizationId: orgId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true, body: true, createdAt: true, updatedAt: true, author: { select: { id: true, name: true } } },
      }),
      this.prisma.issueHistory.findMany({
        where: { issueId: issue.id, organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 200,
        select: { id: true, field: true, oldValue: true, newValue: true, createdAt: true, actor: { select: { id: true, name: true } } },
      }),
      this.prisma.watcher.findMany({ where: { issueId: issue.id, organizationId: orgId }, select: { user: { select: { id: true, name: true } } } }),
      this.prisma.issue.findMany({ where: { parentId: issue.id, organizationId: orgId, deletedAt: null }, include: issueInclude, orderBy: { number: 'asc' } }),
    ]);
    const today = todayUtc();
    return {
      ...serializeIssue(issue, today),
      description: issue.description,
      comments,
      history,
      watchers: watchers.map((w) => w.user),
      isWatching: watchers.some((w) => w.user.id === user.id),
      subtasks: children.map((c) => serializeIssue(c, today)),
      statuses,
      project: { id: project.id, key: project.key, name: project.name, archived: !!project.archivedAt },
      permissions: this.permissions(user, issue, project),
    };
  }

  // ------------------------------------------------------------------ create
  async create(user: AuthUser, dto: CreateIssueDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    if (!Policy.canCreateIssue(user.role)) throw new ForbiddenException('Your role cannot create tasks');
    const project = await this.access.getProject(user, dto.projectId);
    if (!project.isMember) throw new ForbiddenException('You are not a member of this project');
    if (project.archivedAt) throw new ConflictException('This project is archived');

    const statuses = await this.prisma.issueStatus.findMany({ where: { projectId: project.id }, orderBy: { position: 'asc' } });
    const status = dto.statusId ? statuses.find((s) => s.id === dto.statusId) : statuses[0];
    if (!status) throw new BadRequestException('Status does not belong to this project');

    if (dto.assigneeId) {
      if (!Policy.canAssign(user.role) && dto.assigneeId !== user.id) throw new ForbiddenException('Members can only assign tasks to themselves');
      this.assertProjectMember(project, dto.assigneeId, 'The assignee');
    }
    const parentId = await this.validateParent(orgId, project.id, dto.type, dto.parentId);
    const startDate = dto.startDate ? parseDateOnly(dto.startDate, 'startDate') : null;
    const dueDate = dto.dueDate ? parseDateOnly(dto.dueDate, 'dueDate') : null;
    this.checkDates(startDate, dueDate);
    const labels = normalizeLabels(dto.labels);
    const done = status.category === StatusCategory.DONE;

    const created = await this.prisma.$transaction(async (tx) => {
      // The row lock taken by this UPDATE makes the per-project counter safe under concurrency.
      const { issueCounter } = await tx.project.update({ where: { id: project.id }, data: { issueCounter: { increment: 1 } }, select: { issueCounter: true } });
      const issue = await tx.issue.create({
        data: {
          organizationId: orgId,
          projectId: project.id,
          number: issueCounter,
          type: dto.type,
          summary: dto.summary,
          description: dto.description,
          statusId: status.id,
          priority: dto.priority ?? 'MEDIUM',
          assigneeId: dto.assigneeId,
          reporterId: user.id,
          parentId,
          startDate,
          dueDate,
          estimateHours: dto.estimateHours,
          completedAt: done ? new Date() : null,
          createdById: user.id,
          updatedById: user.id,
        },
      });
      await this.setLabels(tx, orgId, issue.id, labels);
      const watchers = [...new Set([user.id, ...(dto.assigneeId ? [dto.assigneeId] : [])])];
      await tx.watcher.createMany({ data: watchers.map((userId) => ({ issueId: issue.id, userId, organizationId: orgId })) });
      await tx.issueHistory.create({ data: { organizationId: orgId, issueId: issue.id, actorId: user.id, field: 'created', newValue: `${project.key}-${issueCounter}` } });
      return issue;
    });

    if (dto.assigneeId) {
      await this.notifications.notify(orgId, [dto.assigneeId], {
        type: NotificationType.TASK_ASSIGNED,
        title: `${project.key}-${created.number} was assigned to you`,
        body: created.summary,
        issueId: created.id,
        projectId: project.id,
        actorId: user.id,
      });
    }
    return this.get(user, created.id);
  }

  // ------------------------------------------------------------------ update
  /** Applies a change set under the PRD rules; shared by single and bulk updates. */
  private async applyUpdate(user: AuthUser, idOrKey: string, dto: UpdateIssueDto, client: ClientInfo): Promise<string> {
    const orgId = orgIdOf(user);
    const { issue, project, statuses } = await this.load(user, idOrKey);
    if (project.archivedAt) throw new ConflictException('This project is archived');
    const ref = { assigneeId: issue.assigneeId, reporterId: issue.reporterId };
    if (!Policy.canUpdateIssue(user.role, user.id, ref, project.isMember)) {
      throw new ForbiddenException('You are not allowed to modify this task');
    }

    const hist: Array<{ field: string; oldValue: string | null; newValue: string | null }> = [];
    const data: Prisma.IssueUncheckedUpdateInput = { updatedById: user.id };
    const key = issueKey(issue);
    const notify: Array<() => Promise<void>> = [];

    if (dto.summary !== undefined && dto.summary !== issue.summary) {
      data.summary = dto.summary;
      hist.push({ field: 'summary', oldValue: clip(issue.summary), newValue: clip(dto.summary) });
    }
    if (dto.description !== undefined && (dto.description ?? null) !== issue.description) {
      data.description = dto.description;
      hist.push({ field: 'description', oldValue: clip(issue.description), newValue: clip(dto.description) });
    }
    if (dto.priority !== undefined && dto.priority !== issue.priority) {
      data.priority = dto.priority;
      hist.push({ field: 'priority', oldValue: issue.priority, newValue: dto.priority });
    }
    if (dto.estimateHours !== undefined && (dto.estimateHours ?? null) !== issue.estimateHours) {
      data.estimateHours = dto.estimateHours;
      hist.push({ field: 'estimate', oldValue: issue.estimateHours?.toString() ?? null, newValue: dto.estimateHours?.toString() ?? null });
    }

    // type / parent
    const newType = dto.type ?? issue.type;
    if (dto.type && dto.type !== issue.type) {
      const special = (t: IssueType) => t === IssueType.EPIC || t === IssueType.SUBTASK;
      if (special(dto.type) || special(issue.type)) throw new BadRequestException('A task cannot be converted to or from an epic or subtask. Create a new item instead.');
      data.type = dto.type;
      hist.push({ field: 'type', oldValue: issue.type, newValue: dto.type });
    }
    if (dto.parentId !== undefined || (dto.type && dto.type !== issue.type)) {
      const wanted = dto.parentId === undefined ? issue.parentId : dto.parentId;
      const parentId = await this.validateParent(orgId, project.id, newType, wanted, issue.id);
      if (parentId !== issue.parentId) {
        data.parentId = parentId;
        const label = async (id: string | null) => {
          if (!id) return null;
          const p = await this.prisma.issue.findUnique({ where: { id }, select: { number: true } });
          return p ? `${project.key}-${p.number}` : null;
        };
        hist.push({ field: 'parent', oldValue: await label(issue.parentId), newValue: await label(parentId) });
      }
    }

    // dates
    const start = dto.startDate === undefined ? undefined : dto.startDate === null ? null : parseDateOnly(dto.startDate, 'startDate');
    const due = dto.dueDate === undefined ? undefined : dto.dueDate === null ? null : parseDateOnly(dto.dueDate, 'dueDate');
    this.checkDates(start === undefined ? issue.startDate : start, due === undefined ? issue.dueDate : due);
    if (start !== undefined && toDateOnly(start) !== toDateOnly(issue.startDate)) {
      data.startDate = start;
      hist.push({ field: 'startDate', oldValue: toDateOnly(issue.startDate), newValue: toDateOnly(start) });
    }
    if (due !== undefined && toDateOnly(due) !== toDateOnly(issue.dueDate)) {
      data.dueDate = due;
      hist.push({ field: 'dueDate', oldValue: toDateOnly(issue.dueDate), newValue: toDateOnly(due) });
    }

    // status (moves between columns on the board) - reopening a finished task is restricted
    let becameDone = false;
    if (dto.statusId && dto.statusId !== issue.statusId) {
      const next = statuses.find((s) => s.id === dto.statusId);
      if (!next) throw new BadRequestException('Status does not belong to this project');
      const wasDone = issue.status.category === StatusCategory.DONE;
      const willBeDone = next.category === StatusCategory.DONE;
      if (wasDone && !willBeDone && !Policy.canReopen(user.role)) {
        throw new ForbiddenException('Only team leads, project managers and admins can reopen a completed task');
      }
      data.statusId = next.id;
      if (willBeDone && !wasDone) {
        data.completedAt = new Date();
        becameDone = true;
      } else if (wasDone && !willBeDone) {
        data.completedAt = null;
      }
      hist.push({ field: 'status', oldValue: issue.status.name, newValue: next.name });
    }

    // assignee
    let newAssignee: { id: string; name: string } | null | undefined;
    if (dto.assigneeId !== undefined && dto.assigneeId !== issue.assigneeId) {
      const selfPickup = dto.assigneeId === user.id && issue.assigneeId === null;
      if (!Policy.canAssign(user.role) && !selfPickup) {
        throw new ForbiddenException('You cannot change who a task is assigned to. Use "Request reassignment" instead.');
      }
      if (dto.assigneeId === null) {
        newAssignee = null;
      } else {
        this.assertProjectMember(project, dto.assigneeId, 'The assignee');
        const u = await this.prisma.user.findFirst({ where: { id: dto.assigneeId, organizationId: orgId, isActive: true, deletedAt: null }, select: { id: true, name: true } });
        if (!u) throw new BadRequestException('Assignee does not exist in this organization');
        newAssignee = u;
      }
      data.assigneeId = newAssignee?.id ?? null;
      hist.push({ field: 'assignee', oldValue: issue.assignee?.name ?? null, newValue: newAssignee?.name ?? null });
      if (newAssignee) {
        const nid = newAssignee.id;
        const type = issue.assigneeId ? NotificationType.TASK_REASSIGNED : NotificationType.TASK_ASSIGNED;
        notify.push(() =>
          this.notifications.notify(orgId, [nid], {
            type,
            title: `${key} was ${issue.assigneeId ? 're' : ''}assigned to you`,
            body: issue.summary,
            issueId: issue.id,
            projectId: project.id,
            actorId: user.id,
          }),
        );
      }
    }

    // labels
    let labels: string[] | undefined;
    if (dto.labels !== undefined) {
      labels = normalizeLabels(dto.labels);
      const current = issue.labels.map((l) => l.label.name).sort();
      if (JSON.stringify([...labels].sort()) !== JSON.stringify(current)) {
        hist.push({ field: 'labels', oldValue: current.join(', ') || null, newValue: labels.join(', ') || null });
      } else {
        labels = undefined;
      }
    }

    if (!hist.length) return issue.id;

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(data).length > 1) await tx.issue.update({ where: { id: issue.id }, data });
      else await tx.issue.update({ where: { id: issue.id }, data: { updatedById: user.id } });
      if (labels) await this.setLabels(tx, orgId, issue.id, labels);
      if (newAssignee) await tx.watcher.upsert({ where: { issueId_userId: { issueId: issue.id, userId: newAssignee.id } }, create: { issueId: issue.id, userId: newAssignee.id, organizationId: orgId }, update: {} });
      await tx.issueHistory.createMany({ data: hist.map((h) => ({ ...h, organizationId: orgId, issueId: issue.id, actorId: user.id })) });
    });

    if (becameDone) {
      const recipients = [issue.reporterId, ...(await this.leadsAndManager(project))];
      notify.push(() =>
        this.notifications.notify(orgId, recipients, {
          type: NotificationType.TASK_COMPLETED,
          title: `${key} was completed`,
          body: issue.summary,
          issueId: issue.id,
          projectId: project.id,
          actorId: user.id,
        }),
      );
    }
    for (const n of notify) await n();
    return issue.id;
  }

  async update(user: AuthUser, idOrKey: string, dto: UpdateIssueDto, client: ClientInfo) {
    const id = await this.applyUpdate(user, idOrKey, dto, client);
    return this.get(user, id);
  }

  async bulkUpdate(user: AuthUser, dto: BulkUpdateDto, client: ClientInfo) {
    const { ids, ...changes } = dto;
    if (changes.statusId === undefined && changes.assigneeId === undefined && changes.priority === undefined) {
      throw new BadRequestException('Provide at least one of statusId, assigneeId or priority');
    }
    const failed: Array<{ id: string; error: string }> = [];
    let updated = 0;
    for (const id of new Set(ids)) {
      try {
        await this.applyUpdate(user, id, changes, client); // every task is authorised individually
        updated++;
      } catch (e) {
        failed.push({ id, error: (e as Error).message });
      }
    }
    await this.audit.log({ organizationId: orgIdOf(user), actorId: user.id, action: 'issue.bulk_updated', entityType: 'issue', metadata: { count: ids.length, updated, changes } as Prisma.InputJsonValue, client });
    return { updated, failed };
  }

  // ---------------------------------------------------------- other commands
  async remove(user: AuthUser, idOrKey: string, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const { issue, project } = await this.load(user, idOrKey);
    if (project.archivedAt) throw new ConflictException('This project is archived');
    if (!Policy.canDeleteIssue(user.role, user.id, { assigneeId: issue.assigneeId, reporterId: issue.reporterId }, project.isMember)) {
      throw new ForbiddenException('You are not allowed to delete this task');
    }
    if (issue._count.children > 0) throw new ConflictException('This item still has subtasks or child tasks. Delete or move them first.');
    await this.prisma.$transaction(async (tx) => {
      await tx.issue.update({ where: { id: issue.id }, data: { deletedAt: new Date(), updatedById: user.id } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'issue.deleted', entityType: 'issue', entityId: issue.id, metadata: { key: issueKey(issue), summary: issue.summary, projectId: project.id }, client });
    });
  }

  async reopen(user: AuthUser, idOrKey: string, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const { issue, project, statuses } = await this.load(user, idOrKey);
    if (project.archivedAt) throw new ConflictException('This project is archived');
    if (!project.isMember || !Policy.canReopen(user.role)) throw new ForbiddenException('Only team leads, project managers and admins can reopen a completed task');
    if (issue.status.category !== StatusCategory.DONE) throw new ConflictException('Only completed tasks can be reopened');
    const target = statuses.find((s) => s.category !== StatusCategory.DONE)!; // first status = Open
    await this.prisma.$transaction(async (tx) => {
      await tx.issue.update({ where: { id: issue.id }, data: { statusId: target.id, completedAt: null, updatedById: user.id } });
      await tx.issueHistory.create({ data: { organizationId: orgId, issueId: issue.id, actorId: user.id, field: 'status', oldValue: issue.status.name, newValue: target.name } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'issue.reopened', entityType: 'issue', entityId: issue.id, metadata: { key: issueKey(issue) }, client });
    });
    await this.notifications.notify(orgId, [issue.assigneeId, issue.reporterId], {
      type: NotificationType.TASK_REOPENED,
      title: `${issueKey(issue)} was reopened`,
      body: issue.summary,
      issueId: issue.id,
      projectId: project.id,
      actorId: user.id,
    });
    return this.get(user, issue.id);
  }

  async duplicate(user: AuthUser, idOrKey: string, client: ClientInfo) {
    const { issue, project } = await this.load(user, idOrKey);
    if (!Policy.canCreateIssue(user.role) || !project.isMember) throw new ForbiddenException('You are not allowed to create tasks in this project');
    return this.create(
      user,
      {
        projectId: project.id,
        type: issue.type,
        summary: `Copy of ${issue.summary}`.slice(0, 250),
        description: issue.description ?? undefined,
        priority: issue.priority,
        assigneeId: Policy.canAssign(user.role) ? (issue.assigneeId ?? undefined) : undefined,
        parentId: issue.parentId ?? undefined,
        startDate: toDateOnly(issue.startDate) ?? undefined,
        dueDate: toDateOnly(issue.dueDate) ?? undefined,
        estimateHours: issue.estimateHours ?? undefined,
        labels: issue.labels.map((l) => l.label.name),
      },
      client,
    );
  }

  async requestReassignment(user: AuthUser, idOrKey: string, dto: ReassignmentRequestDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const { issue, project } = await this.load(user, idOrKey);
    if (project.archivedAt) throw new ConflictException('This project is archived');
    if (!Policy.canRequestReassignment(user.role) || issue.assigneeId !== user.id) {
      throw new ForbiddenException('You can only request reassignment of tasks assigned to you');
    }
    const recipients = await this.leadsAndManager(project);
    await this.prisma.issueHistory.create({
      data: { organizationId: orgId, issueId: issue.id, actorId: user.id, field: 'reassignment_requested', newValue: clip(dto.reason ?? 'No reason given', 500) },
    });
    await this.notifications.notify(orgId, recipients, {
      type: NotificationType.REASSIGNMENT_REQUESTED,
      title: `${user.name} asked to reassign ${issueKey(issue)}`,
      body: dto.reason,
      issueId: issue.id,
      projectId: project.id,
      actorId: user.id,
    });
    return { ok: true, notified: new Set(recipients.filter((r) => r !== user.id)).size };
  }

  async comment(user: AuthUser, idOrKey: string, dto: CommentDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const { issue, project } = await this.load(user, idOrKey);
    if (project.archivedAt) throw new ConflictException('This project is archived');
    if (!project.isMember || !Policy.canComment(user.role)) throw new ForbiddenException('You are not allowed to comment on this task');
    const comment = await this.prisma.$transaction(async (tx) => {
      const c = await tx.issueComment.create({
        data: { organizationId: orgId, issueId: issue.id, authorId: user.id, body: dto.body },
        select: { id: true, body: true, createdAt: true, updatedAt: true, author: { select: { id: true, name: true } } },
      });
      await tx.watcher.upsert({ where: { issueId_userId: { issueId: issue.id, userId: user.id } }, create: { issueId: issue.id, userId: user.id, organizationId: orgId }, update: {} });
      await tx.issue.update({ where: { id: issue.id }, data: { updatedAt: new Date() } });
      return c;
    });
    const watchers = await this.prisma.watcher.findMany({ where: { issueId: issue.id, organizationId: orgId }, select: { userId: true } });
    await this.notifications.notify(orgId, watchers.map((w) => w.userId), {
      type: NotificationType.TASK_COMMENT,
      title: `${user.name} commented on ${issueKey(issue)}`,
      body: dto.body.slice(0, 200),
      issueId: issue.id,
      projectId: project.id,
      actorId: user.id,
    });
    return comment;
  }

  async setWatching(user: AuthUser, idOrKey: string, watching: boolean) {
    const orgId = orgIdOf(user);
    const ref = await this.access.getIssueRef(user, idOrKey); // anyone who can see the task may follow it
    if (watching) {
      await this.prisma.watcher.upsert({ where: { issueId_userId: { issueId: ref.id, userId: user.id } }, create: { issueId: ref.id, userId: user.id, organizationId: orgId }, update: {} });
    } else {
      await this.prisma.watcher.deleteMany({ where: { issueId: ref.id, userId: user.id } });
    }
    return { watching };
  }
}
