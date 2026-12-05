import { useEffect, useRef } from 'react';

/**
 * Runs `refresh` every `ms` while the screen is mounted. The server moves a
 * class to Booking Closed on a one-minute tick, so a screen left open would keep
 * offering "Cancel" for a class that no longer allows it. `refresh` is read
 * through a ref so the timer is set up once.
 */
export function useRefreshEvery(refresh: () => void, ms = 60_000): void {
  const ref = useRef(refresh);
  ref.current = refresh;
  useEffect(() => {
    const id = setInterval(() => ref.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}
