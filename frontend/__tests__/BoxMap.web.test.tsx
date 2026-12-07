/**
 * @jest-environment jsdom
 */
import React, { act } from 'react';

// BoxMap is a DOM component (the web build), so it is mounted with react-dom,
// not the native test renderer, which gives a host `div` no real node.
// react-dom ships no types in this project; a minimal shape is enough here.
type DomRoot = { render: (el: React.ReactElement) => void; unmount: () => void };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createRoot } = require('react-dom/client') as {
  createRoot: (el: Element) => DomRoot;
};

const mockRemove = jest.fn();
const mockFitBounds = jest.fn();
const mockMarkers: { element: HTMLElement; lngLat?: unknown }[] = [];
const mockPopups: { lngLat?: unknown; content?: HTMLElement; open: boolean }[] = [];

jest.mock('@/components/find-box/loadMapbox', () => ({
  loadMapbox: () => Promise.resolve(mockMapbox()),
}));

// The stand-in for mapboxgl: records what BoxMap asks of it.
function mockMapbox() {
  class MapStub {
    options: unknown;
    remove = mockRemove;
    fitBounds = mockFitBounds;
    constructor(options: unknown) {
      this.options = options;
    }
  }
  class MarkerStub {
    entry: { element: unknown; lngLat?: unknown };
    constructor(opts: { element: unknown }) {
      this.entry = { element: opts.element };
      mockMarkers.push(this.entry as never);
    }
    setLngLat(p: unknown) {
      this.entry.lngLat = p;
      return this;
    }
    addTo() {
      return this;
    }
  }
  class PopupStub {
    entry: { lngLat?: unknown; content?: HTMLElement; open: boolean } = { open: false };
    constructor() {
      mockPopups.push(this.entry);
    }
    setLngLat(p: unknown) {
      this.entry.lngLat = p;
      return this;
    }
    setDOMContent(el: HTMLElement) {
      this.entry.content = el;
      return this;
    }
    addTo() {
      this.entry.open = true;
      return this;
    }
    remove() {
      this.entry.open = false;
      return this;
    }
  }
  class BoundsStub {
    extend() {
      return this;
    }
  }
  return { Map: MapStub, Marker: MarkerStub, Popup: PopupStub, LngLatBounds: BoundsStub, accessToken: '' };
}

import { BoxMap } from '@/components/find-box/BoxMap.web';

const box = (id: string, longitude: number, latitude: number) =>
  ({
    id,
    name: id,
    description: null,
    location: `Rua ${id}, Lisboa`,
    logoUrl: null,
    latitude,
    longitude,
    distanceKm: 1,
  }) as never;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let current: DomRoot | null = null;

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  });
}

async function mount(element: React.ReactElement) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  current = createRoot(host);
  await act(async () => {
    current!.render(element);
  });
  await flush();
}

async function update(element: React.ReactElement) {
  await act(async () => {
    current!.render(element);
  });
}

const BOXES = [box('a', -9.1, 38.7), box('b', -8.6, 41.1)];
const props = {
  boxes: BOXES,
  selectedId: null as string | null,
  onSelect: jest.fn(),
  origin: null as { latitude: number; longitude: number } | null,
  accessibilityLabel: 'Map',
};

describe('BoxMap (web)', () => {
  beforeEach(() => {
    mockMarkers.length = 0;
    mockPopups.length = 0;
    mockRemove.mockReset();
    mockFitBounds.mockReset();
    props.onSelect.mockReset();
  });
  afterEach(async () => {
    if (current) {
      const mounted = current;
      current = null;
      await act(async () => mounted.unmount());
    }
  });

  it('draws one pin per box at [longitude, latitude] and one for the searcher, and fits them', async () => {
    await mount(<BoxMap {...props} origin={{ latitude: 38.72, longitude: -9.13 }} />);

    expect(mockMarkers.map((m) => m.lngLat)).toEqual([
      [-9.1, 38.7],
      [-8.6, 41.1],
      [-9.13, 38.72],
    ]);
    expect(mockFitBounds).toHaveBeenCalledTimes(1);
  });

  it('reports the tapped pin', async () => {
    await mount(<BoxMap {...props} />);

    await act(async () => mockMarkers[1].element.click());

    expect(props.onSelect).toHaveBeenCalledWith('b');
  });

  it('tapping the selected pin again clears the selection', async () => {
    await mount(<BoxMap {...props} selectedId="a" />);

    await act(async () => mockMarkers[0].element.click());

    expect(props.onSelect).toHaveBeenCalledWith(null);
  });

  it('tapping a different pin than the selected one selects that one', async () => {
    await mount(<BoxMap {...props} selectedId="a" />);

    await act(async () => mockMarkers[1].element.click());

    expect(props.onSelect).toHaveBeenCalledWith('b');
  });

  it('paints only the selected pin in the accent, and follows the selection', async () => {
    await mount(<BoxMap {...props} selectedId="a" />);
    const swatch = (i: number) => mockMarkers[i].element.style.background;
    const accent = swatch(0);
    expect(accent).not.toBe(swatch(1));

    await update(<BoxMap {...props} selectedId="b" />);

    expect(swatch(1)).toBe(accent);
    expect(swatch(0)).not.toBe(accent);
  });

  it('removes the map when it unmounts', async () => {
    await mount(<BoxMap {...props} />);
    const mounted = current!;
    current = null;

    await act(async () => mounted.unmount());

    expect(mockRemove).toHaveBeenCalled();
  });

  describe('popup', () => {
    const popup = () => mockPopups[0];

    it('shows the box name and address while the pointer is over its pin, and hides it after', async () => {
      await mount(<BoxMap {...props} />);
      expect(popup().open).toBe(false);

      await act(async () => {
        mockMarkers[1].element.dispatchEvent(new MouseEvent('mouseenter'));
      });
      expect(popup().open).toBe(true);
      expect(popup().lngLat).toEqual([-8.6, 41.1]);
      expect(popup().content!.textContent).toBe('bRua b, Lisboa');

      await act(async () => {
        mockMarkers[1].element.dispatchEvent(new MouseEvent('mouseleave'));
      });
      expect(popup().open).toBe(false);
    });

    it('keeps the selected box popup open when the pointer leaves', async () => {
      await mount(<BoxMap {...props} selectedId="a" />);
      expect(popup().open).toBe(true);
      expect(popup().content!.textContent).toBe('aRua a, Lisboa');

      await act(async () => {
        mockMarkers[0].element.dispatchEvent(new MouseEvent('mouseenter'));
        mockMarkers[0].element.dispatchEvent(new MouseEvent('mouseleave'));
      });

      expect(popup().open).toBe(true);
    });

    it('follows the selection, and closes when nothing is selected', async () => {
      await mount(<BoxMap {...props} selectedId="a" />);

      await update(<BoxMap {...props} selectedId="b" />);
      expect(popup().content!.textContent).toBe('bRua b, Lisboa');

      await update(<BoxMap {...props} selectedId={null} />);
      expect(popup().open).toBe(false);
    });

    it('writes a hostile name as text, never as HTML', async () => {
      const evil = { ...(BOXES[0] as object), name: '<img src=x onerror=alert(1)>' } as never;
      await mount(<BoxMap {...props} boxes={[evil]} selectedId="a" />);

      expect(popup().content!.querySelector('img')).toBeNull();
      expect(popup().content!.textContent).toContain('<img src=x onerror=alert(1)>');
    });
  });
});
