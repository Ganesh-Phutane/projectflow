import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { NotificationType, Prisma, Role, StatusCategory } from '@prisma/client';
import { AccessService, ProjectWithAccess } from '../access/access.module';
import { AuditService } from '../audit/audit.module';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { ClientInfo } from '../common/decorators';
import { parseDateOnly, todayUtc } from '../common/dates';
import { pageArgs } from '../common/pagination';
import { escapeLike } from '../common/search';
import { Policy } from '../common/policy';
import { NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto, ListProjectsQuery, SetMembersDto, UpdateProjectDto } from './dto/projects.dto';
import { percentDone, ProjectCounts, projectHealth } from './health';

/** Default workflow from the PRD (module 4). `Open` is the initial status of every new task. */
export const DEFAULT_STATUSES: Array<{ name: string; description: string; category: StatusCategory }> = [
  { name: 'Open', description: 'Task has been created.', category: StatusCategory.TODO },
  { name: 'To Do', description: 'Task is planned but work has not started.', category: StatusCategory.TODO },
  { name: 'In Progress', description: 'Work is currently happening.', category: StatusCategory.IN_PROGRESS },
  { name: 'In Review', description: 'Work is waiting for review.', category: StatusCategory.IN_PROGRESS },
  { name: 'Testing', description: 'Work is undergoing validation.', category: StatusCategory.IN_PROGRESS },
  { name: 'Done', description: 'Task has been completed.', category: StatusCategory.DONE },
];

