import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.factory';
import { MailMessage, MailService } from '../../src/mail/mail.module';
import { PrismaService } from '../../src/prisma/prisma.service';

/** Replaces SMTP: collects every outgoing e-mail so tests can follow real invitation / reset links. */
export class MailCapture {
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
  to(email: string) {
    return this.sent.filter((m) => m.to === email);
  }
  /** value of ?token=... in the most recent mail to `email` */
  tokenFor(email: string): string {
    const last = this.to(email).at(-1);
    const m = last && /token=([A-Za-z0-9_-]+)/.exec(last.text);
    if (!m) throw new Error(`No e-mail with a token was sent to ${email}`);
    return m[1]!;
  }
}

export interface TestApp {
  app: INestApplication;
  mail: MailCapture;
  prisma: PrismaService;
  c: ReturnType<typeof client>;
  close: () => Promise<void>;
}

export async function createApp(): Promise<TestApp> {
  const mail = new MailCapture();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, mail, prisma: app.get(PrismaService), c: client(app), close: () => app.close() };
}

export function client(app: INestApplication) {
  const s = () => request(app.getHttpServer());
  const auth = (r: request.Test, token?: string | null) => (token ? r.set('Authorization', `Bearer ${token}`) : r);
  return {
    raw: s,
    get: (path: string, token?: string | null) => auth(s().get(`/api${path}`), token),
    post: (path: string, token?: string | null, body?: object) => auth(s().post(`/api${path}`), token).send(body ?? {}),
    put: (path: string, token?: string | null, body?: object) => auth(s().put(`/api${path}`), token).send(body ?? {}),
    patch: (path: string, token?: string | null, body?: object) => auth(s().patch(`/api${path}`), token).send(body ?? {}),
    del: (path: string, token?: string | null) => auth(s().delete(`/api${path}`), token),
  };
}
