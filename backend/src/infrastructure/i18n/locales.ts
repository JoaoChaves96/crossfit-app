export const ENABLED_LOCALES = ['en', 'pt-PT', 'pt-BR', 'de', 'es', 'fr', 'it', 'nl'] as const;
export type Locale = (typeof ENABLED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export function isEnabledLocale(v: unknown): v is Locale {
  return (ENABLED_LOCALES as readonly unknown[]).includes(v);
}

export function resolveLocale(v: string | null | undefined): Locale {
  return isEnabledLocale(v) ? v : DEFAULT_LOCALE;
}
