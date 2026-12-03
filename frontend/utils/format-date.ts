import i18n from '@/i18n';

/** Locale-aware date formatting; English keeps each call site's own tag (none = device default) so today's output is unchanged. */
export function formatDate(
  value: Date | string,
  options: Intl.DateTimeFormatOptions,
  englishTag?: string,
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  // Intl throws on an invalid date; the old toLocaleDateString returned this string.
  if (Number.isNaN(date.getTime())) return 'Invalid Date';
  const lang = i18n.language;
  const tag = lang === 'en' ? englishTag : lang;
  return new Intl.DateTimeFormat(tag, options).format(date);
}
