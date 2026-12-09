import i18n from '@/i18n';

/** Integer euro cents → a locale-formatted euro amount (the app's first currency formatting). */
export function formatMoney(cents: number): string {
  return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' }).format(cents / 100);
}
