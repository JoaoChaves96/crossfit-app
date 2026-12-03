import { setActiveLocale } from '@/i18n';
import { formatDate } from '@/utils/format-date';

const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', timeZone: 'UTC' };
const d = new Date('2026-03-05T12:00:00Z');

afterEach(() => setActiveLocale('en'));

it('en uses the call site tag', async () => {
  expect(formatDate(d, opts, 'en-GB')).toBe(new Intl.DateTimeFormat('en-GB', opts).format(d));
  expect(formatDate(d, opts, 'en-GB')).toBe('5 March');
});

it('pt-PT uses the Portuguese month', async () => {
  await setActiveLocale('pt-PT');
  expect(formatDate(d, opts, 'en-GB')).toBe('5 de março');
});

it('accepts a date string', () => {
  expect(formatDate('2026-03-05T12:00:00Z', opts, 'en-GB')).toBe('5 March');
});
