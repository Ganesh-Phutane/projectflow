import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../common/auth-user';
import { Client, ClientInfo, CurrentUser, Roles } from '../common/decorators';
import { InviteUserDto, ListUsersQuery, UpdateUserDto } from './dto/users.dto';
import { InvitationService, UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** Every org member can list colleagues (assignee pickers need it). */
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: ListUsersQuery) {
    return this.users.list(user, q);
  }

  /** PRD: POST /api/users. Admin-only; creates the user in "invited" state and e-mails the activation link. */
  @Post()
  @Roles(Role.ORG_ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: InviteUserDto, @Client() client: ClientInfo) {
    return this.users.invite(user, dto, client);
  }

  /** Admin: any role. Project Manager: Team Lead / Member / Viewer only (PRD "Manage users: Limited"). */
  @Post('invitations')
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  invite(@CurrentUser() user: AuthUser, @Body() dto: InviteUserDto, @Client() client: ClientInfo) {
    return this.users.invite(user, dto, client);
  }

  @Post(':id/resend-invite')
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  resend(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Client() client: ClientInfo) {
    return this.users.resendInvite(user, id, client);
  }

  @Get(':id')
  profile(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.users.profile(user, id);
  }

  @Patch(':id')
  @Roles(Role.ORG_ADMIN)
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto, @Client() client: ClientInfo) {
    return this.users.update(user, id, dto, client);
  }
}

@Module({
  controllers: [UsersController],
  providers: [UsersService, InvitationService],
  exports: [InvitationService],
})
export class UsersModule {}
