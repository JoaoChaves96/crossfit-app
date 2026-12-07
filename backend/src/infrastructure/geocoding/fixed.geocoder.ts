import { Geocoder, GeocodedPoint } from './geocoder.types';

/**
 * For local and e2e runs, so nothing reaches Mapbox. Places every address in
 * Lisbon, except one containing "nowhere", which stands for "could not place".
 */
export class FixedGeocoder implements Geocoder {
  geocode(address: string): Promise<GeocodedPoint | null> {
    if (/nowhere/i.test(address)) return Promise.resolve(null);
    return Promise.resolve({ latitude: 38.7223, longitude: -9.1393 });
  }
}

/** The default: geocoding is not configured, so no address is ever placed. */
export class OffGeocoder implements Geocoder {
  geocode(): Promise<GeocodedPoint | null> {
    return Promise.resolve(null);
  }
}
