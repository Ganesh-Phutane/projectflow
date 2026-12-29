import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.module';
import { AuthUser, orgIdOf } from '../common/auth-user';
import { Client, ClientInfo, CurrentUser, Roles } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const LEAD_ROLES: Role[] = [Role.TEAM_LEAD, Role.PROJECT_MANAGER, Role.ORG_ADMIN];

export class DepartmentDto {
  @trim() @IsString() @MinLength(2) @MaxLength(100) name: string;
  @IsOptional() @trim() @IsString() @MaxLength(500) description?: string;
}
export class UpdateDepartmentDto {
  @IsOptional() @trim() @IsString() @MinLength(2) @MaxLength(100) name?: string;
  @IsOptional() @trim() @IsString() @MaxLength(500) description?: string;
}
export class TeamDto {
  @trim() @IsString() @MinLength(2) @MaxLength(100) name: string;
  @IsOptional() @trim() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsUUID() departmentId?: string;
  @IsOptional() @IsUUID() leadId?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(500) @IsUUID('all', { each: true }) memberIds?: string[];
}
export class UpdateTeamDto {
  @IsOptional() @trim() @IsString() @MinLength(2) @MaxLength(100) name?: string;
  @IsOptional() @trim() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsUUID() departmentId?: string | null;
  @IsOptional() @IsUUID() leadId?: string | null;
}
export class TeamMembersDto {
  @IsArray() @ArrayMaxSize(500) @IsUUID('all', { each: true }) userIds: string[];
}

const teamInclude = {
  department: { select: { id: true, name: true } },
  lead: { select: { id: true, name: true } },
  members: { select: { user: { select: { id: true, name: true, role: true, designation: true, isActive: true } } } },
} satisfies Prisma.TeamInclude;

type TeamRow = Prisma.TeamGetPayload<{ include: typeof teamInclude }>;
const toTeamDto = ({ members, ...t }: TeamRow) => ({ ...t, members: members.map((m) => m.user), memberCount: members.length });

@Injectable()
export class OrgStructureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ------------------------------------------------------------ departments
  async listDepartments(user: AuthUser) {
    const rows = await this.prisma.department.findMany({
      where: { organizationId: orgIdOf(user) },
      orderBy: { name: 'asc' },
      include: { _count: { select: { users: true, teams: true } } },
    });
    return rows.map(({ _count, ...d }) => ({ ...d, userCount: _count.users, teamCount: _count.teams }));
  }

  async createDepartment(user: AuthUser, dto: DepartmentDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.department.create({ data: { organizationId: orgId, name: dto.name, description: dto.description, createdById: user.id, updatedById: user.id } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'department.created', entityType: 'department', entityId: row.id, metadata: { name: dto.name }, client });
      return row;
    });
  }

  async updateDepartment(user: AuthUser, id: string, dto: UpdateDepartmentDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    await this.mustFindDepartment(orgId, id);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.department.update({ where: { id }, data: { ...dto, updatedById: user.id } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'department.updated', entityType: 'department', entityId: id, metadata: dto as unknown as Prisma.InputJsonValue, client });
      return row;
    });
  }

  async deleteDepartment(user: AuthUser, id: string, client: ClientInfo) {
    const orgId = orgIdOf(user);
    await this.mustFindDepartment(orgId, id);
    const [users, teams] = await Promise.all([
      this.prisma.user.count({ where: { departmentId: id, organizationId: orgId, deletedAt: null } }),
      this.prisma.team.count({ where: { departmentId: id, organizationId: orgId } }),
    ]);
    if (users || teams) throw new ConflictException(`Department still has ${users} user(s) and ${teams} team(s); move them first`);
    await this.prisma.$transaction(async (tx) => {
      await tx.department.delete({ where: { id } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'department.deleted', entityType: 'department', entityId: id, client });
    });
  }

  private async mustFindDepartment(orgId: string, id: string) {
    const d = await this.prisma.department.findFirst({ where: { id, organizationId: orgId }, select: { id: true } });
    if (!d) throw new NotFoundException('Department not found');
  }

  // ------------------------------------------------------------------ teams
  async listTeams(user: AuthUser) {
    const rows = await this.prisma.team.findMany({ where: { organizationId: orgIdOf(user) }, orderBy: { name: 'asc' }, include: teamInclude });
    return rows.map(toTeamDto);
  }

  async getTeam(user: AuthUser, id: string) {
    const row = await this.prisma.team.findFirst({ where: { id, organizationId: orgIdOf(user) }, include: teamInclude });
    if (!row) throw new NotFoundException('Team not found');
    return toTeamDto(row);
  }

  private async assertUsers(orgId: string, ids: string[]) {
    if (!ids.length) return;
    const found = await this.prisma.user.count({ where: { id: { in: ids }, organizationId: orgId, deletedAt: null } });
    if (found !== new Set(ids).size) throw new BadRequestException('One or more users do not exist in this organization');
  }

  private async assertLead(orgId: string, leadId: string) {
    const lead = await this.prisma.user.findFirst({ where: { id: leadId, organizationId: orgId, deletedAt: null }, select: { role: true } });
    if (!lead) throw new BadRequestException('Team lead does not exist in this organization');
    if (!LEAD_ROLES.includes(lead.role)) throw new BadRequestException('A team lead must be a Team Lead, Project Manager or Organization Admin');
  }

  async createTeam(user: AuthUser, dto: TeamDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    if (dto.departmentId) await this.mustFindDepartment(orgId, dto.departmentId);
    if (dto.leadId) await this.assertLead(orgId, dto.leadId);
    const memberIds = [...new Set([...(dto.memberIds ?? []), ...(dto.leadId ? [dto.leadId] : [])])];
    await this.assertUsers(orgId, memberIds);
    const id = await this.prisma.$transaction(async (tx) => {
      const team = await tx.team.create({
        data: {
          organizationId: orgId,
          name: dto.name,
          description: dto.description,
          departmentId: dto.departmentId,
          leadId: dto.leadId,
          createdById: user.id,
          updatedById: user.id,
          members: { create: memberIds.map((userId) => ({ userId, organizationId: orgId })) },
        },
      });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'team.created', entityType: 'team', entityId: team.id, metadata: { name: dto.name, members: memberIds.length }, client });
      return team.id;
    });
    return this.getTeam(user, id);
  }

  async updateTeam(user: AuthUser, id: string, dto: UpdateTeamDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    await this.getTeam(user, id);
    if (dto.departmentId) await this.mustFindDepartment(orgId, dto.departmentId);
    if (dto.leadId) await this.assertLead(orgId, dto.leadId);
    await this.prisma.$transaction(async (tx) => {
      await tx.team.update({ where: { id }, data: { ...dto, updatedById: user.id } });
      if (dto.leadId) {
        await tx.teamMember.upsert({
          where: { teamId_userId: { teamId: id, userId: dto.leadId } },
          create: { teamId: id, userId: dto.leadId, organizationId: orgId },
          update: {},
        });
      }
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'team.updated', entityType: 'team', entityId: id, metadata: dto as unknown as Prisma.InputJsonValue, client });
    });
    return this.getTeam(user, id);
  }

  async setMembers(user: AuthUser, id: string, dto: TeamMembersDto, client: ClientInfo) {
    const orgId = orgIdOf(user);
    const team = await this.getTeam(user, id);
    const ids = [...new Set([...dto.userIds, ...(team.leadId ? [team.leadId] : [])])]; // the lead always stays a member
    await this.assertUsers(orgId, ids);
    await this.prisma.$transaction(async (tx) => {
      await tx.teamMember.deleteMany({ where: { teamId: id, userId: { notIn: ids } } });
      await tx.teamMember.createMany({ data: ids.map((userId) => ({ teamId: id, userId, organizationId: orgId })), skipDuplicates: true });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'team.members_changed', entityType: 'team', entityId: id, metadata: { members: ids.length }, client });
    });
    return this.getTeam(user, id);
  }

  async deleteTeam(user: AuthUser, id: string, client: ClientInfo) {
    const orgId = orgIdOf(user);
    await this.getTeam(user, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.team.delete({ where: { id } });
      await this.audit.logTx(tx, { organizationId: orgId, actorId: user.id, action: 'team.deleted', entityType: 'team', entityId: id, client });
    });
  }
}

