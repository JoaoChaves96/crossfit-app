import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// jsdom is 750px wide; pin the register and run both.
let mockIsMobile = false;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({
    isMobile: mockIsMobile,
    isDesktop: !mockIsMobile,
    width: mockIsMobile ? 390 : 1280,
  }),
}));

const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({ get: mockGet, post: mockPost }),
}));
jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ token: 'test-token', user: { id: 'u1', role: 'athlete' } }),
}));
jest.mock('@/hooks/useGym', () => ({ useGym: () => ({ currentGymId: 'gym-1' }) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const mockGetPosition = jest.fn();
jest.mock('@/utils/geolocation', () => ({
  getPosition: () => mockGetPosition(),
}));

let mockMapAvailable = false;
jest.mock('@/components/find-box/BoxMap', () => {
  const { Pressable, View, Text } = jest.requireActual('react-native');
  return {
    get MAP_AVAILABLE() {
      return mockMapAvailable;
    },
    BoxMap: ({
      boxes,
      selectedId,
      onSelect,
    }: {
      boxes: { id: string; name: string }[];
      selectedId: string | null;
      onSelect: (id: string | null) => void;
    }) => (
      <View testID="find-box-map">
        <Text testID="map-selected">{selectedId ?? 'none'}</Text>
        <Pressable testID="pin-clear" onPress={() => onSelect(null)} />
        {boxes.map((b) => (
          <Pressable key={b.id} testID={`pin-${b.id}`} onPress={() => onSelect(b.id)} />
        ))}
      </View>
    ),
  };
});

jest.mock('@/components/AppSidebar', () => ({ DesktopNav: () => null }));
jest.mock('@/components/DesktopTopNav', () => ({ DesktopTopNav: () => null }));
jest.mock('@/components/MobileHeader', () => ({ MobileHeader: () => null }));
jest.mock('@/components/MobileTabBar', () => ({ MobileTabBar: () => null }));

import FindBoxScreen from '@/app/find-box';

const NEAR = {
  id: 'near',
  name: 'Near Box',
  description: null,
  location: 'Lisboa',
  logoUrl: null,
  latitude: 38.7,
  longitude: -9.1,
  distanceKm: 1.2,
};
const FAR = { ...NEAR, id: 'far', name: 'Far Box', location: 'Setubal', distanceKm: 37.9 };
const POSITION = { ok: true, latitude: 38.7223, longitude: -9.1393 };

async function tapLocate() {
  fireEvent.press(screen.getByTestId('find-box-locate-btn'));
  await act(async () => {});
}

describe.each([
  ['desktop', false],
  ['mobile', true],
])('FindBoxScreen nearby (%s)', (_register, isMobile) => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockIsMobile = isMobile;
    mockMapAvailable = false;
    mockGet.mockReset();
    mockPost.mockReset();
    mockGetPosition.mockReset();
  });
  afterEach(() => jest.useRealTimers());

  it('offers "Use my location"', () => {
    render(<FindBoxScreen />);
    expect(screen.getByText('Use my location')).toBeTruthy();
  });

  it('posts the position in a body and lists boxes nearest first with distances', async () => {
    mockGetPosition.mockResolvedValue(POSITION);
    mockPost.mockResolvedValue([NEAR, FAR]);
    render(<FindBoxScreen />);

    await tapLocate();

    expect(mockPost).toHaveBeenCalledWith('/api/gyms/nearby', {
      latitude: 38.7223,
      longitude: -9.1393,
      radiusKm: 50,
    });
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.getAllByTestId('find-box-result')).toHaveLength(2);
    expect(screen.getByText('Near Box')).toBeTruthy();
    expect(screen.getByText('1.2 km')).toBeTruthy();
    expect(screen.getByText('37.9 km')).toBeTruthy();
    const order = screen.getAllByTestId('find-box-distance').map((d) => String(d.props.children));
    expect(order).toEqual(['1.2 km', '37.9 km']);
  });

  it('says so when no box is near', async () => {
    mockGetPosition.mockResolvedValue(POSITION);
    mockPost.mockResolvedValue([]);
    render(<FindBoxScreen />);

    await tapLocate();

    expect(screen.getByText(/No listed boxes within 50 km/)).toBeTruthy();
  });

  it.each([
    ['denied', /turned off for this site/],
    ['unavailable', /couldn't find your location/],
  ])('falls back to text search when the position is %s', async (reason, message) => {
    mockGetPosition.mockResolvedValue({ ok: false, reason });
    render(<FindBoxScreen />);

    await tapLocate();

    expect(screen.getByText(message)).toBeTruthy();
    expect(mockPost).not.toHaveBeenCalled();
    // Text search still works.
    mockGet.mockResolvedValue([{ ...NEAR, id: 't1', name: 'Typed Box' }]);
    fireEvent.changeText(screen.getByTestId('find-box-input'), 'typed');
    await act(async () => {
      jest.advanceTimersByTime(350);
    });
    expect(screen.getByText('Typed Box')).toBeTruthy();
    expect(screen.queryByText(message)).toBeNull();
  });

  it('shows the generic failure when the nearby request fails', async () => {
    mockGetPosition.mockResolvedValue(POSITION);
    mockPost.mockRejectedValue(new Error('500'));
    render(<FindBoxScreen />);

    await tapLocate();

    expect(screen.getByText(/couldn't search right now/)).toBeTruthy();
  });

  it('typing leaves nearby mode', async () => {
    mockGetPosition.mockResolvedValue(POSITION);
    mockPost.mockResolvedValue([NEAR]);
    mockGet.mockResolvedValue([{ ...NEAR, id: 't1', name: 'Typed Box' }]);
    render(<FindBoxScreen />);
    await tapLocate();
    expect(screen.getByText('Near Box')).toBeTruthy();

    fireEvent.changeText(screen.getByTestId('find-box-input'), 'typed');
    await act(async () => {
      jest.advanceTimersByTime(350);
    });

    expect(screen.queryByText('Near Box')).toBeNull();
    expect(screen.getByText('Typed Box')).toBeTruthy();
    expect(screen.queryByText('1.2 km')).toBeNull();
  });

  it('ignores a position reply that arrives after the person typed instead', async () => {
    let resolvePosition: (p: unknown) => void = () => {};
    mockGetPosition.mockReturnValue(new Promise((r) => (resolvePosition = r)));
    mockPost.mockResolvedValue([NEAR]);
    mockGet.mockResolvedValue([{ ...NEAR, id: 't1', name: 'Typed Box' }]);
    render(<FindBoxScreen />);

    fireEvent.press(screen.getByTestId('find-box-locate-btn'));
    fireEvent.changeText(screen.getByTestId('find-box-input'), 'typed');
    await act(async () => {
      jest.advanceTimersByTime(350);
    });
    await act(async () => {
      resolvePosition(POSITION);
    });

    expect(screen.getByText('Typed Box')).toBeTruthy();
    expect(screen.queryByText('Near Box')).toBeNull();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('tapping the button clears the typed text and does not retire its own reply', async () => {
    mockGetPosition.mockResolvedValue(POSITION);
    mockPost.mockResolvedValue([NEAR]);
    render(<FindBoxScreen />);
    fireEvent.changeText(screen.getByTestId('find-box-input'), 'ab');

    await tapLocate();

    expect(screen.getByTestId('find-box-input').props.value).toBe('');
    expect(screen.getByText('Near Box')).toBeTruthy();
  });

  describe('list / map toggle', () => {
    it('is hidden without a map token', async () => {
      mockGetPosition.mockResolvedValue(POSITION);
      mockPost.mockResolvedValue([NEAR]);
      render(<FindBoxScreen />);
      await tapLocate();

      expect(screen.queryByTestId('find-box-view-map')).toBeNull();
    });

    it('is hidden when nothing is near, even with a token', async () => {
      mockMapAvailable = true;
      mockGetPosition.mockResolvedValue(POSITION);
      mockPost.mockResolvedValue([]);
      render(<FindBoxScreen />);
      await tapLocate();

      expect(screen.queryByTestId('find-box-view-map')).toBeNull();
    });

    it('shows pins, and tapping one shows that box', async () => {
      mockMapAvailable = true;
      mockGetPosition.mockResolvedValue(POSITION);
      mockPost.mockResolvedValue([NEAR, FAR]);
      render(<FindBoxScreen />);
      await tapLocate();

      fireEvent.press(screen.getByTestId('find-box-view-map'));
      expect(screen.getByTestId('find-box-map')).toBeTruthy();
      expect(screen.queryAllByTestId('find-box-result')).toHaveLength(0);

      fireEvent.press(screen.getByTestId('pin-far'));
      expect(screen.getByTestId('map-selected').props.children).toBe('far');
      expect(screen.getAllByTestId('find-box-result')).toHaveLength(1);
      expect(screen.getByText('Far Box')).toBeTruthy();

      fireEvent.press(screen.getByTestId('pin-clear'));
      expect(screen.getByTestId('map-selected').props.children).toBe('none');
      expect(screen.queryAllByTestId('find-box-result')).toHaveLength(0);

      fireEvent.press(screen.getByTestId('find-box-view-list'));
      expect(screen.queryByTestId('find-box-map')).toBeNull();
      expect(screen.getAllByTestId('find-box-result')).toHaveLength(2);
    });
  });
});
