/**
 * The country a gym is in, taken from its IANA time zone, so address geocoding
 * can be narrowed to it: "Rua da Alegria 12, Porto" is a different place with
 * and without Portugal, and a wrong country is a pin on the wrong continent.
 *
 * shortcut: only the zones of the countries the app is localised for, plus its
 * close neighbours; any other zone gives no hint and geocodes unnarrowed.
 * Upgrade with a full IANA zone-to-country table (zone1970.tab) when boxes
 * outside these countries appear.
 */
const COUNTRY_BY_ZONE: Record<string, string> = {
  'Europe/Lisbon': 'PT',
  'Atlantic/Azores': 'PT',
  'Atlantic/Madeira': 'PT',
  'Europe/Madrid': 'ES',
  'Africa/Ceuta': 'ES',
  'Atlantic/Canary': 'ES',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Busingen': 'DE',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Luxembourg': 'LU',
  'Europe/Zurich': 'CH',
  'Europe/Vienna': 'AT',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'America/Sao_Paulo': 'BR',
  'America/Bahia': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'America/Belem': 'BR',
  'America/Manaus': 'BR',
  'America/Cuiaba': 'BR',
  'America/Campo_Grande': 'BR',
  'America/Maceio': 'BR',
  'America/Araguaina': 'BR',
  'America/Noronha': 'BR',
  'America/Porto_Velho': 'BR',
  'America/Boa_Vista': 'BR',
  'America/Rio_Branco': 'BR',
};

export function countryForTimezone(timezone: string): string | undefined {
  return COUNTRY_BY_ZONE[timezone];
}
