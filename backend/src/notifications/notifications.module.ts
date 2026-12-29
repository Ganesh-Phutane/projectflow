import {
  Controller,
  Get,
  Global,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { NotificationType, Prisma, Role, StatusCategory } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { CurrentUser } from '../common/decorators';
import { PageQuery, pageArgs } from '../common/pagination';
import { env } from '../config/env';
import { MailService } from '../mail/mail.module';
import { PrismaService } from '../prisma/prisma.service';

export interface NotifyInput {
  type: NotificationType;
  title: string;
  body?: string;
  issueId?: string;
  projectId?: string;
  /** The person who caused the event; they are never notified about their own action. */
  actorId?: string;
}

const DAY_MS = 86_400_000;
const startOfUtcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  /** Create in-app notifications (and e-mails) for the given users. Recipients are validated against the org. */
  async notify(organizationId: string, recipientIds: Array<string | null | undefined>, input: NotifyInput): Promise<void> {
    const ids = [...new Set(recipientIds.filter((x): x is string => !!x && x !== input.actorId))];
    if (!ids.length) return;
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids }, organizationId, isActive: true, deletedAt: null, passwordHash: { not: null } },
      select: { id: true, email: true },
    });
    if (!users.length) return;
    await this.prisma.notification.createMany({
      data: users.map((u) => ({
        organizationId,
        userId: u.id,
        type: input.type,
        title: input.title,
        body: input.body,
        issueId: input.issueId,
        projectId: input.projectId,
      })),
    });
    const link = input.issueId ? `${env.APP_BASE_URL}/issues/${input.issueId}` : env.APP_BASE_URL;
    for (const u of users) {
      void this.mail.send({ to: u.email, subject: `[ProjectFlow] ${input.title}`, text: `${input.title}\n${input.body ?? ''}\n\n${link}` });
    }
  }

  async list(user: AuthUser, q: NotificationQuery) {
    const orgId = orgIdOf(user);
    const { skip, take, page, pageSize } = pageArgs(q);
    const where: Prisma.NotificationWhereInput = {
      organizationId: orgId,
      userId: user.id,
      ...(q.unreadOnly ? { readAt: null } : {}),
    };
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { organizationId: orgId, userId: user.id, readAt: null } }),
    ]);
    return { items, total, unreadCount, page, pageSize };
  }

  async markRead(user: AuthUser, id: string) {
    const res = await this.prisma.notification.updateMany({
      where: { id, userId: user.id, organizationId: orgIdOf(user), readAt: null },
      data: { readAt: new Date() },
    });
    if (res.count === 0) {
      const exists = await this.prisma.notification.count({ where: { id, userId: user.id, organizationId: orgIdOf(user) } });
      if (!exists) throw new NotFoundException('Notification not found');
    }
    return { ok: true };
  }

  async markAllRead(user: AuthUser) {
    const res = await this.prisma.notification.updateMany({
      where: { userId: user.id, organizationId: orgIdOf(user), readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: res.count };
  }

  /**
   * Due-date reminders (PRD module 10): "due soon" goes to the assignee; "overdue" goes to the
   * assignee, the project manager and the project's team leads. At most one of each per user per day.
   */
  async runDueScan(now = new Date()): Promise<{ dueSoon: number; overdue: number }> {
    const today = startOfUtcDay(now);
    const soonEnd = new Date(today.getTime() + Math.ceil(env.DUE_SOON_HOURS / 24) * DAY_MS);
    const openFilter = {
      deletedAt: null,
      assigneeId: { not: null },
      status: { category: { not: StatusCategory.DONE } },
      project: { archivedAt: null, deletedAt: null },
    } satisfies Prisma.IssueWhereInput;
    const select = {
      id: true,
      organizationId: true,
      projectId: true,
      number: true,
      summary: true,
      dueDate: true,
      assigneeId: true,
      project: { select: { key: true, managerId: true } },
    } satisfies Prisma.IssueSelect;

    const [soon, late] = await Promise.all([
      this.prisma.issue.findMany({ where: { ...openFilter, dueDate: { gte: today, lte: soonEnd } }, select, take: 2000 }),
      this.prisma.issue.findMany({ where: { ...openFilter, dueDate: { lt: today } }, select, take: 2000 }),
    ]);

    const issueIds = [...soon, ...late].map((i) => i.id);
    const already = await this.prisma.notification.findMany({
      where: {
        issueId: { in: issueIds },
        type: { in: [NotificationType.TASK_DUE_SOON, NotificationType.TASK_OVERDUE] },
        createdAt: { gte: today },
      },
      select: { issueId: true, userId: true, type: true },
    });
    const seen = new Set(already.map((n) => `${n.type}:${n.issueId}:${n.userId}`));

    const projectIds = [...new Set(late.map((i) => i.projectId))];
    const leads = projectIds.length
      ? await this.prisma.projectMember.findMany({
          where: { projectId: { in: projectIds }, user: { role: Role.TEAM_LEAD, isActive: true, deletedAt: null } },
          select: { projectId: true, userId: true },
        })
      : [];
    const leadsByProject = new Map<string, string[]>();
    for (const l of leads) leadsByProject.set(l.projectId, [...(leadsByProject.get(l.projectId) ?? []), l.userId]);

    let dueSoon = 0;
    let overdue = 0;
    const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '');

    for (const i of soon) {
      if (seen.has(`${NotificationType.TASK_DUE_SOON}:${i.id}:${i.assigneeId}`)) continue;
      await this.notify(i.organizationId, [i.assigneeId], {
        type: NotificationType.TASK_DUE_SOON,
        title: `${i.project.key}-${i.number} is due ${fmt(i.dueDate)}`,
        body: i.summary,
        issueId: i.id,
        projectId: i.projectId,
      });
      dueSoon++;
    }
    for (const i of late) {
      const recipients = [i.assigneeId, i.project.managerId, ...(leadsByProject.get(i.projectId) ?? [])].filter(
        (u): u is string => !!u && !seen.has(`${NotificationType.TASK_OVERDUE}:${i.id}:${u}`),
      );
      if (!recipients.length) continue;
      await this.notify(i.organizationId, recipients, {
        type: NotificationType.TASK_OVERDUE,
        title: `${i.project.key}-${i.number} is overdue (was due ${fmt(i.dueDate)})`,
        body: i.summary,
        issueId: i.id,
        projectId: i.projectId,
      });
      overdue++;
    }
    return { dueSoon, overdue };
  }
}

