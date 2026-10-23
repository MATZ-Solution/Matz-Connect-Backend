import { readFileSync } from 'node:fs';
import { PRODUCT_NAME, type AccountLinkPurpose } from '@matz/shared';
import type { MailAttachment, MailMessage } from './mailer.js';

/**
 * The logo travels inside the email as an inline (CID) attachment. Mail apps then show it
 * without fetching anything, so it appears even when the app runs on a private address such as
 * localhost, and in apps that block remote images. It sits on white, so it stays visible when a
 * mail app darkens the message.
 */
const LOGO: MailAttachment = {
  filename: 'matz-logo.png',
  content: readFileSync(new URL('../../../assets/email-logo.png', import.meta.url)),
  contentType: 'image/png',
  cid: 'matz-logo@daily-log',
};

const HOUR_MS = 60 * 60_000;

/** "72 hours", "1 hour", "30 minutes". */
export function describeDuration(ms: number): string {
  const [amount, unit] =
    ms % HOUR_MS === 0 ? [ms / HOUR_MS, 'hour'] : [Math.round(ms / 60_000), 'minute'];
  return `${amount} ${unit}${amount === 1 ? '' : 's'}`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** The wording names the company, since one product serves many companies (DEC-018). */
function copyFor(
  purpose: AccountLinkPurpose,
  companyName: string,
): { subject: string; intro: string; action: string } {
  return purpose === 'invite'
    ? {
        subject: `Welcome to ${PRODUCT_NAME}: set your password`,
        intro: `${companyName} has created an account for you on ${PRODUCT_NAME}. Choose your password to sign in.`,
        action: 'Set your password',
      }
    : {
        subject: `Reset your ${PRODUCT_NAME} password`,
        intro: `We received a request to reset the password for your ${PRODUCT_NAME} account at ${companyName}.`,
        action: 'Choose a new password',
      };
}

/**
 * A table-based layout with every style inline (VS03): the only way HTML holds together across
 * Outlook, Gmail and mobile mail apps alike, none of which read a `<style>` block the same way.
 */
function accountLinkHtml(input: {
  companyName: string;
  recipientName: string;
  url: string;
  copy: { subject: string; intro: string; action: string };
  expiry: string;
  ignore: string;
}): string {
  const { companyName, recipientName, url, copy, expiry, ignore } = input;
  const logo = `cid:${LOGO.cid}`;
  const preheader = `${copy.action} to continue with ${PRODUCT_NAME}.`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(copy.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#eef0eb;font-family:Arial,Helvetica,sans-serif;color:#16211d">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0eb;padding:32px 16px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
            <tr>
              <td style="height:5px;line-height:5px;font-size:0;background:linear-gradient(90deg,#1f5d55,#b6862c)">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:32px 36px 8px">
                <img src="${logo}" width="160" height="95" alt="${escapeHtml(companyName)}" style="display:block;width:160px;height:auto;border:0" />
              </td>
            </tr>
            <tr>
              <td style="padding:20px 36px 0">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6">Hi ${escapeHtml(recipientName)},</p>
                <p style="margin:0 0 24px;font-size:16px;line-height:1.6">${escapeHtml(copy.intro)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 36px 28px">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="border-radius:8px;background:#1f5d55">
                      <a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px">${escapeHtml(copy.action)}</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 36px 32px">
                <p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:#4b5750">${escapeHtml(expiry)}</p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#4b5750">${escapeHtml(ignore)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 36px;border-top:1px solid #dfe1d8;background:#fafaf8">
                <p style="margin:0 0 4px;font-size:12px;line-height:1.6;color:#7c877f">Sent by ${escapeHtml(companyName)} via ${PRODUCT_NAME}.</p>
                <p style="margin:0;font-size:12px;line-height:1.6;color:#a3ab9f">Transforming Lives Through Technology &middot; matzsolutions.com</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/** The invitation and password-reset emails (D06). */
export function accountLinkEmail(input: {
  purpose: AccountLinkPurpose;
  companyName: string;
  recipientName: string;
  url: string;
  validForMs: number;
}): Omit<MailMessage, 'to'> {
  const copy = copyFor(input.purpose, input.companyName);
  const expiry = `The link works once and expires in ${describeDuration(input.validForMs)}.`;
  const ignore = "If you weren't expecting this email, you can ignore it.";

  const text = [
    `Hi ${input.recipientName},`,
    '',
    copy.intro,
    '',
    `${copy.action}: ${input.url}`,
    '',
    expiry,
    ignore,
  ].join('\n');

  const html = accountLinkHtml({
    companyName: input.companyName,
    recipientName: input.recipientName,
    url: input.url,
    copy,
    expiry,
    ignore,
  });

  return { subject: copy.subject, text, html, attachments: [LOGO] };
}
