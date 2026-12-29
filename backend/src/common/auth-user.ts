import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';

/** The authenticated principal, re-loaded from the database on every request. */
export interface AuthUser {
  id: string;
  organizationId: string | null; // null only for SUPER_ADMIN
  role: Role;
  email: string;
  name: string;
}

/**
 * Returns the caller's organization id. This is the ONLY source of tenant scope in the API:
 * ids in URLs, query strings and bodies are never trusted to select an organization.
 */
export function orgIdOf(user: AuthUser): string {
  if (!user.organizationId) throw new ForbiddenException('This action requires an organization account');
  return user.organizationId;
}
