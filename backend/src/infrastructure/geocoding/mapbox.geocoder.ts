import { Logger } from '@nestjs/common';
import { Geocoder, GeocodedPoint } from './geocoder.types';

const ENDPOINT = 'https://api.mapbox.com/search/geocode/v6/forward';

/**
 * Mapbox Geocoding v6, the permanent mode: it is the one whose terms allow us
 * to store the result. Billed per request with no free allowance, which is fine
 * at owner-save volume (see docs/log/plans/2026-12-07-find-a-box-slice-2.md).
 */
export class MapboxGeocoder implements Geocoder {
  private readonly logger = new Logger(MapboxGeocoder.name);

  constructor(
    private readonly accessToken: string,
    private readonly timeoutMs = 5000,
  ) {}

  async geocode(
    address: string,
    countryCode?: string,
  ): Promise<GeocodedPoint | null> {
    const url = new URL(ENDPOINT);
    url.searchParams.set('q', address);
    url.searchParams.set('permanent', 'true');
    url.searchParams.set('limit', '1');
    if (countryCode) url.searchParams.set('country', countryCode.toLowerCase());
    url.searchParams.set('access_token', this.accessToken);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(url.toString(), { signal: controller.signal });
      if (!res.ok) {
        // Status only: the URL carries the token and the body can echo the address.
        this.logger.warn(`Mapbox geocoding answered ${res.status}`);
        return null;
      }
      const body = (await res.json()) as {
        features?: { geometry?: { coordinates?: unknown } }[];
      };
      const coords = body.features?.[0]?.geometry?.coordinates;
      if (
        !Array.isArray(coords) ||
        typeof coords[0] !== 'number' ||
        typeof coords[1] !== 'number'
      ) {
        return null;
      }
      return { latitude: coords[1], longitude: coords[0] };
    } catch {
      // The error text can contain the request URL (token) and the address.
      this.logger.warn('Mapbox geocoding failed (network error or timeout)');
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
