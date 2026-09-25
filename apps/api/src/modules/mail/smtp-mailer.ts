import nodemailer, { type Transporter } from 'nodemailer';
import type { MailMessage, Mailer } from './mailer.js';

export interface SmtpSettings {
  host: string;
  port: number;
  /** true for implicit TLS (port 465); otherwise STARTTLS is required. */
  secure: boolean;
  user: string | undefined;
  pass: string | undefined;
}

/** Sends email through an SMTP provider over TLS (SI02). */
export class SmtpMailer implements Mailer {
  private readonly transporter: Transporter;

  constructor(
    private readonly from: string,
    smtp: SmtpSettings,
  ) {
    this.transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      requireTLS: !smtp.secure,
      ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.pass } } : {}),
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}
