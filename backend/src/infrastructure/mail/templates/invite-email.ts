/**
 * The invite emails. Two wordings, one layout.
 *
 * Constraints that look like mistakes but are not:
 * - Table layout and inline styles. Email clients do not do flexbox.
 * - No @font-face, so the Named-Face Rule cannot apply literally; a system
 *   serif/sans stack is as close to Clean Ink as email gets.
 * - Hex values are hardcoded. A backend file importing the frontend's token
 *   module would be a new cross-boundary dependency for two colours.
 * - The accent appears exactly once (the CTA button). One Accent Rule.
 * - The CTA says "View invite", not "Accept invite". The link only opens the
 *   invite screen in the app, where accepting is a separate, deliberate press.
 *   A button that claims to accept would commit the reader to a gym by one
 *   click from their inbox — a promise the link does not keep.
 */

import { Locale } from '../../i18n/locales';

export interface InviteEmailInput {
  locale: Locale;
  role: 'athlete' | 'coach';
  gymName: string;
  inviterName: string | null;
  inviteLink: string;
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

interface InviteCopy {
  dateLocale: string;
  subject: (role: InviteEmailInput['role'], gymName: string) => string;
  intro: (
    role: InviteEmailInput['role'],
    gymName: string,
    inviterName: string | null,
  ) => string;
  detail: Record<InviteEmailInput['role'], string>;
  viewYourInvite: string;
  viewInvite: string;
  pasteHint: string;
  expires: (expiry: string) => string;
}

const COPY: Record<Locale, InviteCopy> = {
  en: {
    dateLocale: 'en-GB',
    subject: (role, gymName) =>
      role === 'coach'
        ? `${gymName} invited you to coach on BoxOps`
        : `You're invited to join ${gymName} on BoxOps`,
    intro: (role, gymName, inviterName) => {
      const verb = role === 'coach' ? 'coach at' : 'join';
      return inviterName
        ? `${inviterName} invited you to ${verb} ${gymName}.`
        : `You've been invited to ${verb} ${gymName}.`;
    },
    detail: {
      coach:
        'Accepting adds you to their coaching staff — you will be able to see your assigned ' +
        'classes, mark attendance, and view results.',
      athlete: 'Accepting lets you book classes and log your results.',
    },
    viewYourInvite: 'View your invite:',
    viewInvite: 'View invite',
    pasteHint: 'Or paste this into your browser:',
    expires: (expiry) =>
      `This link expires on ${expiry} — 7 days from when it was sent.`,
  },
  // Draft pt-PT copy (European Portuguese); the owner reviews it.
  'pt-PT': {
    dateLocale: 'pt-PT',
    subject: (role, gymName) =>
      role === 'coach'
        ? `${gymName} convidou-te para treinar no BoxOps`
        : `Foste convidado para te juntares a ${gymName} no BoxOps`,
    intro: (role, gymName, inviterName) => {
      const what = role === 'coach' ? 'treinar em' : 'te juntares a';
      return inviterName
        ? `${inviterName} convidou-te para ${what} ${gymName}.`
        : `Foste convidado para ${what} ${gymName}.`;
    },
    detail: {
      coach:
        'Ao aceitares, passas a fazer parte da equipa de treinadores — vais poder ver as tuas ' +
        'aulas atribuídas, registar presenças e consultar resultados.',
      athlete:
        'Ao aceitares, podes reservar aulas e registar os teus resultados.',
    },
    viewYourInvite: 'Ver o teu convite:',
    viewInvite: 'Ver convite',
    pasteHint: 'Ou cola isto no teu navegador:',
    expires: (expiry) =>
      `Esta ligação expira a ${expiry} — 7 dias após o envio.`,
  },
  'pt-BR': {
    dateLocale: 'pt-BR',
    subject: (role, gymName) =>
      role === 'coach'
        ? `${gymName} convidou você para treinar no BoxOps`
        : `Você recebeu um convite para entrar em ${gymName} no BoxOps`,
    intro: (role, gymName, inviterName) => {
      const what = role === 'coach' ? 'treinar em' : 'entrar em';
      return inviterName
        ? `${inviterName} convidou você para ${what} ${gymName}.`
        : `Você recebeu um convite para ${what} ${gymName}.`;
    },
    detail: {
      coach:
        'Ao aceitar, você passa a fazer parte da equipe de treinadores — poderá ver suas ' +
        'aulas atribuídas, registrar presenças e consultar resultados.',
      athlete: 'Ao aceitar, você poderá reservar aulas e registrar seus resultados.',
    },
    viewYourInvite: 'Ver seu convite:',
    viewInvite: 'Ver convite',
    pasteHint: 'Ou cole isto no seu navegador:',
    expires: (expiry) => `Este link expira em ${expiry} — 7 dias após o envio.`,
  },
  de: {
    dateLocale: 'de-DE',
    subject: (role, gymName) =>
      role === 'coach'
        ? `${gymName} hat dich eingeladen, bei BoxOps als Coach zu arbeiten`
        : `Du wurdest eingeladen, ${gymName} auf BoxOps beizutreten`,
    intro: (role, gymName, inviterName) => {
      const what =
        role === 'coach'
          ? `als Coach bei ${gymName} zu arbeiten`
          : `${gymName} beizutreten`;
      return inviterName
        ? `${inviterName} hat dich eingeladen, ${what}.`
        : `Du wurdest eingeladen, ${what}.`;
    },
    detail: {
      coach:
        'Mit der Annahme gehörst du zum Coaching-Team — du kannst deine zugewiesenen ' +
        'Kurse sehen, Anwesenheiten erfassen und Ergebnisse einsehen.',
      athlete: 'Mit der Annahme kannst du Kurse buchen und deine Ergebnisse festhalten.',
    },
    viewYourInvite: 'Deine Einladung ansehen:',
    viewInvite: 'Einladung ansehen',
    pasteHint: 'Oder füge das in deinen Browser ein:',
    expires: (expiry) =>
      `Dieser Link läuft am ${expiry} ab — 7 Tage nach dem Versand.`,
  },
  es: {
    dateLocale: 'es-ES',
    subject: (role, gymName) =>
      role === 'coach'
        ? `${gymName} te ha invitado a ser coach en BoxOps`
        : `Te han invitado a unirte a ${gymName} en BoxOps`,
    intro: (role, gymName, inviterName) => {
      const what = role === 'coach' ? 'ser coach en' : 'unirte a';
      return inviterName
        ? `${inviterName} te ha invitado a ${what} ${gymName}.`
        : `Te han invitado a ${what} ${gymName}.`;
    },
    detail: {
      coach:
        'Al aceptar, pasas a formar parte del equipo de coaches — podrás ver tus clases ' +
        'asignadas, marcar la asistencia y consultar los resultados.',
      athlete: 'Al aceptar, podrás reservar clases y registrar tus resultados.',
    },
    viewYourInvite: 'Ver tu invitación:',
    viewInvite: 'Ver invitación',
    pasteHint: 'O pega esto en tu navegador:',
    expires: (expiry) =>
      `Este enlace caduca el ${expiry} — 7 días después de su envío.`,
  },
  fr: {
    dateLocale: 'fr-FR',
    subject: (role, gymName) =>
      role === 'coach'
        ? `${gymName} t'invite à coacher sur BoxOps`
        : `Invitation à rejoindre ${gymName} sur BoxOps`,
    intro: (role, gymName, inviterName) => {
      const what = role === 'coach' ? 'coacher chez' : 'rejoindre';
      return inviterName
        ? `${inviterName} t'a envoyé une invitation pour ${what} ${gymName}.`
        : `Tu as reçu une invitation pour ${what} ${gymName}.`;
    },
    detail: {
      coach:
        "En acceptant, tu rejoins l'équipe des coachs — tu pourras voir tes cours " +
        'attribués, noter les présences et consulter les résultats.',
      athlete:
        'En acceptant, tu pourras réserver des cours et enregistrer tes résultats.',
    },
    viewYourInvite: 'Voir ton invitation :',
    viewInvite: "Voir l'invitation",
    pasteHint: 'Ou colle ceci dans ton navigateur :',
    expires: (expiry) =>
      `Ce lien expire le ${expiry} — 7 jours après son envoi.`,
  },
  it: {
    dateLocale: 'it-IT',
    subject: (role, gymName) =>
      role === 'coach'
        ? `Hai ricevuto un invito da ${gymName} per fare il coach su BoxOps`
        : `Hai ricevuto un invito per unirti a ${gymName} su BoxOps`,
    intro: (role, gymName, inviterName) => {
      const what = role === 'coach' ? 'fare il coach presso' : 'unirti a';
      return inviterName
        ? `${inviterName} ti ha mandato un invito per ${what} ${gymName}.`
        : `Hai ricevuto un invito per ${what} ${gymName}.`;
    },
    detail: {
      coach:
        'Accettando, entri a far parte dello staff dei coach — potrai vedere i tuoi corsi ' +
        'assegnati, segnare le presenze e consultare i risultati.',
      athlete:
        'Accettando, potrai prenotare le lezioni e registrare i tuoi risultati.',
    },
    viewYourInvite: 'Vedi il tuo invito:',
    viewInvite: 'Vedi invito',
    pasteHint: 'Oppure incolla questo nel tuo browser:',
    expires: (expiry) =>
      `Questo link scade il ${expiry} — 7 giorni dopo l'invio.`,
  },
  nl: {
    dateLocale: 'nl-NL',
    subject: (role, gymName) =>
      role === 'coach'
        ? `${gymName} nodigt je uit om coach te worden op BoxOps`
        : `Je bent uitgenodigd om lid te worden van ${gymName} op BoxOps`,
    intro: (role, gymName, inviterName) => {
      const what = role === 'coach' ? 'coach te worden bij' : 'lid te worden van';
      return inviterName
        ? `${inviterName} heeft je uitgenodigd om ${what} ${gymName}.`
        : `Je bent uitgenodigd om ${what} ${gymName}.`;
    },
    detail: {
      coach:
        'Als je accepteert, word je onderdeel van het coachteam — je kunt dan je ' +
        'toegewezen lessen zien, aanwezigheid registreren en resultaten bekijken.',
      athlete: 'Als je accepteert, kun je lessen boeken en je resultaten registreren.',
    },
    viewYourInvite: 'Bekijk je uitnodiging:',
    viewInvite: 'Uitnodiging bekijken',
    pasteHint: 'Of plak dit in je browser:',
    expires: (expiry) =>
      `Deze link verloopt op ${expiry} — 7 dagen na verzending.`,
  },
};

export function renderInviteEmail(input: InviteEmailInput): RenderedEmail {
  const locale: Locale = input.locale in COPY ? input.locale : 'en';
  const c = COPY[locale];
  const { role, gymName, inviterName } = input;
  const subject = c.subject(role, gymName);
  const intro = c.intro(role, gymName, inviterName);
  const detail = c.detail[role];
  // timeZone pinned to UTC so the day does not depend on the host's clock zone.
  const expiry = input.expiresAt.toLocaleDateString(c.dateLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const link = input.inviteLink;

  const text = [
    intro,
    '',
    detail,
    '',
    c.viewYourInvite,
    link,
    '',
    c.expires(expiry),
    '',
    'BoxOps',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="${locale}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${PAPER};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${PAPER};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid ${HAIRLINE};">
        <tr>
          <td style="padding:24px 28px 8px 28px;font-family:${SANS};font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:${INK_MUTED};">
            BoxOps
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px;">
            <div style="height:1px;background-color:${HAIRLINE};"></div>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 28px 8px 28px;font-family:${SANS};font-size:18px;line-height:1.4;font-weight:600;color:${INK_STRONG};">
            ${escapeHtml(intro)}
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px 24px 28px;font-family:${SANS};font-size:15px;line-height:1.55;color:${INK_MUTED};">
            ${escapeHtml(detail)}
          </td>
        </tr>
        <tr>
          <td style="padding:0 28px 24px 28px;">
            <a href="${escapeHtml(link)}" style="display:inline-block;background-color:${ACCENT};color:#FFFFFF;font-family:${SANS};font-size:15px;font-weight:600;text-decoration:none;padding:12px 22px;">
              ${c.viewInvite}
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
            ${escapeHtml(c.expires(expiry))}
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
