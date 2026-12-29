import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccessModule } from './access/access.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CareerModule } from './career/career.module';
import { AuthGuard, JWT_AUDIENCE, JWT_ISSUER } from './common/guards/auth.guard';
import { env } from './config/env';
import { DashboardModule } from './dashboard/dashboard.module';
import { IssuesModule } from './issues/issues.module';
import { MailModule } from './mail/mail.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrgStructureModule } from './org-structure/org-structure.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { PrismaModule } from './prisma/prisma.service';
import { ProjectsModule } from './projects/projects.module';
import { ReportsModule } from './reports/reports.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: env.THROTTLE_GLOBAL_LIMIT }]),
    JwtModule.register({
      global: true,
      secret: env.JWT_SECRET,
      signOptions: { algorithm: 'HS256', expiresIn: env.ACCESS_TOKEN_TTL_SECONDS, issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
    }),
    PrismaModule,
    AuditModule,
    MailModule,
    NotificationsModule,
    AccessModule,
    AuthModule,
    OrganizationsModule,
    UsersModule,
    OrgStructureModule,
    ProjectsModule,
    IssuesModule,
    DashboardModule,
    ReportsModule,
    CareerModule,
  ],
  providers: [
    // Order matters: cut off floods before doing any token/database work.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
