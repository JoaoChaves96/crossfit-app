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
  geocode(address: string): Promise<GeocodedPoint | null>;
}

export const GEOCODER_TOKEN = 'GEOCODER';
