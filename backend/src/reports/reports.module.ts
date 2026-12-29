import { Controller, ForbiddenException, Get, Injectable, Module, Param, Query, Res } from '@nestjs/common';
import { Prisma, StatusCategory } from '@prisma/client';
import { IsIn, IsOptional } from 'class-validator';
import type { Response } from 'express';
import { AccessService } from '../access/access.module';
import { AuditService } from '../audit/audit.module';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { Client, ClientInfo, CurrentUser } from '../common/decorators';
import { toCsv } from '../common/csv';
import { todayUtc, toDateOnly } from '../common/dates';
import { Policy } from '../common/policy';
import { PrismaService } from '../prisma/prisma.service';
import { percentDone, projectHealth } from '../projects/health';

const DAY = 86_400_000;

export class ExportQuery {
  @IsOptional() @IsIn(['tasks', 'overdue', 'workload']) section?: 'tasks' | 'overdue' | 'workload';
  @IsOptional() @IsIn(['csv']) format?: 'csv';
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Who may see which project report (PRD matrix "View reports"):
   * Admin = every project, Manager = projects they manage, Lead = projects they belong to,
   * Member = only their own tasks in projects they belong to, Viewer = none.
   */
  private async scopeFor(user: AuthUser, idOrKey: string) {
    const kind = Policy.reportScope(user.role);
    if (kind === 'NONE') throw new ForbiddenException('Your role cannot view reports');
    const project = await this.access.getProject(user, idOrKey);
    if (kind === 'MANAGED' && project.managerId !== user.id) throw new ForbiddenException('Project managers can only view reports for the projects they manage');
    if ((kind === 'TEAM' || kind === 'OWN') && !project.isMember) throw new ForbiddenException('You can only view reports for projects you belong to');
    const where: Prisma.IssueWhereInput = {
      organizationId: orgIdOf(user),
      projectId: project.id,
      deletedAt: null,
      ...(kind === 'OWN' ? { assigneeId: user.id } : {}),
    };
    return { project, kind, where };
  }

  async projectReport(user: AuthUser, idOrKey: string) {
    const orgId = orgIdOf(user);
    const { project, kind, where } = await this.scopeFor(user, idOrKey);
    const today = todayUtc();
    const open = { status: { category: { not: StatusCategory.DONE } } } satisfies Prisma.IssueWhereInput;
    const done = { status: { category: StatusCategory.DONE } } satisfies Prisma.IssueWhereInput;
    const and = (...extra: Prisma.IssueWhereInput[]): Prisma.IssueWhereInput => ({ AND: [where, ...extra] });

    const [total, doneCount, overdueCount, unassigned, byStatusId, byPriority, byType, last7, last30, doneRows, overdueRows] = await Promise.all([
      this.prisma.issue.count({ where }),
      this.prisma.issue.count({ where: and(done) }),
      this.prisma.issue.count({ where: and({ dueDate: { lt: today } }, open) }),
      this.prisma.issue.count({ where: and({ assigneeId: null }, open) }),
      this.prisma.issue.groupBy({ by: ['statusId'], where, _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['priority'], where, _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['type'], where, _count: { _all: true } }),
      this.prisma.issue.count({ where: and(done, { completedAt: { gte: new Date(Date.now() - 7 * DAY) } }) }),
      this.prisma.issue.count({ where: and(done, { completedAt: { gte: new Date(Date.now() - 30 * DAY) } }) }),
      this.prisma.issue.findMany({ where: and(done, { completedAt: { not: null } }), select: { createdAt: true, completedAt: true }, take: 2000 }),
      this.prisma.issue.findMany({
        where: and({ dueDate: { lt: today } }, open),
        orderBy: { dueDate: 'asc' },
        take: 200,
        select: { id: true, number: true, summary: true, priority: true, dueDate: true, assignee: { select: { id: true, name: true } }, status: { select: { name: true } } },
      }),
    ]);

    const statuses = await this.prisma.issueStatus.findMany({ where: { projectId: project.id }, orderBy: { position: 'asc' }, select: { id: true, name: true, category: true } });
    const byStatus = statuses.map((s) => ({ name: s.name, category: s.category, count: byStatusId.find((r) => r.statusId === s.id)?._count._all ?? 0 }));
    const cycle = doneRows.length ? doneRows.reduce((sum, r) => sum + (r.completedAt!.getTime() - r.createdAt.getTime()), 0) / doneRows.length / DAY : null;

    const workload = await this.workloadRows(orgId, where, today);
    const counts = { total, done: doneCount, overdue: overdueCount };
    return {
      project: { id: project.id, key: project.key, name: project.name, status: project.status, startDate: toDateOnly(project.startDate), endDate: toDateOnly(project.endDate) },
      scope: kind,
      generatedAt: new Date().toISOString(),
      summary: { ...counts, open: total - doneCount, unassigned, percent: percentDone(counts), health: projectHealth(project.status, counts, project.endDate, today) },
      byStatus,
      byPriority: byPriority.map((r) => ({ priority: r.priority, count: r._count._all })),
      byType: byType.map((r) => ({ type: r.type, count: r._count._all })),
      completion: { last7Days: last7, last30Days: last30, avgCycleDays: cycle === null ? null : Math.round(cycle * 10) / 10 },
      overdue: overdueRows.map((i) => ({
        id: i.id,
        key: `${project.key}-${i.number}`,
        summary: i.summary,
        priority: i.priority,
        status: i.status.name,
        assignee: i.assignee,
        dueDate: toDateOnly(i.dueDate),
        daysOverdue: Math.max(1, Math.round((today.getTime() - i.dueDate!.getTime()) / DAY)),
      })),
      workload,
    };
  }

