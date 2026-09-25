import type { Logger } from 'pino';
import type { AppConfig } from '../../config/env.js';
import { ConsoleMailer } from './console-mailer.js';
import type { Mailer } from './mailer.js';
import { SmtpMailer } from './smtp-mailer.js';

export function createMailer(mail: AppConfig['mail'], logger: Logger): Mailer {
  if (mail.transport === 'smtp' && mail.smtp) return new SmtpMailer(mail.from, mail.smtp);
  return new ConsoleMailer(logger);
}
