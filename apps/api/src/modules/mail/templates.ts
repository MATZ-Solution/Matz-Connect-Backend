import { PRODUCT_NAME, type AccountLinkPurpose } from '@matz/shared';
import type { MailMessage } from './mailer.js';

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

  const html = `<!doctype html>
<html lang="en"><body style="font-family:Arial,Helvetica,sans-serif;color:#16211d;line-height:1.5">
<p>Hi ${escapeHtml(input.recipientName)},</p>
<p>${escapeHtml(copy.intro)}</p>
<p><a href="${escapeHtml(input.url)}" style="display:inline-block;padding:10px 18px;background:#1f5d55;color:#ffffff;border-radius:8px;text-decoration:none">${escapeHtml(copy.action)}</a></p>
<p>${escapeHtml(expiry)}<br>${escapeHtml(ignore)}</p>
</body></html>`;

  return { subject: copy.subject, text, html };
}
