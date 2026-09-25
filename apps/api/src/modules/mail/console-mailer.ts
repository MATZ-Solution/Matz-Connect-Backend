import type { Logger } from 'pino';
import type { MailMessage, Mailer } from './mailer.js';

/**
 * Development-only mailer: writes emails to the log instead of sending them, so invitation and
 * reset links can be opened locally without an SMTP account. Configuration refuses it in production.
 */
export class ConsoleMailer implements Mailer {
  constructor(private readonly logger: Logger) {}

  send(message: MailMessage): Promise<void> {
    this.logger.info(
      { to: message.to, subject: message.subject },
      `Email not sent (MAIL_TRANSPORT=console):\n${message.text}`,
    );
    return Promise.resolve();
  }
}
