import { countryForTimezone } from './timezone-country';

describe('countryForTimezone', () => {
  it.each([
    ['Europe/Lisbon', 'PT'],
    ['Atlantic/Azores', 'PT'],
    ['Atlantic/Madeira', 'PT'],
    ['Europe/Madrid', 'ES'],
    ['Europe/Paris', 'FR'],
    ['Europe/Berlin', 'DE'],
    ['Europe/Rome', 'IT'],
    ['Europe/Amsterdam', 'NL'],
    ['America/Sao_Paulo', 'BR'],
    ['Europe/London', 'GB'],
  ])('%s is %s', (zone, country) => {
    expect(countryForTimezone(zone)).toBe(country);
  });

  it('gives no hint for a zone it does not know, so geocoding is not narrowed wrongly', () => {
    expect(countryForTimezone('Pacific/Chatham')).toBeUndefined();
    expect(countryForTimezone('')).toBeUndefined();
  });
});