const userBrief = { select: { id: true, name: true, email: true, role: true, designation: true } } as const;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Admin, or the PM who manages this very project. */
  canManage(user: AuthUser, project: { managerId: string }): boolean {
    return user.role === Role.ORG_ADMIN || (user.role === Role.PROJECT_MANAGER && project.managerId === user.id);
  }

  /** total / done / overdue task counts per project (soft-deleted tasks excluded). */
  async countsFor(orgId: string, projectIds: string[]): Promise<Map<string, ProjectCounts>> {
    const out = new Map<string, ProjectCounts>(projectIds.map((id) => [id, { total: 0, done: 0, overdue: 0 }]));
    if (!projectIds.length) return out;
    const base = { organizationId: orgId, deletedAt: null, projectId: { in: projectIds } } satisfies Prisma.IssueWhereInput;
    const today = todayUtc();
    const [total, done, overdue] = await Promise.all([
      this.prisma.issue.groupBy({ by: ['projectId'], where: base, _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['projectId'], where: { ...base, status: { category: StatusCategory.DONE } }, _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['projectId'], where: { ...base, dueDate: { lt: today }, status: { category: { not: StatusCategory.DONE } } }, _count: { _all: true } }),
    ]);
    total.forEach((r) => (out.get(r.projectId)!.total = r._count._all));
    done.forEach((r) => (out.get(r.projectId)!.done = r._count._all));
    overdue.forEach((r) => (out.get(r.projectId)!.overdue = r._count._all));
    return out;
  }

  private summarize(p: { status: Parameters<typeof projectHealth>[0]; endDate: Date | null }, c: ProjectCounts) {
    return { total: c.total, done: c.done, overdue: c.overdue, open: c.total - c.done, percent: percentDone(c), health: projectHealth(p.status, c, p.endDate, todayUtc()) };
  }

  // ------------------------------------------------------------------ queries
  async list(user: AuthUser, q: ListProjectsQuery) {
    const orgId = orgIdOf(user);
    const { skip, take, page, pageSize } = pageArgs(q);
    const where: Prisma.ProjectWhereInput = {
      AND: [
        this.access.visibleProjectsWhere(user),
        q.archived ? { archivedAt: { not: null } } : { archivedAt: null },
        ...(q.status ? [{ status: q.status }] : []),
        ...(q.q ? [{ OR: [{ name: { contains: escapeLike(q.q), mode: 'insensitive' as const } }, { key: { contains: escapeLike(q.q.toUpperCase()) } }] }] : []),
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        orderBy: [{ name: 'asc' }],
        skip,
        take,
        include: { manager: userBrief, _count: { select: { members: true } } },
      }),
      this.prisma.project.count({ where }),
    ]);
    const counts = await this.countsFor(orgId, rows.map((r) => r.id));
    return {
      items: rows.map(({ _count, ...p }) => ({ ...p, memberCount: _count.members, progress: this.summarize(p, counts.get(p.id)!) })),
      total,
      page,
      pageSize,
    };
  }

  async get(user: AuthUser, idOrKey: string) {
    const orgId = orgIdOf(user);
    const base = await this.access.getProject(user, idOrKey);
    const full = await this.prisma.project.findUniqueOrThrow({
      where: { id: base.id },
      include: {
        manager: userBrief,
        members: { select: { user: userBrief } },
        statuses: { orderBy: { position: 'asc' }, select: { id: true, name: true, description: true, category: true, position: true } },
      },
    });
    const counts = (await this.countsFor(orgId, [base.id])).get(base.id)!;
    const { members, ...rest } = full;
    const archived = !!full.archivedAt;
    const canManage = this.canManage(user, full);
    return {
      ...rest,
      members: members.map((m) => m.user),
      progress: this.summarize(full, counts),
      permissions: {
        canEdit: canManage && !archived,
        canManageMembers: canManage && !archived,
        canArchive: canManage,
        canCreateIssue: !archived && base.isMember && Policy.canCreateIssue(user.role),
      },
    };
  }

  /** Recent project activity (FR-PROJ-007): task changes plus project-level audit entries. */
  async activity(user: AuthUser, idOrKey: string) {
    const orgId = orgIdOf(user);
    const project = await this.access.getProject(user, idOrKey);
    const [history, audits] = await Promise.all([
      this.prisma.issueHistory.findMany({
        where: { organizationId: orgId, issue: { projectId: project.id } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: { id: true, field: true, oldValue: true, newValue: true, createdAt: true, actor: { select: { id: true, name: true } }, issue: { select: { id: true, number: true, summary: true } } },
      }),
      this.prisma.auditLog.findMany({
        where: { organizationId: orgId, entityType: 'project', entityId: project.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);
    const actors = await this.prisma.user.findMany({
      where: { id: { in: audits.map((a) => a.actorId).filter((x): x is string => !!x) }, organizationId: orgId },
      select: { id: true, name: true },
    });
    const actorName = new Map(actors.map((a) => [a.id, a.name]));
    const items = [
      ...history.map((h) => ({
        id: h.id,
        at: h.createdAt,
        actor: h.actor,
        kind: 'issue' as const,
        text: h.field === 'created' ? `created ${project.key}-${h.issue.number}` : `changed ${h.field} of ${project.key}-${h.issue.number}`,
        issueId: h.issue.id,
        issueKey: `${project.key}-${h.issue.number}`,
        field: h.field,
        from: h.oldValue,
        to: h.newValue,
      })),
      ...audits.map((a) => ({
        id: a.id,
        at: a.createdAt,
        actor: a.actorId ? { id: a.actorId, name: actorName.get(a.actorId) ?? 'Unknown' } : null,
        kind: 'project' as const,
        text: a.action.replace('project.', '').replace(/_/g, ' '),
      })),
    ];
    return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 60);
  }

  // ---------------------------------------------------------------- commands
  private async assertManager(orgId: string, managerId: string) {
    const m = await this.prisma.user.findFirst({
      where: { id: managerId, organizationId: orgId, deletedAt: null, isActive: true },
      select: { role: true },
    });
    if (!m) throw new BadRequestException('Project manager does not exist in this organization');
    if (!Policy.canManageProjects(m.role)) throw new BadRequestException('The project manager must have the Project Manager or Organization Admin role');
  }

  private async assertMembers(orgId: string, ids: string[]) {
    const found = await this.prisma.user.count({ where: { id: { in: ids }, organizationId: orgId, deletedAt: null, isActive: true } });
    if (found !== new Set(ids).size) throw new BadRequestException('One or more members do not exist (or are inactive) in this organization');
  }

  /** Derive a unique key like `JLR` from the name; the caller may also supply one. */
  private async uniqueKey(orgId: string, name: string, requested?: string): Promise<string> {
    if (requested) {
      if (await this.prisma.project.findUnique({ where: { organizationId_key: { organizationId: orgId, key: requested } }, select: { id: true } })) {
        throw new ConflictException(`Project key ${requested} is already in use`);
      }
      return requested;
    }
    const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    let base = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] ?? 'PRJ').slice(0, 4);
    base = base.replace(/^[0-9]+/, '').slice(0, 8);
    if (base.length < 2) base = (base + 'PRJ').slice(0, 3);
    for (let n = 0; n < 200; n++) {
      const candidate = n === 0 ? base : `${base.slice(0, 8)}${n + 1}`;
      const taken = await this.prisma.project.findUnique({ where: { organizationId_key: { organizationId: orgId, key: candidate } }, select: { id: true } });
      if (!taken) return candidate;
    }
    throw new ConflictException('Could not generate a unique project key; please supply one');
  }

  async create(user: AuthUser, dto: CreateProjectDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    if (!Policy.canCreateProject(user.role)) throw new ForbiddenException('Your role cannot create projects');
    const startDate = parseDateOnly(dto.startDate, 'startDate');
    const endDate = dto.endDate ? parseDateOnly(dto.endDate, 'endDate') : null;
    if (endDate && endDate < startDate) throw new BadRequestException('endDate cannot be before startDate');
    await this.assertManager(orgId, dto.managerId);
    const memberIds = [...new Set([...dto.memberIds, dto.managerId])];
    await this.assertMembers(orgId, memberIds);
    const key = await this.uniqueKey(orgId, dto.name, dto.key);

    const project = await this.prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          organizationId: orgId,
          name: dto.name,
          key,
          description: dto.description,
          managerId: dto.managerId,
          category: dto.category,
          priority: dto.priority,
          status: dto.status,
          startDate,
          endDate,
          visibility: dto.visibility,
          createdById: user.id,
          updatedById: user.id,
          members: { create: memberIds.map((userId) => ({ userId, organizationId: orgId })) },
          statuses: { create: DEFAULT_STATUSES.map((s, position) => ({ ...s, position, organizationId: orgId })) },
        },
      });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'project.created', entityType: 'project', entityId: created.id, metadata: { key, name: dto.name, members: memberIds.length }, client });
      return created;
    });
    await this.notifications.notify(orgId, memberIds, {
      type: NotificationType.PROJECT_ADDED,
      title: `You were added to project ${project.key} – ${project.name}`,
      projectId: project.id,
      actorId: user.id,
    });
    return this.get(user, project.id);
  }

  private assertEditable(user: AuthUser, project: ProjectWithAccess) {
    if (!this.canManage(user, project)) throw new ForbiddenException('Only the organization admin or this project\'s manager can do that');
    if (project.archivedAt) throw new ConflictException('This project is archived. Restore it first.');
  }

  async update(user: AuthUser, idOrKey: string, dto: UpdateProjectDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const project = await this.access.getProject(user, idOrKey);
    this.assertEditable(user, project);

    const startDate = dto.startDate ? parseDateOnly(dto.startDate, 'startDate') : undefined;
    const endDate = dto.endDate === undefined ? undefined : dto.endDate === null ? null : parseDateOnly(dto.endDate, 'endDate');
    const effStart = startDate ?? project.startDate;
    const effEnd = endDate === undefined ? project.endDate : endDate;
    if (effEnd && effEnd < effStart) throw new BadRequestException('endDate cannot be before startDate');
    if (dto.managerId && dto.managerId !== project.managerId) await this.assertManager(orgId, dto.managerId);

    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const k of ['name', 'description', 'managerId', 'category', 'priority', 'status', 'visibility'] as const) {
      if (dto[k] !== undefined && dto[k] !== project[k]) changes[k] = { from: project[k], to: dto[k] };
    }
    if (startDate && startDate.getTime() !== project.startDate.getTime()) changes.startDate = { from: project.startDate, to: startDate };
    if (endDate !== undefined && endDate?.getTime() !== project.endDate?.getTime()) changes.endDate = { from: project.endDate, to: endDate };

    if (Object.keys(changes).length) {
      await this.prisma.$transaction(async (tx) => {
        await tx.project.update({
          where: { id: project.id },
          data: {
            ...(dto.name !== undefined ? { name: dto.name } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
            ...(dto.managerId !== undefined ? { managerId: dto.managerId } : {}),
            ...(dto.category !== undefined ? { category: dto.category } : {}),
            ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
            ...(dto.status !== undefined ? { status: dto.status } : {}),
            ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
            ...(startDate ? { startDate } : {}),
            ...(endDate !== undefined ? { endDate } : {}),
            updatedById: user.id,
          },
        });
        if (dto.managerId) {
          await tx.projectMember.upsert({
            where: { projectId_userId: { projectId: project.id, userId: dto.managerId } },
            create: { projectId: project.id, userId: dto.managerId, organizationId: orgId },
            update: {},
          });
        }
        await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'project.updated', entityType: 'project', entityId: project.id, metadata: changes as unknown as Prisma.InputJsonValue, client });
      });
    }
    return this.get(user, project.id);
  }

  async setArchived(user: AuthUser, idOrKey: string, archived: boolean, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const project = await this.access.getProject(user, idOrKey);
    if (!this.canManage(user, project)) throw new ForbiddenException('Only the organization admin or this project\'s manager can do that');
    if (!!project.archivedAt === archived) throw new ConflictException(archived ? 'Project is already archived' : 'Project is not archived');
    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({ where: { id: project.id }, data: { archivedAt: archived ? new Date() : null, updatedById: user.id } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: archived ? 'project.archived' : 'project.restored', entityType: 'project', entityId: project.id, client });
    });
    return this.get(user, project.id);
  }

  /** Replace the member list. The manager always stays a member; members with open tasks cannot be removed. */
  async setMembers(user: AuthUser, idOrKey: string, dto: SetMembersDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const project = await this.access.getProject(user, idOrKey);
    this.assertEditable(user, project);
    const memberIds = [...new Set([...dto.memberIds, project.managerId])];
    await this.assertMembers(orgId, memberIds);

    const current = project.members.map((m) => m.userId);
    const removed = current.filter((id) => !memberIds.includes(id));
    const added = memberIds.filter((id) => !current.includes(id));
    if (removed.length) {
      const busy = await this.prisma.issue.groupBy({
        by: ['assigneeId'],
        where: { projectId: project.id, deletedAt: null, assigneeId: { in: removed }, status: { category: { not: StatusCategory.DONE } } },
        _count: { _all: true },
      });
      if (busy.length) {
        throw new ConflictException(`Cannot remove ${busy.length} member(s) who still have open tasks in this project. Reassign those tasks first.`);
      }
    }
    await this.prisma.$transaction(async (tx) => {
      if (removed.length) await tx.projectMember.deleteMany({ where: { projectId: project.id, userId: { in: removed } } });
      if (added.length) await tx.projectMember.createMany({ data: added.map((userId) => ({ projectId: project.id, userId, organizationId: orgId })), skipDuplicates: true });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'project.members_changed', entityType: 'project', entityId: project.id, metadata: { added, removed }, client });
    });
    await this.notifications.notify(orgId, added, {
      type: NotificationType.PROJECT_ADDED,
      title: `You were added to project ${project.key} – ${project.name}`,
      projectId: project.id,
      actorId: user.id,
    });
    return this.get(user, project.id);
  }
}
