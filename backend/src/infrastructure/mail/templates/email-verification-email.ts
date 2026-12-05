/**
 * The email-verification email. Same constraints as password-reset-email.ts:
 * table layout and inline styles, hex values hardcoded, the accent exactly once
 * on the CTA. The CTA describes what the link does ("Confirm email"); nothing is
 * activated until the reader opens it.
 */

import { Locale } from '../../i18n/locales';
import type { RenderedEmail } from './password-reset-email';

export interface EmailVerificationEmailInput {
  locale: Locale;
  recipientName: string | null;
  verifyLink: string;
  expiresAt: Date;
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

interface VerifyCopy {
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

// Non-English copy is drafted by Claude; pt-PT is read by the owner, the rest
// await native review (docs/dev/TRANSLATIONS.md).
const COPY: Record<Locale, VerifyCopy> = {
  en: {
    dateLocale: 'en-GB',
    subject: 'Confirm your BoxOps email',
    greeting: (name) => (name ? `Hi ${name}` : 'Hi there'),
    title: 'Confirm your email',
    textBody:
      'Welcome to BoxOps. Open this link to confirm your email address and activate your account:',
    textExpiry: (expiry) =>
      `The link works for 24 hours (until ${expiry}, UTC) and can be used once.`,
    textIgnore:
      'If you did not create an account, ignore this email — nothing will be activated.',
    htmlIntro: 'welcome to BoxOps.',
    htmlDetail:
      'Confirm your email address to activate your account. If you did not create one, ignore this email — nothing will be activated.',
    cta: 'Confirm email',
    pasteHint: 'Or paste this into your browser:',
    htmlExpiry: (expiry) =>
      `This link works for 24 hours — until ${expiry} (UTC) — and can be used once.`,
  },
  'pt-PT': {
    dateLocale: 'pt-PT',
    subject: 'Confirma o teu email do BoxOps',
    greeting: (name) => (name ? `Olá ${name}` : 'Olá'),
    title: 'Confirma o teu email',
    textBody:
      'Bem-vindo ao BoxOps. Abre esta ligação para confirmares o teu endereço de email e ativares a tua conta:',
    textExpiry: (expiry) =>
      `A ligação funciona durante 24 horas (até ${expiry}, UTC) e só pode ser usada uma vez.`,
    textIgnore:
      'Se não criaste uma conta, ignora este email — nada será ativado.',
    htmlIntro: 'bem-vindo ao BoxOps.',
    htmlDetail:
      'Confirma o teu endereço de email para ativares a tua conta. Se não criaste uma, ignora este email — nada será ativado.',
    cta: 'Confirmar email',
    pasteHint: 'Ou cola isto no teu navegador:',
    htmlExpiry: (expiry) =>
      `Esta ligação funciona durante 24 horas — até ${expiry} (UTC) — e só pode ser usada uma vez.`,
  },
  'pt-BR': {
    dateLocale: 'pt-BR',
    subject: 'Confirme seu e-mail do BoxOps',
    greeting: (name) => (name ? `Olá ${name}` : 'Olá'),
    title: 'Confirme seu e-mail',
    textBody:
      'Boas-vindas ao BoxOps. Abra este link para confirmar seu endereço de e-mail e ativar sua conta:',
    textExpiry: (expiry) =>
      `O link funciona por 24 horas (até ${expiry}, UTC) e só pode ser usado uma vez.`,
    textIgnore:
      'Se você não criou uma conta, ignore este e-mail — nada será ativado.',
    htmlIntro: 'boas-vindas ao BoxOps.',
    htmlDetail:
      'Confirme seu endereço de e-mail para ativar sua conta. Se você não criou uma, ignore este e-mail — nada será ativado.',
    cta: 'Confirmar e-mail',
    pasteHint: 'Ou cole isto no seu navegador:',
    htmlExpiry: (expiry) =>
      `Este link funciona por 24 horas — até ${expiry} (UTC) — e só pode ser usado uma vez.`,
  },
  de: {
    dateLocale: 'de-DE',
    subject: 'Bestätige deine BoxOps-E-Mail-Adresse',
    greeting: (name) => (name ? `Hallo ${name}` : 'Hallo'),
    title: 'Bestätige deine E-Mail-Adresse',
    textBody:
      'Willkommen bei BoxOps. Öffne diesen Link, um deine E-Mail-Adresse zu bestätigen und dein Konto zu aktivieren:',
    textExpiry: (expiry) =>
      `Der Link gilt 24 Stunden (bis ${expiry}, UTC) und kann nur einmal verwendet werden.`,
    textIgnore:
      'Wenn du kein Konto erstellt hast, ignoriere diese E-Mail — es wird nichts aktiviert.',
    htmlIntro: 'willkommen bei BoxOps.',
    htmlDetail:
      'Bestätige deine E-Mail-Adresse, um dein Konto zu aktivieren. Wenn du keines erstellt hast, ignoriere diese E-Mail — es wird nichts aktiviert.',
    cta: 'E-Mail bestätigen',
    pasteHint: 'Oder füge das in deinen Browser ein:',
    htmlExpiry: (expiry) =>
      `Dieser Link gilt 24 Stunden — bis ${expiry} (UTC) — und kann nur einmal verwendet werden.`,
  },
  es: {
    dateLocale: 'es-ES',
    subject: 'Confirma tu correo de BoxOps',
    greeting: (name) => (name ? `Hola ${name}` : 'Hola'),
    title: 'Confirma tu correo',
    textBody:
      'Te damos la bienvenida a BoxOps. Abre este enlace para confirmar tu dirección de correo y activar tu cuenta:',
    textExpiry: (expiry) =>
      `El enlace funciona durante 24 horas (hasta ${expiry}, UTC) y solo se puede usar una vez.`,
    textIgnore:
      'Si no has creado una cuenta, ignora este correo — no se activará nada.',
    htmlIntro: 'te damos la bienvenida a BoxOps.',
    htmlDetail:
      'Confirma tu dirección de correo para activar tu cuenta. Si no has creado una, ignora este correo — no se activará nada.',
    cta: 'Confirmar correo',
    pasteHint: 'O pega esto en tu navegador:',
    htmlExpiry: (expiry) =>
      `Este enlace funciona durante 24 horas — hasta ${expiry} (UTC) — y solo se puede usar una vez.`,
  },
  fr: {
    dateLocale: 'fr-FR',
    subject: 'Confirme ton e-mail BoxOps',
    greeting: (name) => (name ? `Bonjour ${name}` : 'Bonjour'),
    title: 'Confirme ton e-mail',
    textBody:
      'Bienvenue sur BoxOps. Ouvre ce lien pour confirmer ton adresse e-mail et activer ton compte :',
    textExpiry: (expiry) =>
      `Le lien est valable 24 heures (jusqu'au ${expiry}, UTC) et ne peut être utilisé qu'une seule fois.`,
    textIgnore:
      "Si tu n'as pas créé de compte, ignore cet e-mail — rien ne sera activé.",
    htmlIntro: 'bienvenue sur BoxOps.',
    htmlDetail:
      "Confirme ton adresse e-mail pour activer ton compte. Si tu n'en as pas créé, ignore cet e-mail — rien ne sera activé.",
    cta: "Confirmer l'e-mail",
    pasteHint: 'Ou colle ceci dans ton navigateur :',
    htmlExpiry: (expiry) =>
      `Ce lien est valable 24 heures — jusqu'au ${expiry} (UTC) — et ne peut être utilisé qu'une seule fois.`,
  },
  it: {
    dateLocale: 'it-IT',
    subject: 'Conferma la tua email di BoxOps',
    greeting: (name) => (name ? `Ciao ${name}` : 'Ciao'),
    title: 'Conferma la tua email',
    textBody:
      'Benvenuto su BoxOps. Apri questo link per confermare il tuo indirizzo email e attivare il tuo account:',
    textExpiry: (expiry) =>
      `Il link è valido per 24 ore (fino al ${expiry}, UTC) e può essere usato una sola volta.`,
    textIgnore:
      'Se non hai creato un account, ignora questa email — non verrà attivato nulla.',
    htmlIntro: 'benvenuto su BoxOps.',
    htmlDetail:
      'Conferma il tuo indirizzo email per attivare il tuo account. Se non ne hai creato uno, ignora questa email — non verrà attivato nulla.',
    cta: "Conferma l'email",
    pasteHint: 'Oppure incolla questo nel tuo browser:',
    htmlExpiry: (expiry) =>
      `Questo link è valido per 24 ore — fino al ${expiry} (UTC) — e può essere usato una sola volta.`,
  },
  nl: {
    dateLocale: 'nl-NL',
    subject: 'Bevestig je BoxOps-e-mailadres',
    greeting: (name) => (name ? `Hoi ${name}` : 'Hoi'),
    title: 'Bevestig je e-mailadres',
    textBody:
      'Welkom bij BoxOps. Open deze link om je e-mailadres te bevestigen en je account te activeren:',
    textExpiry: (expiry) =>
      `De link is 24 uur geldig (tot ${expiry}, UTC) en kan één keer worden gebruikt.`,
    textIgnore:
      'Heb je geen account aangemaakt, negeer dan deze e-mail — er wordt niets geactiveerd.',
    htmlIntro: 'welkom bij BoxOps.',
    htmlDetail:
      'Bevestig je e-mailadres om je account te activeren. Heb je er geen aangemaakt, negeer dan deze e-mail — er wordt niets geactiveerd.',
    cta: 'E-mail bevestigen',
    pasteHint: 'Of plak dit in je browser:',
    htmlExpiry: (expiry) =>
      `Deze link is 24 uur geldig — tot ${expiry} (UTC) — en kan één keer worden gebruikt.`,
  },
};

export function renderEmailVerificationEmail(
  input: EmailVerificationEmailInput,
): RenderedEmail {
  const locale: Locale = input.locale in COPY ? input.locale : 'en';
  const c = COPY[locale];
  const subject = c.subject;
  const greeting = c.greeting(input.recipientName);
  const link = input.verifyLink;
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
