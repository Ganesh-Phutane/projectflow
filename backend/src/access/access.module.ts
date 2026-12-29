import { Global, Injectable, Module, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ISSUE_KEY_RE = /^([A-Z][A-Z0-9]{1,9})-(\d{1,9})$/;

export type ProjectWithAccess = Prisma.ProjectGetPayload<{ include: { members: { select: { userId: true } } } }> & {
  /** Member, manager, or ORG_ADMIN: may write (subject to the per-action rules in policy.ts). */
  isMember: boolean;
};

/**
 * Tenant isolation + project visibility, in one place.
 *  - every query starts from the caller's organization (taken from the verified token),
 *  - ORG_ADMIN sees all projects in the org,
 *  - everyone else sees ORGANIZATION-visible projects plus the ones they manage / belong to,
 *  - anything else is reported as 404 (never 403) so ids cannot be probed.
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  visibleProjectsWhere(user: AuthUser): Prisma.ProjectWhereInput {
    const base: Prisma.ProjectWhereInput = { organizationId: orgIdOf(user), deletedAt: null };
    if (user.role === Role.ORG_ADMIN) return base;
    return {
      ...base,
      OR: [{ visibility: 'ORGANIZATION' }, { managerId: user.id }, { members: { some: { userId: user.id } } }],
    };
  }

  async getProject(user: AuthUser, idOrKey: string): Promise<ProjectWithAccess> {
    const where: Prisma.ProjectWhereInput = UUID_RE.test(idOrKey)
      ? { id: idOrKey }
      : { key: idOrKey.toUpperCase() };
    const project = await this.prisma.project.findFirst({
      where: { AND: [this.visibleProjectsWhere(user), where] },
      include: { members: { select: { userId: true } } },
    });
    if (!project) throw new NotFoundException('Project not found');
    const isMember =
      user.role === Role.ORG_ADMIN || project.managerId === user.id || project.members.some((m) => m.userId === user.id);
    return { ...project, isMember };
  }

  /** Resolve `JLR-101` or a UUID to an issue the caller can see. */
  async getIssueRef(user: AuthUser, idOrKey: string) {
    const orgId = orgIdOf(user);
    let where: Prisma.IssueWhereInput;
    const m = ISSUE_KEY_RE.exec(idOrKey.toUpperCase());
    if (UUID_RE.test(idOrKey)) where = { id: idOrKey };
    else if (m) where = { number: Number(m[2]), project: { key: m[1] } };
    else throw new NotFoundException('Issue not found');
    const issue = await this.prisma.issue.findFirst({
      where: { AND: [{ organizationId: orgId, deletedAt: null, project: this.visibleProjectsWhere(user) }, where] },
      select: { id: true, projectId: true },
    });
    if (!issue) throw new NotFoundException('Issue not found');
    return issue;
  }
}

@Global()
@Module({ providers: [AccessService], exports: [AccessService] })
export class AccessModule {}
