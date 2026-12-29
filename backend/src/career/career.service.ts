import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CareerService {
  constructor(private readonly prisma: PrismaService) {}

  async getWorkspace(userId: string) {
    let profile = await this.prisma.careerProfile.findUnique({ where: { userId } });
    if (!profile) {
      profile = await this.prisma.careerProfile.create({ data: { userId } });
    }

    const [resumes, applications, interviews, goals, learningActivities, savedOpportunities] = await Promise.all([
      this.prisma.resumeDocument.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } }),
      this.prisma.jobApplication.findMany({ where: { userId }, orderBy: { appliedAt: 'desc' } }),
      this.prisma.mockInterviewSession.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.growthGoal.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.learningActivity.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.savedOpportunity.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    ]);

    return {
      profile,
      resumes,
      applications,
      interviews,
      goals,
      learningActivities,
      savedOpportunities,
    };
  }

  async updateProfile(userId: string, body: Record<string, unknown>) {
    const allowed: Prisma.CareerProfileUpdateInput = {};
    const fields = [
      'preferredField',
      'workMode',
      'experienceLevel',
      'headline',
      'bio',
      'phone',
      'location',
      'linkedinUrl',
      'portfolioUrl',
      'githubUrl',
      'skills',
      'targetRoles',
      'interestsData',
      'assessmentData',
      'potentialReport',
      'consentPreferences',
      'timezone',
      'themePreference',
      'onboarded',
    ] as const;

    for (const key of fields) {
      if (key in body) {
        (allowed as Record<string, unknown>)[key] = body[key];
      }
    }

    return this.prisma.careerProfile.upsert({
      where: { userId },
      create: { userId, ...(allowed as Prisma.CareerProfileCreateWithoutUserInput) },
      update: allowed,
    });
  }

  async createResume(
    userId: string,
    body: { title: string; fileName: string; mimeType: string; fileSize: number; notes?: string; extractedText: string },
  ) {
    return this.prisma.resumeDocument.create({
      data: {
        userId,
        title: body.title,
        fileName: body.fileName,
        mimeType: body.mimeType,
        fileSize: body.fileSize,
        notes: body.notes ?? null,
        extractedText: (body.extractedText ?? '').slice(0, 40_000),
      },
    });
  }

  async updateResume(userId: string, id: string, body: { title?: string; notes?: string }) {
    const existing = await this.prisma.resumeDocument.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Resume not found');
    return this.prisma.resumeDocument.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      },
    });
  }

  async deleteResume(userId: string, id: string) {
    const existing = await this.prisma.resumeDocument.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Resume not found');
    await this.prisma.resumeDocument.delete({ where: { id } });
    return { ok: true };
  }

  async createApplication(
    userId: string,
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
    return this.prisma.jobApplication.create({
      data: {
        userId,
        jobId: body.jobId,
        jobTitle: body.jobTitle,
        companyName: body.companyName,
        field: body.field,
        workMode: body.workMode,
        location: body.location,
        notes: body.notes ?? null,
        resumeSnapshot: body.resumeSnapshot ?? Prisma.JsonNull,
      },
    });
  }

  async updateApplicationStatus(userId: string, id: string, status: string) {
    const existing = await this.prisma.jobApplication.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Application not found');
    return this.prisma.jobApplication.update({ where: { id }, data: { status } });
  }

  async createInterview(
    userId: string,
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
    return this.prisma.mockInterviewSession.create({
      data: {
        userId,
        jobTitle: body.jobTitle,
        companyName: body.companyName ?? 'Target Studio',
        interviewMode: body.interviewMode,
        resumeId: body.resumeId ?? null,
        transcript: body.transcript,
        scores: body.scores,
        feedback: body.feedback,
      },
    });
  }

  async deleteInterview(userId: string, id: string) {
    const existing = await this.prisma.mockInterviewSession.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Interview session not found');
    await this.prisma.mockInterviewSession.delete({ where: { id } });
    return { ok: true };
  }

  async createGoal(
    userId: string,
    body: { title: string; category: string; targetDate?: string; status?: string; notes?: string },
  ) {
    return this.prisma.growthGoal.create({
      data: {
        userId,
        title: body.title,
        category: body.category,
        targetDate: body.targetDate ?? null,
        status: body.status ?? 'Planned',
        notes: body.notes ?? null,
      },
    });
  }

  async updateGoal(userId: string, id: string, body: { status?: string; title?: string; notes?: string; targetDate?: string }) {
    const existing = await this.prisma.growthGoal.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Goal not found');
    return this.prisma.growthGoal.update({
      where: { id },
      data: {
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        ...(body.targetDate !== undefined ? { targetDate: body.targetDate } : {}),
      },
    });
  }

  async deleteGoal(userId: string, id: string) {
    const existing = await this.prisma.growthGoal.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Goal not found');
    await this.prisma.growthGoal.delete({ where: { id } });
    return { ok: true };
  }

  async createLearning(
    userId: string,
    body: { title: string; type: string; provider: string; hours: number; date: string; status?: string },
  ) {
    return this.prisma.learningActivity.create({
      data: {
        userId,
        title: body.title,
        type: body.type,
        provider: body.provider,
        hours: Number(body.hours) || 1,
        date: body.date,
        status: body.status ?? 'Completed',
      },
    });
  }

  async deleteLearning(userId: string, id: string) {
    const existing = await this.prisma.learningActivity.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Learning activity not found');
    await this.prisma.learningActivity.delete({ where: { id } });
    return { ok: true };
  }

  async saveOpportunity(userId: string, body: { jobId: string; jobData: Prisma.InputJsonValue }) {
    return this.prisma.savedOpportunity.upsert({
      where: { userId_jobId: { userId, jobId: body.jobId } },
      create: { userId, jobId: body.jobId, jobData: body.jobData },
      update: { jobData: body.jobData },
    });
  }

  async removeSavedOpportunity(userId: string, jobId: string) {
    await this.prisma.savedOpportunity.deleteMany({ where: { userId, jobId } });
    return { ok: true };
  }

  async exportAll(userId: string) {
    const workspace = await this.getWorkspace(userId);
    return {
      exportedAt: new Date().toISOString(),
      platform: 'ProjectFlow Career Studio',
      ...workspace,
    };
  }
}
