import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role, StatusCategory, User } from '@prisma/client';
import { AccessService } from '../access/access.module';
import { AuditService } from '../audit/audit.module';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { ClientInfo } from '../common/decorators';
import { pageArgs } from '../common/pagination';
import { escapeLike } from '../common/search';
import { Policy } from '../common/policy';
import { generateToken } from '../common/tokens';
import { env } from '../config/env';
import { MailService } from '../mail/mail.module';
import { PrismaService } from '../prisma/prisma.service';
import { InviteUserDto, ListUsersQuery, UpdateUserDto } from './dto/users.dto';

const DAY_MS = 86_400_000;

export const userSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  designation: true,
  isActive: true,
  passwordHash: true,
  lastLoginAt: true,
  createdAt: true,
  department: { select: { id: true, name: true } },
  teamMemberships: { select: { team: { select: { id: true, name: true } } } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

export function toUserDto(u: UserRow) {
  const { passwordHash, teamMemberships, ...rest } = u;
  return {
    ...rest,
    status: !passwordHash ? 'INVITED' : u.isActive ? 'ACTIVE' : 'INACTIVE',
    teams: teamMemberships.map((m) => m.team),
  };
}

@Injectable()
export class InvitationService {
  constructor(
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  /** Creates the pending user and a 7-day invitation token inside the caller's transaction. */
  async createInTx(
    tx: Prisma.TransactionClient,
    p: { organizationId: string; email: string; name: string; role: Role; designation?: string; departmentId?: string; invitedById?: string | null },
  ) {
    if (await tx.user.findUnique({ where: { email: p.email }, select: { id: true } })) {
      throw new ConflictException('A user with this e-mail address already exists');
    }
    const user = await tx.user.create({
      data: {
        organizationId: p.organizationId,
        email: p.email,
        name: p.name,
        role: p.role,
        designation: p.designation,
        departmentId: p.departmentId,
        createdById: p.invitedById,
        updatedById: p.invitedById,
      },
    });
    return this.issueInTx(tx, user, p.invitedById ?? null);
  }

  async issueInTx(tx: Prisma.TransactionClient, user: User, invitedById: string | null) {
    await tx.invitation.deleteMany({ where: { userId: user.id, acceptedAt: null } }); // older links stop working
    const { token, hash } = generateToken();
    await tx.invitation.create({
      data: {
        organizationId: user.organizationId!,
        userId: user.id,
        email: user.email,
        role: user.role,
        tokenHash: hash,
        invitedById,
        expiresAt: new Date(Date.now() + 7 * DAY_MS),
      },
    });
    return { user, token };
  }

  /** After commit: e-mail the link. In development the link is also returned so it can be shown to the admin. */
  async deliver(user: User, token: string, organizationName: string): Promise<{ inviteUrl?: string }> {
    const inviteUrl = `${env.APP_BASE_URL}/accept-invite?token=${token}`;
    void this.mail.send({
      to: user.email,
      subject: `You have been invited to ${organizationName} on ProjectFlow`,
      text: `Hi ${user.name},\n\nYou have been invited to join ${organizationName} on ProjectFlow.\nSet your password here (valid for 7 days):\n${inviteUrl}\n`,
    });
    return env.EXPOSE_DEV_LINKS ? { inviteUrl } : {};
  }
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: InvitationService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
  ) {}

  async list(user: AuthUser, q: ListUsersQuery) {
    const orgId = orgIdOf(user);
    const { skip, take, page, pageSize } = pageArgs(q);
    const where: Prisma.UserWhereInput = {
      organizationId: orgId,
      deletedAt: null,
      ...(q.role ? { role: q.role } : {}),
      ...(q.departmentId ? { departmentId: q.departmentId } : {}),
      ...(q.teamId ? { teamMemberships: { some: { teamId: q.teamId } } } : {}),
      ...(q.q ? { OR: [{ name: { contains: escapeLike(q.q), mode: 'insensitive' } }, { email: { contains: escapeLike(q.q), mode: 'insensitive' } }] } : {}),
      ...(q.status === 'INVITED' ? { passwordHash: null } : {}),
      ...(q.status === 'ACTIVE' ? { passwordHash: { not: null }, isActive: true } : {}),
      ...(q.status === 'INACTIVE' ? { passwordHash: { not: null }, isActive: false } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: userSelect, orderBy: { name: 'asc' }, skip, take }),
      this.prisma.user.count({ where }),
    ]);
    return { items: rows.map(toUserDto), total, page, pageSize };
  }

  /** Employee profile + task history (UI-016). Tasks are limited to projects the caller may see. */
  async profile(user: AuthUser, id: string) {
    const orgId = orgIdOf(user);
    const target = await this.prisma.user.findFirst({ where: { id, organizationId: orgId, deletedAt: null }, select: userSelect });
    if (!target) throw new NotFoundException('User not found');

    const visible: Prisma.IssueWhereInput = {
      organizationId: orgId,
      deletedAt: null,
      assigneeId: id,
      project: this.access.visibleProjectsWhere(user),
    };
    const today = new Date(new Date().toISOString().slice(0, 10));
    const [assignedOpen, inProgress, overdue, completed, recent, projects] = await Promise.all([
      this.prisma.issue.count({ where: { ...visible, status: { category: { not: StatusCategory.DONE } } } }),
      this.prisma.issue.count({ where: { ...visible, status: { category: StatusCategory.IN_PROGRESS } } }),
      this.prisma.issue.count({ where: { ...visible, dueDate: { lt: today }, status: { category: { not: StatusCategory.DONE } } } }),
      this.prisma.issue.count({ where: { ...visible, status: { category: StatusCategory.DONE } } }),
      this.prisma.issue.findMany({
        where: visible,
        orderBy: { updatedAt: 'desc' },
        take: 15,
        select: { id: true, number: true, summary: true, priority: true, dueDate: true, status: { select: { name: true, category: true } }, project: { select: { key: true, name: true } } },
      }),
      this.prisma.project.findMany({
        where: { AND: [this.access.visibleProjectsWhere(user), { OR: [{ managerId: id }, { members: { some: { userId: id } } }] }, { archivedAt: null }] },
        select: { id: true, key: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);
    return {
      ...toUserDto(target),
      stats: { assignedOpen, inProgress, overdue, completed },
      projects,
      recentTasks: recent.map((i) => ({ id: i.id, key: `${i.project.key}-${i.number}`, summary: i.summary, priority: i.priority, dueDate: i.dueDate, status: i.status, project: i.project })),
    };
  }

  async invite(actor: AuthUser, dto: InviteUserDto, client: ClientInfo) {
    const orgId = orgIdOf(actor);
    if (!Policy.canInvite(actor.role, dto.role)) {
      throw new ForbiddenException(`Your role cannot invite users with the role ${dto.role}`);
    }
    if (dto.departmentId) await this.assertDepartment(orgId, dto.departmentId);
    const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true } });
    const { user, token } = await this.prisma.$transaction(async (tx) => {
      const created = await this.invitations.createInTx(tx, { organizationId: orgId, ...dto, invitedById: actor.id });
      await this.audit.logTx(tx, {
        organizationId: orgId,
        actorId: actor.id,
        action: 'user.invited',
        entityType: 'user',
        entityId: created.user.id,
        metadata: { email: dto.email, role: dto.role },
        client,
      });
      return created;
    });
    const delivery = await this.invitations.deliver(user, token, org.name);
    const full = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: userSelect });
    return { user: toUserDto(full), ...delivery };
  }

  async resendInvite(actor: AuthUser, id: string, client: ClientInfo) {
    const orgId = orgIdOf(actor);
    const target = await this.prisma.user.findFirst({ where: { id, organizationId: orgId, deletedAt: null, passwordHash: null } });
    if (!target) throw new NotFoundException('No pending invitation for this user');
    if (!Policy.canInvite(actor.role, target.role)) throw new ForbiddenException('Your role cannot manage this invitation');
    const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true } });
    const { token } = await this.prisma.$transaction(async (tx) => {
      const issued = await this.invitations.issueInTx(tx, target, actor.id);
      await this.audit.logTx(tx, { organizationId: orgId, actorId: actor.id, action: 'user.invitation_resent', entityType: 'user', entityId: id, client });
      return issued;
    });
    return this.invitations.deliver(target, token, org.name);
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto, client: ClientInfo) {
    const orgId = orgIdOf(actor);
    const target = await this.prisma.user.findFirst({ where: { id, organizationId: orgId, deletedAt: null } });
    if (!target) throw new NotFoundException('User not found');
    if (dto.departmentId) await this.assertDepartment(orgId, dto.departmentId);

    const newRole = dto.role ?? target.role;
    const deactivating = dto.isActive === false && target.isActive;
    const losingAdmin = target.role === Role.ORG_ADMIN && (newRole !== Role.ORG_ADMIN || deactivating);
    const losingManager = Policy.canManageProjects(target.role) && (!Policy.canManageProjects(newRole) || deactivating);

    if (deactivating && target.id === actor.id) throw new ConflictException('You cannot deactivate your own account');
    if (losingAdmin) {
      const others = await this.prisma.user.count({
        where: { organizationId: orgId, role: Role.ORG_ADMIN, isActive: true, deletedAt: null, passwordHash: { not: null }, id: { not: target.id } },
      });
      if (others === 0) throw new ConflictException('The organization must keep at least one active admin');
    }
    if (losingManager) {
      const managed = await this.prisma.project.count({ where: { organizationId: orgId, managerId: target.id, deletedAt: null, archivedAt: null } });
      if (managed > 0) throw new ConflictException(`This user manages ${managed} active project(s). Assign another project manager first.`);
    }

    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const k of ['name', 'role', 'designation', 'departmentId', 'isActive'] as const) {
      if (dto[k] !== undefined && dto[k] !== target[k]) changes[k] = { from: target[k], to: dto[k] };
    }
    if (!Object.keys(changes).length) return toUserDto(await this.prisma.user.findUniqueOrThrow({ where: { id }, select: userSelect }));

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.role !== undefined ? { role: dto.role } : {}),
          ...(dto.designation !== undefined ? { designation: dto.designation } : {}),
          ...(dto.departmentId !== undefined ? { departmentId: dto.departmentId } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          updatedById: actor.id,
        },
        select: userSelect,
      });
      if (deactivating) await tx.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      const action = changes.role ? 'user.role_changed' : deactivating ? 'user.deactivated' : changes.isActive ? 'user.reactivated' : 'user.updated';
      await this.audit.logTx(tx, {
        organizationId: orgId,
        actorId: actor.id,
        action,
        entityType: 'user',
        entityId: id,
        metadata: changes as unknown as Prisma.InputJsonValue,
        client,
      });
      return row;
    });
    return toUserDto(updated);
  }

  private async assertDepartment(orgId: string, departmentId: string) {
    const ok = await this.prisma.department.count({ where: { id: departmentId, organizationId: orgId } });
    if (!ok) throw new NotFoundException('Department not found');
  }
}
