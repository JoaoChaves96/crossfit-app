export type PositionResult =
  | { ok: true; latitude: number; longitude: number }
  | { ok: false; reason: 'denied' | 'unavailable' };

const PERMISSION_DENIED = 1;

/**
 * The device position, once, from the browser. Never rejects: a refusal, a
 * missing API (native has none yet) and a timeout all come back as a reason so
 * the caller can fall back to text search. The position is not kept anywhere.
 */
export function getPosition(): Promise<PositionResult> {
  const geolocation =
    typeof navigator === 'undefined' ? undefined : navigator.geolocation;
  if (!geolocation) return Promise.resolve({ ok: false, reason: 'unavailable' });

  return new Promise((resolve) => {
    geolocation.getCurrentPosition(
      (position) =>
        resolve({
          ok: true,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      (error) =>
        resolve({
          ok: false,
          reason: error.code === PERMISSION_DENIED ? 'denied' : 'unavailable',
        }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  });
}
