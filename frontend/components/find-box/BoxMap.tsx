import type { components } from '@/types/api.gen';

export type NearbyGym = components['schemas']['GymNearbyResultDto'];

export interface BoxMapProps {
  boxes: NearbyGym[];
  selectedId: string | null;
  /** Called with the tapped box's id, or null when the selected pin is tapped again. */
  onSelect: (id: string | null) => void;
  /** Where the searcher is, drawn as a quiet dot. */
  origin: { latitude: number; longitude: number } | null;
  accessibilityLabel: string;
}

/**
 * Native has no map yet (the app ships on web; native comes later), so there is
 * nothing to draw. The screen never offers the map toggle without a token and a
 * web build; BoxMap.web.tsx is the real one.
 */
export function BoxMap(_props: BoxMapProps) {
  return null;
}

/** Whether this build can show a map at all. */
export const MAP_AVAILABLE = false;
