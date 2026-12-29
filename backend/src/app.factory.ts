import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { env } from './config/env';

/** Shared by main.ts and the e2e tests so tests exercise the real pipeline. */
export function configureApp(app: INestApplication): void {
  const http = app.getHttpAdapter().getInstance();
  http.disable('x-powered-by');
  if (env.TRUST_PROXY) http.set('trust proxy', 1);

  app.setGlobalPrefix('api');

  // Swagger UI needs inline scripts, so the strict default CSP is relaxed for /api/docs only.
  const strict = helmet();
  const docs = helmet({ contentSecurityPolicy: false });
  app.use((req: Request, res: Response, next: NextFunction) => (req.path.startsWith('/api/docs') ? docs : strict)(req, res, next));

  app.use(cookieParser());
  app.enableCors({
    // Single trusted origin, never "*" (we use credentials). Any other origin gets NO CORS headers at all.
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => cb(null, !origin || origin === env.FRONTEND_ORIGIN),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-PF-CSRF'],
    maxAge: 600,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip unknown properties ...
      forbidNonWhitelisted: true, // ... and reject them: blocks mass-assignment (e.g. sending organizationId or role)
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
}
