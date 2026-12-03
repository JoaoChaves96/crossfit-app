import { getLocales } from 'expo-localization';

export const SUPPORTED_LOCALES = ['en', 'pt-PT', 'pt-BR', 'de', 'es', 'fr', 'it', 'nl'] as const;
export const ENABLED_LOCALES = ['en', 'pt-PT', 'pt-BR', 'de', 'es', 'fr', 'it', 'nl'] as const;
export type Locale = (typeof ENABLED_LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  'pt-PT': 'Português (Portugal)',
  'pt-BR': 'Português (Brasil)',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  it: 'Italiano',
  nl: 'Nederlands',
};

const normalise = (tag: string) => tag.replace(/_/g, '-').toLowerCase();

/** In preference order, the first tag that matches an enabled locale exactly or by language wins; else 'en'. */
export function resolveDeviceLocale(tags: readonly string[]): Locale {
  const norm = tags.filter((t) => typeof t === 'string').map(normalise);
  for (const tag of norm) {
    const found =
      ENABLED_LOCALES.find((l) => l.toLowerCase() === tag) ??
      ENABLED_LOCALES.find((l) => l.toLowerCase().split('-')[0] === tag.split('-')[0]);
    if (found) return found;
  }
  return 'en';
}

/** The device's preferred language mapped to an enabled locale. */
export function detectDeviceLocale(): Locale {
  return resolveDeviceLocale(getLocales().map((l) => l.languageTag));
}
