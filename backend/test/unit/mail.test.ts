import { createServer, type Server } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { SmtpMailer } from '../../src/services/mail/smtp-mailer.js';
import { accountLinkEmail } from '../../src/services/mail/templates.js';

const HOUR_MS = 3_600_000;

describe('account emails name the company (DEC-018)', () => {
  const email = (purpose: 'invite' | 'reset', companyName = 'Acme Traders') =>
    accountLinkEmail({
      purpose,
      companyName,
      recipientName: 'Ali Raza',
      url: 'https://dailylog.example.com/set-password#token=abc',
      validForMs: HOUR_MS,
    });

  it('says who created the account in an invitation', () => {
    expect(email('invite').text).toContain(
      'Acme Traders has created an account for you on MATZ Daily Log.',
    );
  });

  it('says which company the account belongs to in a password reset', () => {
    expect(email('reset').text).toContain(
      'reset the password for your MATZ Daily Log account at Acme Traders.',
    );
  });

  it('escapes the company name in the HTML version', () => {
    const { html } = email('invite', 'Smith & <Sons>');

    expect(html).toContain('Smith &amp; &lt;Sons&gt;');
    expect(html).not.toContain('<Sons>');
  });

  it('carries its logo inside the message, so it shows without loading anything', () => {
    const { html, attachments } = email('invite');
    const [logo] = attachments ?? [];

    expect(logo).toMatchObject({ contentType: 'image/png', cid: expect.any(String) });
    expect(logo?.content.length).toBeGreaterThan(1000);
    expect(html).toContain(`src="cid:${logo?.cid}"`);
    expect(html).not.toMatch(/<img[^>]+src="https?:/);
  });
});

describe('SMTP mailer', () => {
  let server: Server | undefined;

  afterEach(async () => {
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  });

  it('gives up quickly when the SMTP server never answers, instead of hanging the request', async () => {
    // Accepts the connection but never sends the SMTP greeting, like a silently blocked port.
    server = createServer(() => {});
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('No port');
    const mailer = new SmtpMailer(
      'MATZ Daily Log <no-reply@example.com>',
      { host: '127.0.0.1', port: address.port, secure: false, user: undefined, pass: undefined },
      { connectionMs: 200, greetingMs: 200, socketMs: 200 },
    );

    const started = Date.now();
    await expect(
      mailer.send({ to: 'ali@example.com', subject: 'Hi', text: 'Hi', html: '<p>Hi</p>' }),
    ).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});
