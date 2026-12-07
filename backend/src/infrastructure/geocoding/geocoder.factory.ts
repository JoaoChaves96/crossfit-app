import { Geocoder } from './geocoder.types';
import { MapboxGeocoder } from './mapbox.geocoder';
import { FixedGeocoder, OffGeocoder } from './fixed.geocoder';

/**
 * Boot-time selection, like the mail driver. The driver must be chosen
 * explicitly: a developer's .env holds the real Mapbox token, and a token alone
 * must never make a test run or the e2e backend call (and pay) Mapbox.
 */
export function createGeocoder(env: NodeJS.ProcessEnv): Geocoder {
  const name = env.GEOCODER_DRIVER || 'off';

  switch (name) {
    case 'off':
      return new OffGeocoder();
    case 'fixed':
      return new FixedGeocoder();
    case 'mapbox': {
      if (!env.MAPBOX_ACCESS_TOKEN) {
        throw new Error(
          'GEOCODER_DRIVER=mapbox requires MAPBOX_ACCESS_TOKEN. Refusing to start: ' +
            'a missing token would mean every address silently went unplaced.',
        );
      }
      return new MapboxGeocoder(env.MAPBOX_ACCESS_TOKEN);
    }
    default:
      throw new Error(
        `Unknown GEOCODER_DRIVER "${name}". Valid values are "off", "fixed" and "mapbox".`,
      );
  }
}