/** Lightweight in-process scheduler (no Redis needed for the MVP). */
@Injectable()
export class DueDateScheduler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('DueDateScheduler');
  private timer?: NodeJS.Timeout;
  constructor(private readonly notifications: NotificationsService) {}

  onApplicationBootstrap() {
    if (!env.SCHEDULER_ENABLED) return;
    const run = () =>
      this.notifications.runDueScan().then(
        (r) => (r.dueSoon || r.overdue) && this.logger.log(`Due-date scan: ${r.dueSoon} due soon, ${r.overdue} overdue`),
        (e) => this.logger.error(`Due-date scan failed: ${(e as Error).message}`),
      );
    setTimeout(run, 10_000).unref();
    this.timer = setInterval(run, env.SCHEDULER_INTERVAL_MINUTES * 60_000);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }
}

export class NotificationQuery extends PageQuery {
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  unreadOnly?: boolean;
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: NotificationQuery) {
    return this.service.list(user, q);
  }

  @Post('read-all')
  readAll(@CurrentUser() user: AuthUser) {
    return this.service.markAllRead(user);
  }

  @Post(':id/read')
  read(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.markRead(user, id);
  }
}

@Global()
@Module({
  providers: [NotificationsService, DueDateScheduler],
  controllers: [NotificationsController],
  exports: [NotificationsService],
})
export class NotificationsModule {}
