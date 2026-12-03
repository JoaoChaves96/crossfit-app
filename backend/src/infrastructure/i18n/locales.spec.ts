import { isEnabledLocale, resolveLocale } from './locales';

describe('locales', () => {
  it.each([
    ['pt-PT', 'pt-PT'],
    ['en', 'en'],
    ['ja', 'en'],
    ['', 'en'],
    [null, 'en'],
    [undefined, 'en'],
  ])('resolveLocale(%j) is %s', (input, expected) => {
    expect(resolveLocale(input)).toBe(expected);
  });

  it('isEnabledLocale rejects unknown values', () => {
    expect(isEnabledLocale('xx')).toBe(false);
    expect(isEnabledLocale('pt-PT')).toBe(true);
  });
});
