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

export interface SmtpTimeouts {
  connectionMs: number;
  greetingMs: number;
  socketMs: number;
}

/**
 * Give up within seconds, rather than nodemailer's default of minutes, when the SMTP server
 * cannot be reached (a host that blocks SMTP ports, for example). The Admin's request is not
 * held up, and the failure is reported as "email not sent" (ERR11).
 */
export const SMTP_TIMEOUTS: SmtpTimeouts = {
  connectionMs: 10_000,
  greetingMs: 10_000,
  socketMs: 30_000,
};

/** Sends email through an SMTP provider over TLS (SI02). */
export class SmtpMailer implements Mailer {
  private readonly transporter: Transporter;

  constructor(
    private readonly from: string,
    smtp: SmtpSettings,
    timeouts: SmtpTimeouts = SMTP_TIMEOUTS,
  ) {
    this.transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      requireTLS: !smtp.secure,
      connectionTimeout: timeouts.connectionMs,
      greetingTimeout: timeouts.greetingMs,
      socketTimeout: timeouts.socketMs,
      ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.pass } } : {}),
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}
