export interface GeocodedPoint {
  latitude: number;
  longitude: number;
}

/**
 * Turns a free-text address into a point. Returns `null` for "could not place
 * it" in every case — no match, a provider error, a timeout, no configuration —
 * because a failed geocode must never fail the save that asked for it.
 */
export interface Geocoder {
  /**
   * `countryCode` (ISO 3166 alpha-2, any case) narrows the search to one country.
   * Without it an address like "Rua da Alegria 12, Porto" can match another
   * continent.
   */
  geocode(address: string, countryCode?: string): Promise<GeocodedPoint | null>;
}

export const GEOCODER_TOKEN = 'GEOCODER';
