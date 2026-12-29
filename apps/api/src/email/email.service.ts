import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter?: nodemailer.Transporter;

  constructor(private readonly config: ConfigService) {
    // EMAIL_MODE=log prints messages to the console, for a machine without a mail server.
    if (this.logOnly) return;
    const port = Number(config.get('SMTP_PORT', '1025'));
    const user = config.get<string>('SMTP_USER');
    this.transporter = nodemailer.createTransport({
      host: config.get<string>('SMTP_HOST', 'localhost'),
      port,
      secure: port === 465,
      ...(user ? { auth: { user, pass: config.get<string>('SMTP_PASSWORD') } } : {}),
    });
  }

  private get logOnly() {
    return this.config.get('EMAIL_MODE') === 'log' && this.config.get('NODE_ENV') !== 'production';
  }

  async send(input: SendEmailInput): Promise<void> {
    if (this.logOnly) {
      this.logger.log(`To ${input.to}: ${input.subject}\n${input.text}`);
      return;
    }
    try {
      await this.transporter!.sendMail({
        from: this.config.get<string>('SMTP_FROM', 'no-reply@sportex.app'),
        ...input,
      });
    } catch (err) {
      this.logger.error(`Email "${input.subject}" was not delivered: ${(err as Error).message}`);
    }
  }
}
