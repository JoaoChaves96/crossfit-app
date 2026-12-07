import { MapboxGeocoder } from './mapbox.geocoder';

const TOKEN = 'pk-secret-token';

function respond(body: unknown, ok = true, status = 200): jest.Mock {
  return jest.fn().mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('MapboxGeocoder', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
  });

  it('asks for one permanent result and maps [lng, lat] to a point', async () => {
    const fetchMock = respond({
      features: [{ geometry: { coordinates: [-9.1393, 38.7223] } }],
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const point = await new MapboxGeocoder(TOKEN).geocode('Rua A, Lisboa');

    expect(point).toEqual({ latitude: 38.7223, longitude: -9.1393 });
    const url = new URL((fetchMock.mock.calls as [string][])[0][0]);
    expect(url.origin + url.pathname).toBe(
      'https://api.mapbox.com/search/geocode/v6/forward',
    );
    expect(url.searchParams.get('q')).toBe('Rua A, Lisboa');
    expect(url.searchParams.get('permanent')).toBe('true');
    expect(url.searchParams.get('limit')).toBe('1');
  });

  it('narrows the search to the given country, lower-cased, and not at all without one', async () => {
    const fetchMock = respond({
      features: [{ geometry: { coordinates: [-8.6, 41.1] } }],
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await new MapboxGeocoder(TOKEN).geocode('Rua da Alegria 12, Porto', 'PT');
    await new MapboxGeocoder(TOKEN).geocode('Rua da Alegria 12, Porto');

    const calls = fetchMock.mock.calls as [string][];
    expect(new URL(calls[0][0]).searchParams.get('country')).toBe('pt');
    expect(new URL(calls[1][0]).searchParams.has('country')).toBe(false);
  });

  it('returns null when nothing matches', async () => {
    global.fetch = respond({ features: [] }) as unknown as typeof fetch;
    await expect(new MapboxGeocoder(TOKEN).geocode('zzzz')).resolves.toBeNull();
  });

  it('returns null on a non-2xx answer', async () => {
    global.fetch = respond({}, false, 403) as unknown as typeof fetch;
    await expect(new MapboxGeocoder(TOKEN).geocode('x')).resolves.toBeNull();
  });

  it('returns null on a network error', async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('boom')) as unknown as typeof fetch;
    await expect(new MapboxGeocoder(TOKEN).geocode('x')).resolves.toBeNull();
  });

  it('returns null when the answer is not the expected shape', async () => {
    global.fetch = respond({ features: [{}] }) as unknown as typeof fetch;
    await expect(new MapboxGeocoder(TOKEN).geocode('x')).resolves.toBeNull();
  });

  it('gives up after the timeout instead of hanging a save', async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
    ) as unknown as typeof fetch;

    const pending = new MapboxGeocoder(TOKEN, 50).geocode('x');
    await jest.advanceTimersByTimeAsync(60);
    await expect(pending).resolves.toBeNull();
    jest.useRealTimers();
  });

  it('never logs the token or the address', async () => {
    // Nest's Logger writes to the process streams, not the console.
    const out = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const err = jest
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new Error(`failed ${TOKEN} Rua Secreta 1`),
      ) as unknown as typeof fetch;

    await new MapboxGeocoder(TOKEN).geocode('Rua Secreta 1');

    const written = [out, err]
      .flatMap((spy) => spy.mock.calls)
      .flat()
      .join(' ');
    expect(written).toContain('Mapbox geocoding failed'); // it did log, and what it logged is safe
    expect(written).not.toContain(TOKEN);
    expect(written).not.toContain('Rua Secreta');
  });
});
