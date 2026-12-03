import en from '@/locales/en.json';
import ptPT from '@/locales/pt-PT.json';
import ptBR from '@/locales/pt-BR.json';
import de from '@/locales/de.json';
import es from '@/locales/es.json';
import fr from '@/locales/fr.json';
import itIT from '@/locales/it.json';
import nl from '@/locales/nl.json';
import { ENABLED_LOCALES } from '@/i18n/locales';

const byLocale: Record<string, unknown> = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, de, es, fr, it: itIT, nl };

function flatten(obj: unknown, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') Object.assign(out, flatten(v, key));
    else out[key] = String(v);
  }
  return out;
}
// Plural suffix sets differ per language (en: one/other, pt: one/many/other), so compare the base keys.
const PLURAL = /_(zero|one|two|few|many|other)$/;
const baseKeys = (o: Record<string, string>) => [...new Set(Object.keys(o).map((k) => k.replace(PLURAL, '')))].sort();
const placeholders = (s: string) => (s.match(/{{\s*\w+\s*}}/g) ?? []).sort();

const pluralBase = (key: string) => key.replace(PLURAL, '');
const suffixOf = (key: string) => PLURAL.exec(key)![1];

/** base key -> suffixes present, for plural keys only. */
function pluralForms(o: Record<string, string>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const key of Object.keys(o)) {
    if (PLURAL.test(key)) (out[pluralBase(key)] ??= []).push(suffixOf(key));
  }
  return out;
}

describe('locale parity', () => {
  const base = flatten(en);
  it.each(ENABLED_LOCALES.filter((l) => l !== 'en'))('%s matches en', (locale) => {
    const other = flatten(byLocale[locale]);
    expect(baseKeys(other)).toEqual(baseKeys(base));
    for (const value of Object.values(other)) {
      expect(value.trim()).not.toBe('');
    }
  });
  it.each(ENABLED_LOCALES)('%s has every plural form its language needs', (locale) => {
    const flat = flatten(byLocale[locale]);
    const needed = [...new Intl.PluralRules(locale).resolvedOptions().pluralCategories].sort();
    for (const [key, suffixes] of Object.entries(pluralForms(flat))) {
      expect({ key, suffixes: [...suffixes].sort() }).toEqual({ key, suffixes: needed });
    }
  });
  it.each(ENABLED_LOCALES)('%s keeps the placeholders of the English text on every key', (locale) => {
    const flat = flatten(byLocale[locale]);
    for (const [key, value] of Object.entries(flat)) {
      const refKey = PLURAL.test(key) ? `${pluralBase(key)}_other` : key;
      const ref = base[refKey];
      expect({ key, hasEnglish: ref !== undefined }).toEqual({ key, hasEnglish: true });
      expect({ key, placeholders: placeholders(value) }).toEqual({ key, placeholders: placeholders(ref) });
    }
  });
  it('en has no empty values', () => {
    for (const v of Object.values(base)) expect(v.trim()).not.toBe('');
  });
});
