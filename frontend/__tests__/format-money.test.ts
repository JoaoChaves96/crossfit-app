import i18n from '@/i18n';
import { formatMoney } from '@/utils/format-money';

describe('formatMoney', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('formats euro cents in English', async () => {
    await i18n.changeLanguage('en');
    expect(formatMoney(4500)).toBe('€45.00');
  });

  it('follows the active locale', async () => {
    await i18n.changeLanguage('pt-PT');
    expect(formatMoney(123456)).toMatch(/^1\s?234,56\s€$/);
  });
});