  private async workloadRows(orgId: string, where: Prisma.IssueWhereInput, today: Date) {
    const open = { status: { category: { not: StatusCategory.DONE } } } satisfies Prisma.IssueWhereInput;
    const a = (...extra: Prisma.IssueWhereInput[]): Prisma.IssueWhereInput => ({ AND: [where, { assigneeId: { not: null } }, ...extra] });
    const [assigned, prog, late, finished] = await Promise.all([
      this.prisma.issue.groupBy({ by: ['assigneeId'], where: a(open), _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['assigneeId'], where: a({ status: { category: StatusCategory.IN_PROGRESS } }), _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['assigneeId'], where: a({ dueDate: { lt: today } }, open), _count: { _all: true } }),
      this.prisma.issue.groupBy({ by: ['assigneeId'], where: a({ status: { category: StatusCategory.DONE } }), _count: { _all: true } }),
    ]);
    const ids = [...new Set([...assigned, ...finished].map((r) => r.assigneeId).filter((x): x is string => !!x))];
    const people = await this.prisma.user.findMany({ where: { id: { in: ids }, organizationId: orgId }, select: { id: true, name: true } });
    const name = new Map(people.map((p) => [p.id, p.name]));
    const n = (rows: typeof assigned, id: string) => rows.find((r) => r.assigneeId === id)?._count._all ?? 0;
    return ids
      .map((id) => ({ userId: id, name: name.get(id) ?? 'Unknown', assigned: n(assigned, id), inProgress: n(prog, id), overdue: n(late, id), completed: n(finished, id) }))
      .sort((x, y) => y.assigned - x.assigned);
  }

  /** CSV export of one report section (AC-016). Cells are formula-injection safe (see common/csv.ts). */
  async exportCsv(user: AuthUser, idOrKey: string, q: ExportQuery, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const section = q.section ?? 'tasks';
    const { project, where } = await this.scopeFor(user, idOrKey);
    const today = todayUtc();
    let rows: Array<Array<string | number | null>>;

    if (section === 'workload') {
      const w = await this.workloadRows(orgId, where, today);
      rows = [['Employee', 'Open assigned', 'In progress', 'Overdue', 'Completed'], ...w.map((r) => [r.name, r.assigned, r.inProgress, r.overdue, r.completed])];
    } else {
      const issues = await this.prisma.issue.findMany({
        where: section === 'overdue' ? { AND: [where, { dueDate: { lt: today } }, { status: { category: { not: StatusCategory.DONE } } }] } : where,
        orderBy: { number: 'asc' },
        take: 10000,
        select: {
          number: true, type: true, summary: true, priority: true, startDate: true, dueDate: true, estimateHours: true, createdAt: true, completedAt: true,
          status: { select: { name: true } }, assignee: { select: { name: true } }, reporter: { select: { name: true } },
        },
      });
      rows = [
        ['Key', 'Type', 'Summary', 'Status', 'Priority', 'Assignee', 'Reporter', 'Start date', 'Due date', 'Estimate (h)', 'Created', 'Completed'],
        ...issues.map((i) => [`${project.key}-${i.number}`, i.type, i.summary, i.status.name, i.priority, i.assignee?.name ?? '', i.reporter.name, toDateOnly(i.startDate), toDateOnly(i.dueDate), i.estimateHours, i.createdAt.toISOString(), i.completedAt?.toISOString() ?? '']),
      ];
    }
    await this.audit.log({ organizationId: orgId, actorId: user.id, action: 'report.exported', entityType: 'project', entityId: project.id, metadata: { section, format: 'csv', rows: rows.length - 1 }, client });
    return { filename: `${project.key}-${section}-${today.toISOString().slice(0, 10)}.csv`, body: toCsv(rows) };
  }
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('project/:id')
  project(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.reports.projectReport(user, id);
  }

  @Get('project/:id/export')
  async export(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query() q: ExportQuery, @Client() client: ClientInfo, @Res() res: Response) {
    const { filename, body } = await this.reports.exportCsv(user, id, q, client);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(body);
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
