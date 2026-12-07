// Mapbox's stylesheet is part of the page's CSS (a static import: Metro cannot
// resolve a stylesheet through a dynamic import). It is small and inert until a
// map exists; the heavy part, the library, stays a lazy chunk below.
import 'mapbox-gl/dist/mapbox-gl.css';

/**
 * The one place Mapbox GL JS is imported. Dynamic, so it is a separate chunk
 * fetched only when someone opens the map, and so the static export never
 * evaluates it (it touches `window`). Tests replace this module.
 */
export async function loadMapbox() {
  const { default: mapboxgl } = await import('mapbox-gl');
  return mapboxgl;
}
