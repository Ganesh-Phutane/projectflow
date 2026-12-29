import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Transactional e-mail via SMTP. With no SMTP_HOST configured (local development) messages are
 * written to the console instead, so invitation and reset links are still usable.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private transporter?: Transporter;

  private get transport(): Transporter | undefined {
    if (!env.SMTP_HOST) return undefined;
    this.transporter ??= createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
    return this.transporter;
  }

  async send(msg: MailMessage): Promise<void> {
    const t = this.transport;
    if (!t) {
      if (env.NODE_ENV !== 'test') {
        this.logger.log(`(SMTP not configured) e-mail to ${msg.to}\n  Subject: ${msg.subject}\n  ${msg.text.replace(/\n/g, '\n  ')}`);
      }
      return;
    }
    try {
      await t.sendMail({ from: env.SMTP_FROM, to: msg.to, subject: msg.subject, text: msg.text });
    } catch (err) {
      // A mail outage must not fail the business action that triggered the e-mail.
      this.logger.error(`Failed to send e-mail to ${msg.to}: ${(err as Error).message}`);
    }
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}
