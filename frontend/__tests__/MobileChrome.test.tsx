/**
 * MobileHeader and MobileTabBar: shared mobile navigation pieces for owner/coach/athlete screens.
 * jsdom is 750px wide, under the breakpoint, so this suite pins the mobile register.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';

// jsdom is 750px, under the breakpoint — pin the mobile register.
let mockIsDesktop = false;
let mockGymName = 'The Box';
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({
    isMobile: !mockIsDesktop,
    isDesktop: mockIsDesktop,
    width: mockIsDesktop ? 1280 : 390,
  }),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        'nav.schedule': 'Schedule',
        'nav.tabBookings': 'Bookings',
        'nav.tabTraining': 'Training',
        'nav.records': 'Records',
        'nav.profile': 'Profile',
      };
      return translations[key] || key;
    },
  }),
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { role: 'owner', email: 'user@test.local', id: 'user-1', gymId: 'gym-1' },
    token: 'test-token',
    isAuthenticated: true,
    isLoading: false,
  }),
}));

jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({
    get: jest.fn().mockResolvedValue({
      gyms: [{ gymId: 'gym-1', gymName: 'The Box', role: 'owner' }],
    }),
  }),
}));

jest.mock('@/hooks/useGym', () => ({
  useGym: () => ({
    currentGymId: 'gym-1',
    isLoading: false,
    setCurrentGymId: jest.fn(),
    switchGym: jest.fn(),
  }),
}));

jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    unreadCount: 0,
  }),
}));

jest.mock('@/hooks/useUserGyms', () => ({
  useUserGyms: () => ({
    gyms: [{ gymId: 'gym-1', gymName: mockGymName, role: 'owner' }],
    currentGymId: 'gym-1',
    currentGymName: mockGymName,
    canSwitch: false,
    error: null,
    select: jest.fn(),
  }),
}));

import { MobileHeader } from '@/components/MobileHeader';
import { MobileTabBar } from '@/components/MobileTabBar';

describe('MobileHeader', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockIsDesktop = false;
    mockGymName = 'The Box';
  });

  it('orders NavButton, gym menu, bell, then the right slot', () => {
    const { toJSON } = render(
      <MobileHeader activeItem="schedule" right={<View testID="right-slot" />} />
    );

    // testIDs in document (render) order
    const ids: string[] = [];
    const walk = (n: any) => {
      if (!n || typeof n === 'string') return;
      if (Array.isArray(n)) return n.forEach(walk);
      if (n.props?.testID) ids.push(n.props.testID);
      walk(n.children);
    };
    walk(toJSON());

    const order = ['nav-button-open-drawer', 'gym-menu-trigger', 'notification-bell', 'right-slot'];
    expect(ids.filter((id) => order.includes(id))).toEqual(order);
  });

  it('shows the current gym name', () => {
    const { getByTestId, getByText } = render(
      <MobileHeader activeItem="schedule" />
    );

    expect(getByTestId('gym-menu-trigger')).toBeOnTheScreen();
    expect(getByText('The Box')).toBeOnTheScreen();
  });

  it('truncates a long gym name instead of pushing the bell', () => {
    mockGymName = 'A'.repeat(60);

    const { getByText, getByTestId } = render(<MobileHeader activeItem="schedule" />);

    expect(getByText(mockGymName).props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(getByTestId('gym-menu').props.style).flexShrink).toBe(1);
  });

  it('renders nothing on desktop', () => {
    mockIsDesktop = true;

    const { queryByTestId } = render(<MobileHeader activeItem="schedule" />);
    expect(queryByTestId('mobile-header')).toBeNull();
  });
});

describe('MobileTabBar', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockIsDesktop = false;
  });

  it('renders the five tabs with the layout testIDs and labels', () => {
    const { getByTestId, getByText } = render(<MobileTabBar />);

    expect(getByTestId('tab-schedule')).toBeOnTheScreen();
    expect(getByTestId('tab-my-bookings')).toBeOnTheScreen();
    expect(getByTestId('tab-training-history')).toBeOnTheScreen();
    expect(getByTestId('tab-records')).toBeOnTheScreen();
    expect(getByTestId('tab-profile')).toBeOnTheScreen();

    expect(getByText('Schedule')).toBeOnTheScreen();
    expect(getByText('Bookings')).toBeOnTheScreen();
    expect(getByText('Training')).toBeOnTheScreen();
    expect(getByText('Records')).toBeOnTheScreen();
    expect(getByText('Profile')).toBeOnTheScreen();
  });

  it('renders with mobile-tab-bar testID', () => {
    const { getByTestId } = render(<MobileTabBar />);

    expect(getByTestId('mobile-tab-bar')).toBeOnTheScreen();
  });

  it('pressing a tab pushes /(tabs)/<key>', () => {
    const { getByTestId } = render(<MobileTabBar />);

    fireEvent.press(getByTestId('tab-schedule'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/schedule');

    mockPush.mockClear();
    fireEvent.press(getByTestId('tab-my-bookings'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/my-bookings');

    mockPush.mockClear();
    fireEvent.press(getByTestId('tab-training-history'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/training-history');

    mockPush.mockClear();
    fireEvent.press(getByTestId('tab-records'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/records');

    mockPush.mockClear();
    fireEvent.press(getByTestId('tab-profile'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/profile');
  });

  it('renders nothing on desktop', () => {
    mockIsDesktop = true;

    const { queryByTestId } = render(<MobileTabBar />);
    expect(queryByTestId('mobile-tab-bar')).toBeNull();
  });
});
