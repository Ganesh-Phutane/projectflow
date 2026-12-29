import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from './auth-user';

export const IS_PUBLIC_KEY = 'isPublic';
export const PLATFORM_ONLY_KEY = 'platformOnly';
export const ALLOW_SUPER_ADMIN_KEY = 'allowSuperAdmin';
export const ROLES_KEY = 'roles';

/** No access token required. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
/** Only the platform Super Admin may call this route. */
export const PlatformOnly = () => SetMetadata(PLATFORM_ONLY_KEY, true);
/** Org-less Super Admin may also call this (e.g. /auth/me, /auth/logout). */
export const AllowSuperAdmin = () => SetMetadata(ALLOW_SUPER_ADMIN_KEY, true);
/** Restrict to the listed roles (coarse check; resource-level rules live in policy.ts). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});

export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

export const Client = createParamDecorator((_: unknown, ctx: ExecutionContext): ClientInfo => {
  const req = ctx.switchToHttp().getRequest();
  return { ip: req.ip, userAgent: (req.headers['user-agent'] as string | undefined)?.slice(0, 300) };
});
