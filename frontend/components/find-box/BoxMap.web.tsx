import React, { useEffect, useRef } from 'react';
import { Accent, Ground, Ink, Line, Radius, Type } from '@/constants/design';
import type { BoxMapProps, NearbyGym } from './BoxMap';
import { loadMapbox } from './loadMapbox';

export type { NearbyGym, BoxMapProps } from './BoxMap';

/** The map needs the public, URL-restricted token baked in at build time. */
export const MAP_AVAILABLE = !!process.env.EXPO_PUBLIC_MAPBOX_TOKEN;

const PIN = 18;

function pinElement(selected: boolean): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = `${PIN}px`;
  el.style.height = `${PIN}px`;
  el.style.borderRadius = '50%';
  el.style.border = `2px solid ${Ground.surface}`;
  el.style.outline = `1px solid ${Line.hairline}`;
  el.style.cursor = 'pointer';
  el.style.background = selected ? Accent.base : Ink.strong;
  return el;
}

/**
 * The popup over a pin: the box's name and address. Built with textContent,
 * never HTML, because both are text an owner typed.
 */
function popupContent(box: NearbyGym): HTMLDivElement {
  const root = document.createElement('div');
  root.style.fontFamily = Type.family.regular;
  root.style.color = Ink.strong;
  const name = document.createElement('div');
  name.textContent = box.name;
  name.style.fontFamily = Type.family.semibold;
  name.style.fontSize = `${Type.size.body}px`;
  const address = document.createElement('div');
  address.textContent = box.location;
  address.style.fontSize = `${Type.size.meta}px`;
  address.style.color = Ink.muted;
  root.append(name, address);
  return root;
}

/**
 * Web map: Mapbox GL JS, loaded only on the client (the static export renders
 * this on a server with no `window`). One pin per box, the selected one in the
 * accent, tapping a pin calls `onSelect`. Mapbox's own attribution stays on.
 */
export function BoxMap({
  boxes,
  selectedId,
  onSelect,
  origin,
  accessibilityLabel,
}: BoxMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const pins = useRef<Map<string, HTMLDivElement>>(new Map());
  const select = useRef(onSelect);
  select.current = onSelect;
  const selected = useRef(selectedId);
  selected.current = selectedId;
  // Shows the popup for a box, or hides it for null; set once the map exists.
  const showPopup = useRef<((id: string | null) => void) | null>(null);

  // Rebuild the map when the set of boxes (or the origin) changes, which is
  // only when the person searches again.
  useEffect(() => {
    let disposed = false;
    let map: { remove: () => void } | null = null;
    const pinMap = pins.current;

    (async () => {
      const mapboxgl = await loadMapbox();
      if (disposed || !container.current) return;
      mapboxgl.accessToken = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';

      const created = new mapboxgl.Map({
        container: container.current,
        // Streets: the familiar coloured map. light-v11 read as a grey wash with the
        // dark pins, and the owner did not like it.
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [boxes[0]?.longitude ?? 0, boxes[0]?.latitude ?? 0],
        zoom: 11,
      });
      map = created;

      const popup = new mapboxgl.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: PIN,
        maxWidth: '240px',
      });
      showPopup.current = (id) => {
        const box = boxes.find((b) => b.id === id);
        if (!box) {
          popup.remove();
          return;
        }
        popup
          .setLngLat([box.longitude, box.latitude])
          .setDOMContent(popupContent(box))
          .addTo(created);
      };

      const bounds = new mapboxgl.LngLatBounds();
      for (const box of boxes) {
        const el = pinElement(box.id === selected.current);
        // Hover on desktop, and the tap that precedes a click on a phone. The
        // selected box keeps its popup when the pointer leaves.
        el.addEventListener('mouseenter', () => showPopup.current?.(box.id));
        el.addEventListener('mouseleave', () => showPopup.current?.(selected.current));
        // A toggle: tapping the selected pin again clears the selection (popup and card).
        el.addEventListener('click', () =>
          select.current(box.id === selected.current ? null : box.id),
        );
        pinMap.set(box.id, el);
        new mapboxgl.Marker({ element: el })
          .setLngLat([box.longitude, box.latitude])
          .addTo(created);
        bounds.extend([box.longitude, box.latitude]);
      }
      if (origin) {
        const dot = document.createElement('div');
        dot.style.cssText = `width:12px;height:12px;border-radius:50%;background:${Ink.faint};border:2px solid ${Ground.surface}`;
        new mapboxgl.Marker({ element: dot })
          .setLngLat([origin.longitude, origin.latitude])
          .addTo(created);
        bounds.extend([origin.longitude, origin.latitude]);
      }
      if (boxes.length > 1 || origin) {
        created.fitBounds(bounds, { padding: 48, maxZoom: 14, duration: 0 });
      }
      showPopup.current(selected.current);
    })();

    return () => {
      disposed = true;
      showPopup.current = null;
      pinMap.clear();
      map?.remove();
    };
  }, [boxes, origin]);

  useEffect(() => {
    pins.current.forEach((el, id) => {
      el.style.background = id === selectedId ? Accent.base : Ink.strong;
    });
    showPopup.current?.(selectedId);
  }, [selectedId]);

  return (
    <div
      ref={container}
      role="img"
      aria-label={accessibilityLabel}
      data-testid="find-box-map"
      style={{
        width: '100%',
        height: 360,
        borderRadius: Radius.card,
        overflow: 'hidden',
      }}
    />
  );
}
