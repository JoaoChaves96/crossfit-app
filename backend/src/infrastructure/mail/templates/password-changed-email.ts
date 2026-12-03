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
  'pt-BR': {
    subject: 'Sua senha do BoxOps foi alterada',
    greeting: (name) => (name ? `Olá ${name}` : 'Olá'),
    title: 'Sua senha foi alterada',
    textChanged: 'A senha da sua conta BoxOps acabou de ser alterada.',
    nothingToDo: 'Se foi você, não precisa fazer nada.',
    textWarning:
      'Se não foi você, alguém sabe a sua senha. Use o link "Esqueceu a senha?" na tela de login para recuperar a conta e saiba que quem já está conectado continua conectado.',
    htmlChanged: 'a senha da sua conta BoxOps acabou de ser alterada.',
    htmlWarning: `Se não foi você, alguém sabe a sua senha. Use o link
            &ldquo;Esqueceu a senha?&rdquo; na tela de login para recuperar a
            conta &mdash; e saiba que quem já está conectado continua
            conectado.`,
  },
  de: {
    subject: 'Dein BoxOps-Passwort wurde geändert',
    greeting: (name) => (name ? `Hallo ${name}` : 'Hallo'),
    title: 'Dein Passwort wurde geändert',
    textChanged: 'Das Passwort deines BoxOps-Kontos wurde gerade geändert.',
    nothingToDo: 'Wenn du das warst, musst du nichts tun.',
    textWarning:
      'Wenn nicht, kennt jemand anderes dein Passwort. Nutze den Link "Passwort vergessen?" auf dem Anmeldebildschirm, um das Konto zurückzuholen, und beachte: Wer bereits angemeldet ist, bleibt angemeldet.',
    htmlChanged: 'das Passwort deines BoxOps-Kontos wurde gerade geändert.',
    htmlWarning: `Wenn nicht, kennt jemand anderes dein Passwort. Nutze den Link
            &bdquo;Passwort vergessen?&ldquo; auf dem Anmeldebildschirm, um das
            Konto zur&uuml;ckzuholen &mdash; und beachte: Wer bereits angemeldet
            ist, bleibt angemeldet.`,
  },
  es: {
    subject: 'Tu contraseña de BoxOps ha cambiado',
    greeting: (name) => (name ? `Hola ${name}` : 'Hola'),
    title: 'Tu contraseña ha cambiado',
    textChanged: 'La contraseña de tu cuenta de BoxOps acaba de cambiar.',
    nothingToDo: 'Si has sido tú, no tienes que hacer nada.',
    textWarning:
      'Si no has sido tú, otra persona conoce tu contraseña. Usa el enlace "¿Has olvidado tu contraseña?" de la pantalla de inicio de sesión para recuperar la cuenta, y ten en cuenta que quien ya haya iniciado sesión sigue con la sesión iniciada.',
    htmlChanged: 'la contraseña de tu cuenta de BoxOps acaba de cambiar.',
    htmlWarning: `Si no has sido tú, otra persona conoce tu contraseña. Usa el enlace
            &laquo;&iquest;Has olvidado tu contrase&ntilde;a?&raquo; de la pantalla de
            inicio de sesi&oacute;n para recuperar la cuenta &mdash; y ten en cuenta
            que quien ya haya iniciado sesi&oacute;n sigue con la sesi&oacute;n
            iniciada.`,
  },
  fr: {
    subject: 'Ton mot de passe BoxOps a été modifié',
    greeting: (name) => (name ? `Bonjour ${name}` : 'Bonjour'),
    title: 'Ton mot de passe a été modifié',
    textChanged: "Le mot de passe de ton compte BoxOps vient d'être modifié.",
    nothingToDo: "Si c'est toi, tu n'as rien à faire.",
    textWarning:
      "Si ce n'est pas toi, quelqu'un d'autre connaît ton mot de passe. Utilise le lien « Mot de passe oublié ? » sur l'écran de connexion pour récupérer le compte, et garde en tête que les personnes déjà connectées le restent.",
    htmlChanged: "le mot de passe de ton compte BoxOps vient d'être modifié.",
    htmlWarning: `Si ce n'est pas toi, quelqu'un d'autre conna&icirc;t ton mot de passe.
            Utilise le lien &laquo;&nbsp;Mot de passe oubli&eacute;&nbsp;?&nbsp;&raquo;
            sur l'&eacute;cran de connexion pour r&eacute;cup&eacute;rer le compte
            &mdash; et garde en t&ecirc;te que les personnes d&eacute;j&agrave;
            connect&eacute;es le restent.`,
  },
  it: {
    subject: 'La tua password di BoxOps è stata modificata',
    greeting: (name) => (name ? `Ciao ${name}` : 'Ciao'),
    title: 'La tua password è stata modificata',
    textChanged: 'La password del tuo account BoxOps è appena stata modificata.',
    nothingToDo: 'Se sei stato tu, non devi fare nulla.',
    textWarning:
      'Se non sei stato tu, qualcun altro conosce la tua password. Usa il link "Password dimenticata?" nella schermata di accesso per riprendere il controllo dell\'account, e ricorda che chi è già connesso resta connesso.',
    htmlChanged: 'la password del tuo account BoxOps è appena stata modificata.',
    htmlWarning: `Se non sei stato tu, qualcun altro conosce la tua password. Usa il
            link &ldquo;Password dimenticata?&rdquo; nella schermata di accesso per
            riprendere il controllo dell'account &mdash; e ricorda che chi &egrave;
            gi&agrave; connesso resta connesso.`,
  },
  nl: {
    subject: 'Je BoxOps-wachtwoord is gewijzigd',
    greeting: (name) => (name ? `Hoi ${name}` : 'Hoi'),
    title: 'Je wachtwoord is gewijzigd',
    textChanged: 'Het wachtwoord van je BoxOps-account is zojuist gewijzigd.',
    nothingToDo: 'Was jij dat, dan hoef je niets te doen.',
    textWarning:
      'Was jij het niet, dan kent iemand anders je wachtwoord. Gebruik de link "Wachtwoord vergeten?" op het inlogscherm om het account terug te krijgen, en houd er rekening mee dat wie al is ingelogd, ingelogd blijft.',
    htmlChanged: 'het wachtwoord van je BoxOps-account is zojuist gewijzigd.',
    htmlWarning: `Was jij het niet, dan kent iemand anders je wachtwoord. Gebruik de
            link &ldquo;Wachtwoord vergeten?&rdquo; op het inlogscherm om het
            account terug te krijgen &mdash; en houd er rekening mee dat wie al
            is ingelogd, ingelogd blijft.`,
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
