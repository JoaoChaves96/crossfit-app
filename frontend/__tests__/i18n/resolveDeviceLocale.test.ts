import { resolveDeviceLocale } from '@/i18n/locales';

describe('resolveDeviceLocale', () => {
  it.each([
    [['pt-PT'], 'pt-PT'],
    [['pt-BR'], 'pt-BR'],
    [['pt'], 'pt-PT'],
    [['pt_PT'], 'pt-PT'],
    [['pt-AO'], 'pt-PT'],
    [['en-GB'], 'en'],
    [['de-DE'], 'de'],
    [['es-MX'], 'es'],
    [['fr_CA'], 'fr'],
    [['it'], 'it'],
    [['nl-BE'], 'nl'],
    [['ja-JP'], 'en'],
    [['EN'], 'en'],
    [['zh-Hans-CN'], 'en'],
    [[], 'en'],
    [['de-DE', 'pt-BR'], 'de'],
    [['en-GB', 'en-PT', 'pt-PT'], 'en'],
  ])('%j -> %s', (tags, expected) => {
    expect(resolveDeviceLocale(tags as string[])).toBe(expected);
  });
});
