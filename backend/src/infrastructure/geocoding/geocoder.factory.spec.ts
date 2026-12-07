import { createGeocoder } from './geocoder.factory';
import { MapboxGeocoder } from './mapbox.geocoder';

describe('createGeocoder', () => {
  it('is off unless a driver is chosen, even when a token is present', async () => {
    // A developer's .env carries the real token; tests and the e2e backend must
    // never reach Mapbox by accident, so the token alone selects nothing.
    const geocoder = createGeocoder({ MAPBOX_ACCESS_TOKEN: 'tok' });
    expect(geocoder).not.toBeInstanceOf(MapboxGeocoder);
    await expect(geocoder.geocode('Rua A, Lisboa')).resolves.toBeNull();
  });

  it('is off for GEOCODER_DRIVER=off', async () => {
    const geocoder = createGeocoder({ GEOCODER_DRIVER: 'off' });
    await expect(geocoder.geocode('Rua A, Lisboa')).resolves.toBeNull();
  });

  it('uses Mapbox for GEOCODER_DRIVER=mapbox with a token', () => {
    expect(
      createGeocoder({ GEOCODER_DRIVER: 'mapbox', MAPBOX_ACCESS_TOKEN: 'tok' }),
    ).toBeInstanceOf(MapboxGeocoder);
  });

  it('refuses to start for mapbox without a token', () => {
    expect(() => createGeocoder({ GEOCODER_DRIVER: 'mapbox' })).toThrow(
      /MAPBOX_ACCESS_TOKEN/,
    );
  });

  it('has a fixed driver for local and e2e runs', async () => {
    const geocoder = createGeocoder({ GEOCODER_DRIVER: 'fixed' });
    await expect(geocoder.geocode('Rua A, Lisboa')).resolves.toEqual({
      latitude: 38.7223,
      longitude: -9.1393,
    });
    await expect(geocoder.geocode('Nowhere Land')).resolves.toBeNull();
  });

  it('rejects an unknown driver name', () => {
    expect(() => createGeocoder({ GEOCODER_DRIVER: 'google' })).toThrow(
      /Unknown GEOCODER_DRIVER/,
    );
  });
});
