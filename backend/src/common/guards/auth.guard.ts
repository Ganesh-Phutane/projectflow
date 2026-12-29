import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../auth-user';
import { ALLOW_SUPER_ADMIN_KEY, IS_PUBLIC_KEY, PLATFORM_ONLY_KEY, ROLES_KEY } from '../decorators';

export const JWT_ISSUER = 'projectflow';
export const JWT_AUDIENCE = 'projectflow-api';

/**
 * Global guard. For every non-public route it:
 *  1. verifies the bearer access token (HS256 only, issuer + audience pinned),
 *  2. re-loads the user so deactivation / role changes take effect immediately,
 *  3. keeps the org-less Super Admin out of tenant routes and everyone else out of platform routes,
 *  4. applies the coarse @Roles() check.
 * Resource-level rules (project membership, own-task rules) are applied in the services.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) throw new UnauthorizedException('Missing access token');

    let sub: string;
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(header.slice(7), {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
      sub = payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const row = await this.prisma.user.findFirst({
      where: { id: sub, deletedAt: null, isActive: true, passwordHash: { not: null } },
      select: {
        id: true,
        organizationId: true,
        role: true,
        email: true,
        name: true,
        organization: { select: { isActive: true } },
      },
    });
    if (!row) throw new UnauthorizedException('Account is not active');
    if (row.organization && !row.organization.isActive) throw new ForbiddenException('Organization is suspended');

    const user: AuthUser = {
      id: row.id,
      organizationId: row.organizationId,
      role: row.role,
      email: row.email,
      name: row.name,
    };
    req.user = user;

    const platformOnly = this.reflector.getAllAndOverride<boolean>(PLATFORM_ONLY_KEY, targets);
    if (platformOnly) {
      if (user.role !== Role.SUPER_ADMIN) throw new ForbiddenException('Platform administrators only');
    } else if (user.role === Role.SUPER_ADMIN) {
      if (!this.reflector.getAllAndOverride<boolean>(ALLOW_SUPER_ADMIN_KEY, targets)) {
        throw new ForbiddenException('Super Admin has no access to organization data');
      }
    }

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (roles && !roles.includes(user.role)) throw new ForbiddenException('Insufficient role for this action');
    return true;
  }
}
