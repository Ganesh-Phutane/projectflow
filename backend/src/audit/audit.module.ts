import { Controller, Get, Global, Injectable, Logger, Module, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';
import { orgIdOf, AuthUser } from '../common/auth-user';
import { ForbiddenException } from '@nestjs/common';
import { Client, ClientInfo, CurrentUser } from '../common/decorators';
import { PageQuery, pageArgs } from '../common/pagination';
import { escapeLike } from '../common/search';
import { Policy } from '../common/policy';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  organizationId?: string | null;
  actorId?: string | null;
  action: string; // e.g. "project.created"
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
  client?: ClientInfo;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');
  constructor(private readonly prisma: PrismaService) {}

  private data(e: AuditEntry): Prisma.AuditLogUncheckedCreateInput {
    return {
      organizationId: e.organizationId ?? null,
      actorId: e.actorId ?? null,
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId,
      metadata: e.metadata,
      ip: e.client?.ip,
      userAgent: e.client?.userAgent,
    };
  }

  /** Inside a transaction: the audit row commits or rolls back together with the change. */
  logTx(tx: Prisma.TransactionClient, entry: AuditEntry) {
    return tx.auditLog.create({ data: this.data(entry) });
  }

  /** Stand-alone write. A failing audit write is logged loudly but never breaks the user's request. */
  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({ data: this.data(entry) });
    } catch (err) {
      this.logger.error(`Failed to write audit entry ${entry.action}: ${(err as Error).message}`);
    }
  }
}

export class AuditQuery extends PageQuery {
  @IsOptional() @IsString() @MaxLength(100) action?: string; // prefix match, e.g. "project."
  @IsOptional() @IsString() @MaxLength(50) entityType?: string;
  @IsOptional() @IsString() actorId?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query() q: AuditQuery) {
    if (!Policy.canViewAuditLog(user.role)) throw new ForbiddenException('Only organization admins can view the audit log');
    const orgId = orgIdOf(user);
    const { skip, take, page, pageSize } = pageArgs(q);
    const where: Prisma.AuditLogWhereInput = {
      organizationId: orgId,
      ...(q.action ? { action: { startsWith: escapeLike(q.action) } } : {}),
      ...(q.entityType ? { entityType: q.entityType } : {}),
      ...(q.actorId ? { actorId: q.actorId } : {}),
      ...(q.from || q.to
        ? { createdAt: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(q.to) } : {}) } }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.auditLog.count({ where }),
    ]);
    const actorIds = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))];
    const actors = await this.prisma.user.findMany({
      where: { id: { in: actorIds }, organizationId: orgId },
      select: { id: true, name: true, email: true },
    });
    const byId = new Map(actors.map((a) => [a.id, a]));
    return {
      items: rows.map((r) => ({ ...r, actor: r.actorId ? (byId.get(r.actorId) ?? null) : null })),
      total,
      page,
      pageSize,
    };
  }
}

@Global()
@Module({ providers: [AuditService], controllers: [AuditController], exports: [AuditService] })
export class AuditModule {}
