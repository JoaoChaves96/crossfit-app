import type { ReactElement } from 'react';
import { render } from '@testing-library/react-native';
import i18n from '@/i18n';
import type { Locale } from '@/i18n/locales';

/** Renders in `locale`; the suite-wide default is restored by the next test's afterEach/setActiveLocale. */
export function renderWithLocale(ui: ReactElement, locale: Locale) {
  i18n.changeLanguage(locale);
  return render(ui);
}
