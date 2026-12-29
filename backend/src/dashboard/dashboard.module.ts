import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { Prisma, ProjectStatus, Role, StatusCategory } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { AccessService } from '../access/access.module';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { CurrentUser } from '../common/decorators';
import { DATE_ONLY_RE, parseDateOnly, todayUtc, toDateOnly } from '../common/dates';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsModule } from '../projects/projects.module';
import { ProjectsService } from '../projects/projects.service';
import { percentDone, projectHealth } from '../projects/health';

/** FR-DASH-002: filter by project, date range (task creation), team and status. */
export class DashboardQuery {
  @IsOptional() @IsString() projectId?: string; // uuid or key
  @IsOptional() @IsUUID() teamId?: string;
  @IsOptional() @Matches(DATE_ONLY_RE) from?: string;
  @IsOptional() @Matches(DATE_ONLY_RE) to?: string;
  @IsOptional() @IsEnum(StatusCategory) statusCategory?: StatusCategory;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly projects: ProjectsService,
  ) {}

  async get(user: AuthUser, q: DashboardQuery) {
    const orgId = orgIdOf(user);
    const today = todayUtc();
    const isLimited = user.role === Role.MEMBER || user.role === Role.VIEWER;

    let projectFilter: Prisma.ProjectWhereInput = {};
    if (q.projectId) projectFilter = { id: (await this.access.getProject(user, q.projectId)).id };
    const projectWhere: Prisma.ProjectWhereInput = { AND: [this.access.visibleProjectsWhere(user), { archivedAt: null }, projectFilter] };

    const base: Prisma.IssueWhereInput = {
      organizationId: orgId,
      deletedAt: null,
      project: projectWhere,
      ...(q.teamId ? { assignee: { teamMemberships: { some: { teamId: q.teamId, organizationId: orgId } } } } : {}),
      ...(q.statusCategory ? { status: { category: q.statusCategory } } : {}),
      ...(q.from || q.to
        ? { createdAt: { ...(q.from ? { gte: parseDateOnly(q.from, 'from') } : {}), ...(q.to ? { lt: new Date(parseDateOnly(q.to, 'to').getTime() + 86_400_000) } : {}) } }
        : {}),
    };
    const notDone = { status: { category: { not: StatusCategory.DONE } } } satisfies Prisma.IssueWhereInput;
    const and = (...extra: Prisma.IssueWhereInput[]): Prisma.IssueWhereInput => ({ AND: [base, ...extra] });

    const [activeProjects, totalTasks, assignedToMe, completed, overdue, inProgress, openBugs, criticalBugs] = await Promise.all([
      this.prisma.project.count({ where: { AND: [projectWhere, { status: ProjectStatus.ACTIVE }] } }),
      this.prisma.issue.count({ where: base }),
      this.prisma.issue.count({ where: and({ assigneeId: user.id }, notDone) }),
      this.prisma.issue.count({ where: and({ status: { category: StatusCategory.DONE } }) }),
      this.prisma.issue.count({ where: and({ dueDate: { lt: today } }, notDone) }),
      this.prisma.issue.count({ where: and({ status: { category: StatusCategory.IN_PROGRESS } }) }),
      this.prisma.issue.count({ where: and({ type: 'BUG' }, notDone) }),
      this.prisma.issue.count({ where: and({ type: 'BUG', priority: 'CRITICAL' }, notDone) }),
    ]);

    // project progress (top projects by amount of work)
    const projectRows = await this.prisma.project.findMany({
      where: projectWhere,
      select: { id: true, key: true, name: true, status: true, endDate: true },
      orderBy: { name: 'asc' },
      take: 50,
    });
    const counts = await this.projects.countsFor(orgId, projectRows.map((p) => p.id));
    const projectProgress = projectRows
      .map((p) => {
        const c = counts.get(p.id)!;
        return { id: p.id, key: p.key, name: p.name, total: c.total, done: c.done, overdue: c.overdue, percent: percentDone(c), health: projectHealth(p.status, c, p.endDate, today) };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    // tasks by status (aggregated by status name across projects)
    const byStatusId = await this.prisma.issue.groupBy({ by: ['statusId'], where: base, _count: { _all: true } });
    const statusRows = await this.prisma.issueStatus.findMany({ where: { id: { in: byStatusId.map((s) => s.statusId) }, organizationId: orgId }, select: { id: true, name: true, category: true, position: true } });
    const statusMeta = new Map(statusRows.map((s) => [s.id, s]));
    const merged = new Map<string, { name: string; category: StatusCategory; position: number; count: number }>();
    for (const row of byStatusId) {
      const s = statusMeta.get(row.statusId);
      if (!s) continue;
      const cur = merged.get(s.name) ?? { name: s.name, category: s.category, position: s.position, count: 0 };
      cur.count += row._count._all;
      merged.set(s.name, cur);
    }
    const statusBreakdown = [...merged.values()].sort((a, b) => a.position - b.position);

    // team workload (open work per assignee). Members only ever see themselves.
    const workloadScope: Prisma.IssueWhereInput = isLimited ? { assigneeId: user.id } : { assigneeId: { not: null } };
    const [assigned, prog, late] = await Promise.all([
      this.prisma.issue.groupBy({ by: ['assigneeId'], where: and(workloadScope, notDone), _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['assigneeId'], where: and(workloadScope, { status: { category: StatusCategory.IN_PROGRESS } }), _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['assigneeId'], where: and(workloadScope, { dueDate: { lt: today } }, notDone), _count: { _all: true } }),
    ]);
    const assigneeIds = assigned.map((a) => a.assigneeId).filter((x): x is string => !!x);
    const people = await this.prisma.user.findMany({ where: { id: { in: assigneeIds }, organizationId: orgId }, select: { id: true, name: true, designation: true } });
    const nameOf = new Map(people.map((p) => [p.id, p]));
    const get = (rows: typeof assigned, id: string) => rows.find((r) => r.assigneeId === id)?._count._all ?? 0;
    const workload = assigneeIds
      .map((id) => ({ userId: id, name: nameOf.get(id)?.name ?? 'Unknown', designation: nameOf.get(id)?.designation ?? null, assigned: get(assigned, id), inProgress: get(prog, id), overdue: get(late, id) }))
      .sort((a, b) => b.assigned - a.assigned)
      .slice(0, 15);

    const horizon = new Date(today.getTime() + 14 * 86_400_000);
    const [upcoming, recent] = await Promise.all([
      this.prisma.issue.findMany({
        where: and({ dueDate: { gte: today, lte: horizon } }, notDone),
        orderBy: [{ dueDate: 'asc' }, { priority: 'asc' }],
        take: 8,
        select: { id: true, number: true, summary: true, priority: true, dueDate: true, project: { select: { key: true } }, assignee: { select: { id: true, name: true } } },
      }),
      this.prisma.issueHistory.findMany({
        where: { organizationId: orgId, issue: base },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: { id: true, field: true, oldValue: true, newValue: true, createdAt: true, actor: { select: { id: true, name: true } }, issue: { select: { id: true, number: true, summary: true, project: { select: { key: true } } } } },
      }),
    ]);

    return {
      scope: isLimited ? 'OWN' : 'VISIBLE',
      filters: { projectId: q.projectId ?? null, teamId: q.teamId ?? null, from: q.from ?? null, to: q.to ?? null, statusCategory: q.statusCategory ?? null },
      kpis: { activeProjects, totalTasks, assignedToMe, completed, overdue, inProgress, openBugs, criticalBugs },
      projectProgress,
      statusBreakdown,
      workload,
      upcomingDeadlines: upcoming.map((i) => ({ id: i.id, key: `${i.project.key}-${i.number}`, summary: i.summary, priority: i.priority, dueDate: toDateOnly(i.dueDate), assignee: i.assignee })),
      recentActivity: recent.map((h) => ({
        id: h.id,
        at: h.createdAt,
        actor: h.actor,
        issueId: h.issue.id,
        issueKey: `${h.issue.project.key}-${h.issue.number}`,
        summary: h.issue.summary,
        field: h.field,
        from: h.oldValue,
        to: h.newValue,
      })),
    };
  }
}

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  get(@CurrentUser() user: AuthUser, @Query() q: DashboardQuery) {
    return this.dashboard.get(user, q);
  }
}

@Module({ imports: [ProjectsModule], controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
