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
  private readonly transporter: nodemailer.Transporter;
  private readonly from: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST', 'localhost');
    const port = Number(this.configService.get<string>('SMTP_PORT', '1025'));
    this.from = this.configService.get<string>(
      'SMTP_FROM',
      'no-reply@sportex.app',
    );
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
    });
  }

  async send(input: SendEmailInput): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
    } catch (err) {
      this.logger.warn(
        `SMTP delivery skipped/failed for ${input.to}: ${(err as Error).message}`,
      );
    }
  }
}
