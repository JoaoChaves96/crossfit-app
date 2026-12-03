/**
 * The "your password was changed" notification.
 *
 * This is the only signal a user gets that someone who already knew their
 * password has taken the account: a change revokes no existing session
 * (docs/log/epics/PASSWORD_RESET_EPIC.md), so without this mail the takeover is silent.
 * That is why it carries no link and no CTA — **it has no accent at all**. The
 * reader either did this and can ignore it, or did not and must act, and the
 * action is the reset flow they already know how to reach. A CTA here would be
 * a click-this-to-secure-your-account link in an email about account security,
 * which is the exact shape of a phishing message.
 *
 * Same constraints as the sibling templates: table layout and inline styles
 * because email clients do not do flexbox, and hex values hardcoded rather than
 * importing the frontend's token module across the project boundary.
 */

import { Locale } from '../../i18n/locales';

export interface PasswordChangedEmailInput {
  locale: Locale;
  recipientName: string | null;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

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

interface ChangedCopy {
  subject: string;
  greeting: (name: string | null) => string;
  title: string;
  textChanged: string;
  nothingToDo: string;
  textWarning: string;
  htmlChanged: string;
  // Already-escaped html (entities and all), embedded as-is.
  htmlWarning: string;
}

const COPY: Record<Locale, ChangedCopy> = {
  en: {
    subject: 'Your BoxOps password was changed',
    greeting: (name) => (name ? `Hi ${name}` : 'Hi there'),
    title: 'Your password was changed',
    textChanged: 'The password on your BoxOps account was just changed.',
    nothingToDo: 'If you did this, there is nothing to do.',
    textWarning:
      'If you did not, someone else knows your password. Use the "Forgot password?" link on the sign-in screen to take the account back, and be aware that anyone already signed in stays signed in.',
    htmlChanged: 'the password on your BoxOps account was just changed.',
    htmlWarning: `If you did not, someone else knows your password. Use the
            &ldquo;Forgot password?&rdquo; link on the sign-in screen to take the
            account back &mdash; and note that anyone already signed in stays
            signed in.`,
  },
  // Draft pt-PT copy (European Portuguese); the owner reviews it.
  'pt-PT': {
    subject: 'A tua palavra-passe do BoxOps foi alterada',
    greeting: (name) => (name ? `Olá ${name}` : 'Olá'),
    title: 'A tua palavra-passe foi alterada',
    textChanged: 'A palavra-passe da tua conta BoxOps acabou de ser alterada.',
    nothingToDo: 'Se foste tu, não precisas de fazer nada.',
    textWarning:
      'Se não foste tu, alguém conhece a tua palavra-passe. Usa a ligação "Esqueceste-te da palavra-passe?" no ecrã de início de sessão para recuperar a conta, e tem em conta que quem já tiver sessão iniciada continua com sessão iniciada.',
    htmlChanged: 'a palavra-passe da tua conta BoxOps acabou de ser alterada.',
    htmlWarning: `Se não foste tu, alguém conhece a tua palavra-passe. Usa a ligação
            &laquo;Esqueceste-te da palavra-passe?&raquo; no ecrã de início de sessão
            para recuperar a conta &mdash; e tem em conta que quem já tiver sessão
            iniciada continua com sessão iniciada.`,
  },
};

export function renderPasswordChangedEmail(
  input: PasswordChangedEmailInput,
): RenderedEmail {
  const locale: Locale = input.locale in COPY ? input.locale : 'en';
  const c = COPY[locale];
  const subject = c.subject;
  const greeting = c.greeting(input.recipientName);

  const text = [
    `${greeting},`,
    '',
    c.textChanged,
    '',
    c.nothingToDo,
    '',
    c.textWarning,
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
            ${escapeHtml(greeting)}, ${c.htmlChanged}
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px 24px 28px;font-family:${SANS};font-size:15px;line-height:1.55;color:${INK_MUTED};">
            ${c.nothingToDo}
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px;">
            <div style="height:1px;background-color:${HAIRLINE};"></div>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 28px 24px 28px;font-family:${SANS};font-size:13px;line-height:1.5;color:${INK_MUTED};">
            ${c.htmlWarning}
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
