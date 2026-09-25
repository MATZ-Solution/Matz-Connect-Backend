export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Port for sending email; adapters are chosen by configuration (SMTP in production). */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}
