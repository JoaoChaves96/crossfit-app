import { DEFAULT_LOCALE, Locale } from '../../infrastructure/i18n/locales';
import { NotificationEntity } from './entities/notification.entity';

type Type = NotificationEntity['type'];
type Data = Record<string, string>;
type Copy = { title: string; body: string };
type Fmt = (data: Data, date: (d: string) => string) => Copy;

const classAt =
  (title: string, at: string, on: string): Fmt =>
  (d, date) => ({
    title,
    body: `${d.classTypeName} ${at} ${d.scheduledTime} ${on} ${date(d.scheduledDate)}`,
  });

const changed =
  (title: string, moved: string, to: string, relocated: string): Fmt =>
  (d, date) => {
    const parts: string[] = [];
    if (d.movedToDate && d.movedToTime) {
      parts.push(`${moved} ${date(d.movedToDate)} ${to} ${d.movedToTime}`);
    }
    if (d.relocated === 'true') parts.push(relocated);
    return { title, body: `${d.classTypeName} — ${parts.join(', ')}` };
  };

// Pt-PT is European Portuguese; owner reviews the wording.
const DICTIONARY: Record<Locale, Partial<Record<Type, Fmt>>> = {
  en: {
    booking_confirmed: classAt('Booking Confirmed', 'at', 'on'),
    waitlist_promoted: classAt("You're In!", 'at', 'on'),
    class_cancelled: classAt('Class Cancelled', 'at', 'on'),
    class_changed: changed(
      'Class Updated',
      'moved to',
      'at',
      'location changed',
    ),
    class_reminder: (d) => ({
      title: 'Starting Soon',
      body: `${d.classTypeName} in ${d.minutes} minutes`,
    }),
  },
  'pt-PT': {
    booking_confirmed: classAt('Reserva confirmada', 'às', 'em'),
    waitlist_promoted: classAt('Já estás dentro!', 'às', 'em'),
    class_cancelled: classAt('Aula cancelada', 'às', 'em'),
    class_changed: changed(
      'Aula atualizada',
      'passou para',
      'às',
      'local alterado',
    ),
    class_reminder: (d) => ({
      title: 'A começar em breve',
      body: `${d.classTypeName} dentro de ${d.minutes} minutos`,
    }),
  },
  'pt-BR': {
    booking_confirmed: classAt('Reserva confirmada', 'às', 'em'),
    waitlist_promoted: classAt('Você entrou!', 'às', 'em'),
    class_cancelled: classAt('Aula cancelada', 'às', 'em'),
    class_changed: changed('Aula atualizada', 'mudou para', 'às', 'local alterado'),
    class_reminder: (d) => ({
      title: 'Começa em breve',
      body: `${d.classTypeName} em ${d.minutes} minutos`,
    }),
  },
  de: {
    booking_confirmed: classAt('Buchung bestätigt', 'um', 'am'),
    waitlist_promoted: classAt('Du bist dabei!', 'um', 'am'),
    class_cancelled: classAt('Klasse abgesagt', 'um', 'am'),
    class_changed: changed('Klasse geändert', 'verschoben auf', 'um', 'Ort geändert'),
    class_reminder: (d) => ({
      title: 'Gleich geht es los',
      body: `${d.classTypeName} in ${d.minutes} Minuten`,
    }),
  },
  es: {
    booking_confirmed: classAt('Reserva confirmada', 'a las', 'el'),
    waitlist_promoted: classAt('¡Tienes plaza!', 'a las', 'el'),
    class_cancelled: classAt('Clase cancelada', 'a las', 'el'),
    class_changed: changed('Clase actualizada', 'cambiada a', 'a las', 'lugar cambiado'),
    class_reminder: (d) => ({
      title: 'Empieza pronto',
      body: `${d.classTypeName} en ${d.minutes} minutos`,
    }),
  },
  fr: {
    booking_confirmed: classAt('Réservation confirmée', 'à', 'le'),
    waitlist_promoted: classAt('Tu as une place !', 'à', 'le'),
    class_cancelled: classAt('Cours annulé', 'à', 'le'),
    class_changed: changed('Cours modifié', 'déplacé au', 'à', 'lieu modifié'),
    class_reminder: (d) => ({
      title: 'Ça commence bientôt',
      body: `${d.classTypeName} dans ${d.minutes} minutes`,
    }),
  },
  it: {
    booking_confirmed: classAt('Prenotazione confermata', 'alle', 'il'),
    waitlist_promoted: classAt('Sei dentro!', 'alle', 'il'),
    class_cancelled: classAt('Lezione annullata', 'alle', 'il'),
    class_changed: changed('Lezione aggiornata', 'spostata al', 'alle', 'luogo cambiato'),
    class_reminder: (d) => ({
      title: 'Inizia a breve',
      body: `${d.classTypeName} tra ${d.minutes} minuti`,
    }),
  },
  nl: {
    booking_confirmed: classAt('Reservering bevestigd', 'om', 'op'),
    waitlist_promoted: classAt('Je doet mee!', 'om', 'op'),
    class_cancelled: classAt('Les geannuleerd', 'om', 'op'),
    class_changed: changed('Les gewijzigd', 'verplaatst naar', 'om', 'locatie gewijzigd'),
    class_reminder: (d) => ({
      title: 'Begint binnenkort',
      body: `${d.classTypeName} over ${d.minutes} minuten`,
    }),
  },
};

const REQUIRED: Record<Type, string[]> = {
  booking_confirmed: ['scheduledDate', 'scheduledTime'],
  waitlist_promoted: ['scheduledDate', 'scheduledTime'],
  class_cancelled: ['scheduledDate', 'scheduledTime'],
  class_reminder: ['minutes'],
  class_changed: [],
  announcement: [],
};

/** A 'YYYY-MM-DD' calendar day, formatted without any timezone shift. */
function formatDay(locale: Locale): (d: string) => string {
  return (d) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date(`${d}T00:00:00Z`));
}

/**
 * Renders a stored notification in the reader's language. Rows without the
 * structured data (every row written before this existed) and announcements
 * keep their stored text.
 */
export function renderNotification(
  n: { type: Type; title: string; body: string; data: Data },
  locale: Locale,
): { title: string; body: string } {
  const stored = { title: n.title, body: n.body };
  const d = n.data ?? {};
  if (n.type === 'announcement' || !d.classTypeName) return stored;
  if (REQUIRED[n.type].some((k) => !d[k])) return stored;
  if (
    n.type === 'class_changed' &&
    !(d.movedToDate && d.movedToTime) &&
    d.relocated !== 'true'
  ) {
    return stored;
  }
  const fmt = (DICTIONARY[locale] ?? DICTIONARY[DEFAULT_LOCALE])[n.type];
  if (!fmt) return stored;
  try {
    return fmt(d, formatDay(DICTIONARY[locale] ? locale : DEFAULT_LOCALE));
  } catch {
    // A malformed stored date must not 500 the whole list; show the stored text.
    return stored;
  }
}
