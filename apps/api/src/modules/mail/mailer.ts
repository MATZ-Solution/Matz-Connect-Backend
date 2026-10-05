/** A file sent with a message; the HTML can show it inline as `<img src="cid:…">`. */
export interface MailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
  cid: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
}

/** Port for sending email; adapters are chosen by configuration (SMTP in production). */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}
