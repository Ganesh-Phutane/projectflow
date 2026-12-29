import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.module';
import { AuthUser } from '../common/auth-user';
import { ClientInfo } from '../common/decorators';
import { hashPassword, verifyAgainstDummy, verifyPassword } from '../common/password';
import { generateToken, hashToken } from '../common/tokens';
import { env } from '../config/env';
import { MailService } from '../mail/mail.module';
import { PrismaService } from '../prisma/prisma.service';
import { AcceptInviteDto, LoginDto } from './dto/auth.dto';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** A rotated refresh token replayed within this window is a benign race (two tabs), not theft. */
const ROTATION_GRACE_MS = 10_000;

export interface SessionResult {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: Profile;
}

export type Profile = Awaited<ReturnType<AuthService['profileOf']>>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  // ---------------------------------------------------------------- sessions

  private async startSession(user: User, client: ClientInfo, familyId: string = randomUUID()): Promise<SessionResult> {
    const { token, hash } = generateToken();
    const refreshExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS);
    await this.prisma.refreshToken.create({
      data: { userId: user.id, familyId, tokenHash: hash, expiresAt: refreshExpiresAt, ip: client.ip, userAgent: client.userAgent },
    });
    return {
      accessToken: await this.jwt.signAsync({ sub: user.id }),
      expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
      refreshToken: token,
      refreshExpiresAt,
      user: await this.profileOf(user.id),
    };
  }

  async login(dto: LoginDto, client: ClientInfo): Promise<SessionResult> {
    const user = await this.prisma.user.findFirst({ where: { email: dto.email, deletedAt: null } });
    const fail = async (reason: string) => {
      await this.audit.log({
        organizationId: user?.organizationId,
        actorId: user?.id,
        action: 'auth.login_failed',
        entityType: 'user',
        entityId: user?.id,
        metadata: { reason, email: dto.email },
        client,
      });
      throw new UnauthorizedException('Invalid email or password'); // same message for every cause
    };

    if (!user || !user.passwordHash || !user.isActive) {
      await verifyAgainstDummy(dto.password); // keep timing similar for unknown accounts
      return fail(!user ? 'unknown_user' : !user.isActive ? 'inactive' : 'not_activated');
    }
    if (!(await verifyPassword(dto.password, user.passwordHash))) return fail('bad_password');

    if (user.organizationId) {
      const org = await this.prisma.organization.findUnique({ where: { id: user.organizationId }, select: { isActive: true } });
      if (!org?.isActive) return fail('organization_suspended');
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const session = await this.startSession(user, client);
    await this.audit.log({ organizationId: user.organizationId, actorId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id, client });
    return session;
  }

  /** Refresh-token rotation with reuse detection. */
  async refresh(rawToken: string | undefined, client: ClientInfo): Promise<SessionResult> {
    if (!rawToken) throw new UnauthorizedException('Not signed in');
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(rawToken) }, include: { user: true } });
    if (!row) throw new UnauthorizedException('Invalid session');

    const now = new Date();
    if (row.revokedAt || row.replacedById) {
      const recentlyRotated = row.replacedById && row.revokedAt && now.getTime() - row.revokedAt.getTime() < ROTATION_GRACE_MS;
      if (recentlyRotated) throw new UnauthorizedException('Session is being refreshed, retry');
      // Replay of an old token: assume it was stolen and kill the whole token family.
      await this.prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: now } });
      await this.audit.log({
        organizationId: row.user.organizationId,
        actorId: row.userId,
        action: 'auth.refresh_reuse_detected',
        entityType: 'user',
        entityId: row.userId,
        client,
      });
      throw new UnauthorizedException('Invalid session');
    }
    if (row.expiresAt <= now) throw new UnauthorizedException('Session expired');
    if (!row.user.isActive || row.user.deletedAt || !row.user.passwordHash) throw new UnauthorizedException('Account is not active');

    const { token, hash } = generateToken();
    const refreshExpiresAt = new Date(now.getTime() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS);
    await this.prisma.$transaction(async (tx) => {
      // Atomically claim the old token; a concurrent second use finds count === 0.
      const claimed = await tx.refreshToken.updateMany({ where: { id: row.id, revokedAt: null, replacedById: null }, data: { revokedAt: now } });
      if (claimed.count !== 1) throw new UnauthorizedException('Session is being refreshed, retry');
      const next = await tx.refreshToken.create({
        data: { userId: row.userId, familyId: row.familyId, tokenHash: hash, expiresAt: refreshExpiresAt, ip: client.ip, userAgent: client.userAgent },
      });
      await tx.refreshToken.update({ where: { id: row.id }, data: { replacedById: next.id } });
    });

    return {
      accessToken: await this.jwt.signAsync({ sub: row.userId }),
      expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
      refreshToken: token,
      refreshExpiresAt,
      user: await this.profileOf(row.userId),
    };
  }

  async logout(rawToken: string | undefined, client: ClientInfo): Promise<void> {
    if (!rawToken) return;
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(rawToken) }, include: { user: true } });
    if (!row) return;
    await this.prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.log({ organizationId: row.user.organizationId, actorId: row.userId, action: 'auth.logout', entityType: 'user', entityId: row.userId, client });
  }

  // ---------------------------------------------------------- password reset

  /** Always succeeds from the caller's point of view so that e-mail addresses cannot be enumerated. */
  async forgotPassword(email: string, client: ClientInfo): Promise<void> {
    const user = await this.prisma.user.findFirst({ where: { email, deletedAt: null, isActive: true, passwordHash: { not: null } } });
    if (!user) return;
    const { token, hash } = generateToken();
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
      this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hash, expiresAt: new Date(Date.now() + HOUR_MS) } }),
    ]);
    await this.audit.log({ organizationId: user.organizationId, actorId: user.id, action: 'auth.password_reset_requested', entityType: 'user', entityId: user.id, client });
    void this.mail.send({
      to: user.email,
      subject: 'Reset your ProjectFlow password',
      text: `Hi ${user.name},\n\nUse this link within 1 hour to choose a new password:\n${env.APP_BASE_URL}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this e-mail.`,
    });
  }

  async resetPassword(rawToken: string, password: string, client: ClientInfo): Promise<void> {
    const row = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(rawToken) }, include: { user: true } });
    if (!row || row.usedAt || row.expiresAt <= new Date() || !row.user.isActive || row.user.deletedAt) {
      throw new BadRequestException('This reset link is invalid or has expired');
    }
    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
      if (claimed.count !== 1) throw new BadRequestException('This reset link is invalid or has expired');
      await tx.user.update({ where: { id: row.userId }, data: { passwordHash, updatedById: row.userId } });
      await tx.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } }); // sign out everywhere
      await this.audit.logTx(tx, { organizationId: row.user.organizationId, actorId: row.userId, action: 'auth.password_reset', entityType: 'user', entityId: row.userId, client });
    });
  }

  // -------------------------------------------------------------- invitations

  async invitationInfo(rawToken: string) {
    const inv = await this.prisma.invitation.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { organization: { select: { name: true } }, user: { select: { name: true } } },
    });
    if (!inv || inv.acceptedAt || inv.expiresAt <= new Date()) throw new NotFoundException('This invitation is invalid or has expired');
    return { email: inv.email, name: inv.user.name, role: inv.role, organizationName: inv.organization.name };
  }

  async acceptInvite(dto: AcceptInviteDto, client: ClientInfo): Promise<SessionResult> {
    const inv = await this.prisma.invitation.findUnique({ where: { tokenHash: hashToken(dto.token) }, include: { user: true } });
    if (!inv || inv.acceptedAt || inv.expiresAt <= new Date() || inv.user.deletedAt) {
      throw new BadRequestException('This invitation is invalid or has expired');
    }
    const passwordHash = await hashPassword(dto.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.invitation.updateMany({ where: { id: inv.id, acceptedAt: null }, data: { acceptedAt: new Date() } });
      if (claimed.count !== 1) throw new BadRequestException('This invitation is invalid or has expired');
      const updated = await tx.user.update({
        where: { id: inv.userId },
        data: { passwordHash, isActive: true, ...(dto.name ? { name: dto.name.trim() } : {}), updatedById: inv.userId },
      });
      await this.audit.logTx(tx, { organizationId: inv.organizationId, actorId: inv.userId, action: 'user.invitation_accepted', entityType: 'user', entityId: inv.userId, client });
      return updated;
    });
    return this.startSession(user, client);
  }

  // ----------------------------------------------------------------- profile

  async profileOf(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        designation: true,
        organizationId: true,
        lastLoginAt: true,
        organization: { select: { id: true, name: true, slug: true } },
        department: { select: { id: true, name: true } },
      },
    });
    return u;
  }

  me(user: AuthUser) {
    return this.profileOf(user.id);
  }
}