@Controller('departments')
export class DepartmentsController {
  constructor(private readonly svc: OrgStructureService) {}
  @Get() list(@CurrentUser() u: AuthUser) { return this.svc.listDepartments(u); }
  @Post() @Roles(Role.ORG_ADMIN) create(@CurrentUser() u: AuthUser, @Body() dto: DepartmentDto, @Client() c: ClientInfo) { return this.svc.createDepartment(u, dto, c); }
  @Patch(':id') @Roles(Role.ORG_ADMIN) update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDepartmentDto, @Client() c: ClientInfo) { return this.svc.updateDepartment(u, id, dto, c); }
  @Delete(':id') @HttpCode(204) @Roles(Role.ORG_ADMIN) remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Client() c: ClientInfo) { return this.svc.deleteDepartment(u, id, c); }
}

@Controller('teams')
export class TeamsController {
  constructor(private readonly svc: OrgStructureService) {}
  @Get() list(@CurrentUser() u: AuthUser) { return this.svc.listTeams(u); }
  @Get(':id') get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.getTeam(u, id); }
  @Post() @Roles(Role.ORG_ADMIN) create(@CurrentUser() u: AuthUser, @Body() dto: TeamDto, @Client() c: ClientInfo) { return this.svc.createTeam(u, dto, c); }
  @Patch(':id') @Roles(Role.ORG_ADMIN) update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTeamDto, @Client() c: ClientInfo) { return this.svc.updateTeam(u, id, dto, c); }
  @Put(':id/members') @Roles(Role.ORG_ADMIN) members(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: TeamMembersDto, @Client() c: ClientInfo) { return this.svc.setMembers(u, id, dto, c); }
  @Delete(':id') @HttpCode(204) @Roles(Role.ORG_ADMIN) remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Client() c: ClientInfo) { return this.svc.deleteTeam(u, id, c); }
}

@Module({ controllers: [DepartmentsController, TeamsController], providers: [OrgStructureService] })
export class OrgStructureModule {}
