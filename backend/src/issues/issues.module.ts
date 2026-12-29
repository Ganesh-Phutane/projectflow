import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { AuthUser } from '../common/auth-user';
import { Client, ClientInfo, CurrentUser } from '../common/decorators';
import { BulkUpdateDto, CommentDto, CreateIssueDto, IssueQuery, ReassignmentRequestDto, UpdateIssueDto } from './dto/issues.dto';
import { IssuesService } from './issues.service';

/** `:id` accepts the task UUID or its human key (e.g. JLR-101). */
@Controller('issues')
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: IssueQuery) {
    return this.issues.list(user, q);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateIssueDto, @Client() client: ClientInfo) {
    return this.issues.create(user, dto, client);
  }

  // Declared before ':id' so that "bulk" is not captured as an id.
  @Patch('bulk')
  bulk(@CurrentUser() user: AuthUser, @Body() dto: BulkUpdateDto, @Client() client: ClientInfo) {
    return this.issues.bulkUpdate(user, dto, client);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.issues.get(user, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateIssueDto, @Client() client: ClientInfo) {
    return this.issues.update(user, id, dto, client);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string, @Client() client: ClientInfo) {
    return this.issues.remove(user, id, client);
  }

  @Post(':id/comments')
  comment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CommentDto, @Client() client: ClientInfo) {
    return this.issues.comment(user, id, dto, client);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  reopen(@CurrentUser() user: AuthUser, @Param('id') id: string, @Client() client: ClientInfo) {
    return this.issues.reopen(user, id, client);
  }

  @Post(':id/duplicate')
  duplicate(@CurrentUser() user: AuthUser, @Param('id') id: string, @Client() client: ClientInfo) {
    return this.issues.duplicate(user, id, client);
  }

  @Post(':id/request-reassignment')
  @HttpCode(200)
  requestReassignment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ReassignmentRequestDto, @Client() client: ClientInfo) {
    return this.issues.requestReassignment(user, id, dto, client);
  }

  @Post(':id/watch')
  @HttpCode(200)
  watch(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.issues.setWatching(user, id, true);
  }

  @Delete(':id/watch')
  unwatch(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.issues.setWatching(user, id, false);
  }
}

@Module({ controllers: [IssuesController], providers: [IssuesService], exports: [IssuesService] })
export class IssuesModule {}
