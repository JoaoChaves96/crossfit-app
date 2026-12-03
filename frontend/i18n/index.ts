import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import ptPT from '@/locales/pt-PT.json';
import type { Locale } from './locales';

// Sync init: resources are bundled, so there is no loading state. escapeValue is
// off because React escapes; skipOnVariables stays at its default (true) so a
// user-authored value such as "$t(common.save)" renders literally.
i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, 'pt-PT': { translation: ptPT } },
  lng: 'en',
  fallbackLng: 'en',
  returnNull: false,
  interpolation: { escapeValue: false },
  initAsync: false,
});

export async function setActiveLocale(locale: Locale): Promise<void> {
  await i18n.changeLanguage(locale);
}

export default i18n;
