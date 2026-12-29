import { Body, Controller, Get, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../common/auth-user';
import { Client, ClientInfo, CurrentUser, Roles } from '../common/decorators';
import { CreateProjectDto, ListProjectsQuery, SetMembersDto, UpdateProjectDto } from './dto/projects.dto';
import { ProjectsService } from './projects.service';

/** `:id` accepts the project UUID or its key (e.g. JLR). */
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: ListProjectsQuery) {
    return this.projects.list(user, q);
  }

  @Post()
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectDto, @Client() client: ClientInfo) {
    return this.projects.create(user, dto, client);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.projects.get(user, id);
  }

  @Get(':id/activity')
  activity(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.projects.activity(user, id);
  }

  @Patch(':id')
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateProjectDto, @Client() client: ClientInfo) {
    return this.projects.update(user, id, dto, client);
  }

  @Post(':id/archive')
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  archive(@CurrentUser() user: AuthUser, @Param('id') id: string, @Client() client: ClientInfo) {
    return this.projects.setArchived(user, id, true, client);
  }

  @Post(':id/restore')
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  restore(@CurrentUser() user: AuthUser, @Param('id') id: string, @Client() client: ClientInfo) {
    return this.projects.setArchived(user, id, false, client);
  }

  @Put(':id/members')
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  members(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: SetMembersDto, @Client() client: ClientInfo) {
    return this.projects.setMembers(user, id, dto, client);
  }
}

@Module({ controllers: [ProjectsController], providers: [ProjectsService], exports: [ProjectsService] })
export class ProjectsModule {}
