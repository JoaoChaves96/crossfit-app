/**
 * The password-reset email. One wording — unlike invites there is no role split.
 *
 * Same constraints as invite-email.ts: table layout and inline styles because
 * email clients do not do flexbox; hex values hardcoded rather than importing
 * the frontend's token module across the project boundary; the accent appears
 * exactly once, on the CTA.
 *
 * The CTA reads "Choose a new password" — it describes what the link opens, a
 * screen where the reader types a password. Nothing is reset by clicking.
 */

import { Locale } from '../../i18n/locales';

export interface PasswordResetEmailInput {
  locale: Locale;
  recipientName: string | null;
  resetLink: string;
  expiresAt: Date;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const ACCENT = '#E23B4E';
const INK_STRONG = '#1A1A1A';
const INK_MUTED = '#5C5C5C';
const HAIRLINE = '#E5E2DD';
const PAPER = '#FBFAF8';

const SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// timeZone pinned to UTC: without it the same instant renders as a different
// day depending on the host's clock zone, so staging and a laptop disagree.
function formatExpiry(expiresAt: Date, dateLocale: string): string {
  return expiresAt.toLocaleDateString(dateLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

interface ResetCopy {
  dateLocale: string;
  subject: string;
  greeting: (name: string | null) => string;
  title: string;
  textBody: string;
  textExpiry: (expiry: string) => string;
  textIgnore: string;
  htmlIntro: string;
  htmlDetail: string;
  cta: string;
  pasteHint: string;
  htmlExpiry: (expiry: string) => string;
}

const COPY: Record<Locale, ResetCopy> = {
  en: {
    dateLocale: 'en-GB',
    subject: 'Reset your BoxOps password',
    greeting: (name) => (name ? `Hi ${name}` : 'Hi there'),
    title: 'Reset your password',
    textBody:
      'Someone asked to reset the password on your BoxOps account. If it was you, open this link to choose a new one:',
    textExpiry: (expiry) =>
      `The link works for 1 hour (until ${expiry}, UTC) and can be used once.`,
    textIgnore:
      'If it was not you, ignore this email — your password has not changed.',
    htmlIntro: 'someone asked to reset the password on your BoxOps account.',
    htmlDetail:
      'If it was you, choose a new one below. If it was not, ignore this email — your password has not changed.',
    cta: 'Choose a new password',
    pasteHint: 'Or paste this into your browser:',
    htmlExpiry: (expiry) =>
      `This link works for 1 hour — until ${expiry} (UTC) — and can be used once.`,
  },
  // Draft pt-PT copy (European Portuguese); the owner reviews it.
  'pt-PT': {
    dateLocale: 'pt-PT',
    subject: 'Repõe a tua palavra-passe do BoxOps',
    greeting: (name) => (name ? `Olá ${name}` : 'Olá'),
    title: 'Repõe a tua palavra-passe',
    textBody:
      'Alguém pediu para repor a palavra-passe da tua conta BoxOps. Se foste tu, abre esta ligação para escolheres uma nova:',
    textExpiry: (expiry) =>
      `A ligação funciona durante 1 hora (até ${expiry}, UTC) e só pode ser usada uma vez.`,
    textIgnore:
      'Se não foste tu, ignora este email — a tua palavra-passe não foi alterada.',
    htmlIntro: 'alguém pediu para repor a palavra-passe da tua conta BoxOps.',
    htmlDetail:
      'Se foste tu, escolhe uma nova abaixo. Se não foste, ignora este email — a tua palavra-passe não foi alterada.',
    cta: 'Definir nova palavra-passe',
    pasteHint: 'Ou cola isto no teu navegador:',
    htmlExpiry: (expiry) =>
      `Esta ligação funciona durante 1 hora — até ${expiry} (UTC) — e só pode ser usada uma vez.`,
  },
};

export function renderPasswordResetEmail(
  input: PasswordResetEmailInput,
): RenderedEmail {
  const locale: Locale = input.locale in COPY ? input.locale : 'en';
  const c = COPY[locale];
  const subject = c.subject;
  const greeting = c.greeting(input.recipientName);
  const link = input.resetLink;
  const expiry = formatExpiry(input.expiresAt, c.dateLocale);

  const text = [
    `${greeting},`,
    '',
    c.textBody,
    '',
    link,
    '',
    c.textExpiry(expiry),
    '',
    c.textIgnore,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background-color:${PAPER};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${PAPER};padding:32px 0;">
  <tr>
    <td align="center">
      <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="width:520px;max-width:100%;background-color:#FFFFFF;border:1px solid ${HAIRLINE};">
        <tr>
          <td style="padding:28px 28px 12px 28px;font-family:${SANS};font-size:20px;font-weight:700;color:${INK_STRONG};">
            ${c.title}
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px 16px 28px;font-family:${SANS};font-size:15px;line-height:1.55;color:${INK_STRONG};">
            ${escapeHtml(greeting)}, ${c.htmlIntro}
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px 24px 28px;font-family:${SANS};font-size:15px;line-height:1.55;color:${INK_MUTED};">
            ${c.htmlDetail}
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px 24px 28px;">
            <a href="${escapeHtml(link)}" style="display:inline-block;background-color:${ACCENT};color:#FFFFFF;font-family:${SANS};font-size:15px;font-weight:600;text-decoration:none;padding:12px 22px;">
              ${c.cta}
            </a>
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px 24px 28px;font-family:${SANS};font-size:13px;line-height:1.5;color:${INK_MUTED};">
            ${c.pasteHint}<br />
            <span style="word-break:break-all;">${escapeHtml(link)}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px;">
            <div style="height:1px;background-color:${HAIRLINE};"></div>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 28px 24px 28px;font-family:${SANS};font-size:12px;line-height:1.5;color:${INK_MUTED};">
            ${escapeHtml(c.htmlExpiry(expiry))}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  return { subject, html, text };
}
