import { Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.module';
import { normalizeEmail } from '../auth/dto/auth.dto';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { Client, ClientInfo, CurrentUser, PlatformOnly, Roles } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';
import { InvitationService } from '../users/users.service';
import { UsersModule } from '../users/users.module';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class CreateOrganizationDto {
  @trim() @IsString() @MinLength(2) @MaxLength(100) name: string;
  @IsOptional() @IsString() @Matches(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, { message: 'slug must be 3-40 chars: lowercase letters, digits and dashes' }) slug?: string;
  @trim() @IsString() @MinLength(1) @MaxLength(100) adminName: string;
  @normalizeEmail() @IsEmail() @MaxLength(254) adminEmail: string;
}

export class UpdateOrganizationDto {
  @IsOptional() @trim() @IsString() @MinLength(2) @MaxLength(100) name?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateOwnOrganizationDto {
  @trim() @IsString() @MinLength(2) @MaxLength(100) name: string;
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38) || 'org';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: InvitationService,
    private readonly audit: AuditService,
  ) {}

  /** Workflow A, steps 1-2: Super Admin creates an organization and registers its first Organization Admin. */
  async create(actor: AuthUser, dto: CreateOrganizationDto, client: ClientInfo) {
    let slug = dto.slug ?? slugify(dto.name);
    if (!dto.slug) {
      for (let n = 2; await this.prisma.organization.findUnique({ where: { slug }, select: { id: true } }); n++) {
        slug = `${slugify(dto.name).slice(0, 34)}-${n}`;
      }
    } else if (await this.prisma.organization.findUnique({ where: { slug }, select: { id: true } })) {
      throw new ConflictException('That organization slug is already taken');
    }

    const { org, admin, token } = await this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({ data: { name: dto.name, slug, createdById: actor.id, updatedById: actor.id } });
      const invited = await this.invitations.createInTx(tx, {
        organizationId: organization.id,
        email: dto.adminEmail,
        name: dto.adminName,
        role: Role.ORG_ADMIN,
        invitedById: actor.id,
      });
      await this.audit.logTx(tx, {
        organizationId: organization.id,
        actorId: actor.id,
        action: 'organization.created',
        entityType: 'organization',
        entityId: organization.id,
        metadata: { name: dto.name, slug, adminEmail: dto.adminEmail },
        client,
      });
      return { org: organization, admin: invited.user, token: invited.token };
    });
    const delivery = await this.invitations.deliver(admin, token, org.name);
    return { organization: org, admin: { id: admin.id, email: admin.email, name: admin.name }, ...delivery };
  }

  async listAll() {
    const orgs = await this.prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { users: true, projects: true } } },
    });
    return orgs.map(({ _count, ...o }) => ({ ...o, userCount: _count.users, projectCount: _count.projects }));
  }

  async updateOne(actor: AuthUser, id: string, dto: UpdateOrganizationDto, client: ClientInfo) {
    const existing = await this.prisma.organization.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Organization not found');
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.organization.update({ where: { id }, data: { ...dto, updatedById: actor.id } });
      await this.audit.logTx(tx, {
        organizationId: id,
        actorId: actor.id,
        action: dto.isActive === false ? 'organization.suspended' : dto.isActive === true ? 'organization.reactivated' : 'organization.updated',
        entityType: 'organization',
        entityId: id,
        metadata: dto as unknown as Prisma.InputJsonValue,
        client,
      });
      return row;
    });
    return updated;
  }

  async current(user: AuthUser) {
    return this.prisma.organization.findUniqueOrThrow({
      where: { id: orgIdOf(user) },
      select: { id: true, name: true, slug: true, createdAt: true, _count: { select: { users: true, projects: true, teams: true, departments: true } } },
    });
  }

  async renameCurrent(user: AuthUser, dto: UpdateOwnOrganizationDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.organization.update({ where: { id: orgId }, data: { name: dto.name, updatedById: user.id }, select: { id: true, name: true, slug: true } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'organization.updated', entityType: 'organization', entityId: orgId, metadata: { name: dto.name }, client });
      return row;
    });
  }
}

/** Platform administration: only the Super Admin (no organization of their own). */
@Controller('admin/organizations')
@PlatformOnly()
export class AdminOrganizationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrganizationDto, @Client() client: ClientInfo) {
    return this.orgs.create(user, dto, client);
  }

  @Get()
  list() {
    return this.orgs.listAll();
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOrganizationDto, @Client() client: ClientInfo) {
    return this.orgs.updateOne(user, id, dto, client);
  }
}

/** The caller's own organization profile (Settings > Organization). */
@Controller('organization')
export class OrganizationController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Get()
  current(@CurrentUser() user: AuthUser) {
    return this.orgs.current(user);
  }

  @Patch()
  @Roles(Role.ORG_ADMIN)
  rename(@CurrentUser() user: AuthUser, @Body() dto: UpdateOwnOrganizationDto, @Client() client: ClientInfo) {
    return this.orgs.renameCurrent(user, dto, client);
  }
}

@Module({
  imports: [UsersModule],
  controllers: [AdminOrganizationsController, OrganizationController],
  providers: [OrganizationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
