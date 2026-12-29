import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../common/auth-user';
import { CurrentUser } from '../common/decorators';
import { CareerService } from './career.service';

@Controller('career')
export class CareerController {
  constructor(private readonly career: CareerService) {}

  @Get('workspace')
  getWorkspace(@CurrentUser() user: AuthUser) {
    return this.career.getWorkspace(user.id);
  }

  @Patch('profile')
  updateProfile(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.career.updateProfile(user.id, body);
  }

  @Post('resumes')
  createResume(
    @CurrentUser() user: AuthUser,
    @Body()
    body: { title: string; fileName: string; mimeType: string; fileSize: number; notes?: string; extractedText: string },
  ) {
    return this.career.createResume(user.id, body);
  }

  @Patch('resumes/:id')
  updateResume(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: { title?: string; notes?: string }) {
    return this.career.updateResume(user.id, id, body);
  }

  @Delete('resumes/:id')
  deleteResume(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.career.deleteResume(user.id, id);
  }

  @Post('applications')
  createApplication(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      jobId: string;
      jobTitle: string;
      companyName: string;
      field: string;
      workMode: string;
      location: string;
      notes?: string;
      resumeSnapshot?: Prisma.InputJsonValue;
    },
  ) {
    return this.career.createApplication(user.id, body);
  }

  @Patch('applications/:id')
  updateApplicationStatus(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: { status: string }) {
    return this.career.updateApplicationStatus(user.id, id, body.status);
  }

  @Post('interviews')
  createInterview(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      jobTitle: string;
      companyName?: string;
      interviewMode: string;
      resumeId?: string;
      transcript: Prisma.InputJsonValue;
      scores: Prisma.InputJsonValue;
      feedback: Prisma.InputJsonValue;
    },
  ) {
    return this.career.createInterview(user.id, body);
  }

  @Delete('interviews/:id')
  deleteInterview(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.career.deleteInterview(user.id, id);
  }

  @Post('goals')
  createGoal(
    @CurrentUser() user: AuthUser,
    @Body() body: { title: string; category: string; targetDate?: string; status?: string; notes?: string },
  ) {
    return this.career.createGoal(user.id, body);
  }

  @Patch('goals/:id')
  updateGoal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status?: string; title?: string; notes?: string; targetDate?: string },
  ) {
    return this.career.updateGoal(user.id, id, body);
  }

  @Delete('goals/:id')
  deleteGoal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.career.deleteGoal(user.id, id);
  }

  @Post('learning')
  createLearning(
    @CurrentUser() user: AuthUser,
    @Body() body: { title: string; type: string; provider: string; hours: number; date: string; status?: string },
  ) {
    return this.career.createLearning(user.id, body);
  }

  @Delete('learning/:id')
  deleteLearning(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.career.deleteLearning(user.id, id);
  }

  @Post('saved')
  saveOpportunity(@CurrentUser() user: AuthUser, @Body() body: { jobId: string; jobData: Prisma.InputJsonValue }) {
    return this.career.saveOpportunity(user.id, body);
  }

  @Delete('saved/:jobId')
  removeSavedOpportunity(@CurrentUser() user: AuthUser, @Param('jobId') jobId: string) {
    return this.career.removeSavedOpportunity(user.id, jobId);
  }

  @Get('export')
  exportAll(@CurrentUser() user: AuthUser) {
    return this.career.exportAll(user.id);
  }
}
