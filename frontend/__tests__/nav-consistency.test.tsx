import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Ground } from '@/constants/design';

// Every role-aware screen mounts the one NavButton on mobile, tagged with the
// AppSidebar key of the screen it sits on. The button is stubbed so each render
// reports the key it was given; NavButton and AppSidebar have their own specs.

let mockIsMobile = true;
let mockRole: 'owner' | 'coach' | 'athlete' = 'owner';
let mockTabScreens: string[] = [];
let mockTabOptions: Record<string, unknown> = {};
let mockPathname = '/schedule';
let mockTabBarStyle: { display?: string } | undefined;
// When true, MobileHeader and NavButton render for real (their hooks are mocked below).
let mockRealChrome = false;

jest.mock('@/components/NavButton', () => ({
  NavButton: (props: { activeItem?: string }) => {
    const React = require('react');
    if (mockRealChrome) {
      return React.createElement(jest.requireActual('@/components/NavButton').NavButton, props);
    }
    const { View } = require('react-native');
    return React.createElement(View, { testID: `nav-button-${props.activeItem}` });
  },
}));

jest.mock('@/components/MobileHeader', () => {
  return {
    MobileHeader: ({ activeItem, title, right }: { activeItem?: string; title?: string; right?: React.ReactNode }) => {
      const React = require('react');
      if (mockRealChrome) {
        try {
          const real = jest.requireActual('@/components/MobileHeader');
          return React.createElement(real.MobileHeader, { activeItem, title, right });
        } catch {
          // Fallback to stub if real module access fails
        }
      }
      const { View, Text } = require('react-native');
      const NavButtonComponent = require('@/components/NavButton').NavButton;
      return React.createElement(
        View,
        { testID: 'mobile-header' },
        React.createElement(NavButtonComponent, { activeItem }),
        title ? React.createElement(Text, null, title) : null,
        right
      );
    },
  };
});

jest.mock('@/components/MobileTabBar', () => ({
  MobileTabBar: () => {
    const { View } = require('react-native');
    return require('react').createElement(View, { testID: 'mobile-tab-bar' });
  },
}));

jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobile: mockIsMobile, isDesktop: !mockIsMobile }),
}));

jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    token: 'tok',
    user: { id: 'u1', email: 'u@e.com', role: mockRole, gymId: 'g1' },
    isAuthenticated: true,
    logout: jest.fn(),
  }),
}));

jest.mock('@/components/haptic-tab', () => ({ HapticTab: () => null }));
jest.mock('@/components/ui/icon-symbol', () => ({ IconSymbol: () => null }));

jest.mock('@/hooks/useGym', () => ({
  useGym: () => ({ currentGymId: 'g1', gymName: 'Box' }),
}));

jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({ unreadCount: 0, notifications: [], loading: false, refresh: jest.fn() }),
}));

jest.mock('@/hooks/useUserGyms', () => ({
  useUserGyms: () => ({
    gyms: [{ gymId: 'g1', gymName: 'Box', status: 'active' }],
    currentGymId: 'g1', currentGymName: 'Box', canSwitch: false, error: null, select: jest.fn(),
  }),
}));

jest.mock('@/utils/api-client', () => {
  const never = () => new Promise(() => {});
  // Loaded-but-empty payload, so tab screens leave their spinner for the real header.
  // A single class never resolves: its screens only need to reach their header.
  const empty = (url: string) =>
    url.includes('/classes/') ? never() : Promise.resolve({
      classes: [], movements: [], bookings: [], history: [], sessions: [], items: [], results: [], notifications: [],
      id: 'u1', name: 'Pat', email: 'u@e.com', avatarUrl: null, locale: 'en',
      createdAt: '2024-01-15T00:00:00.000Z',
      notificationPreferences: { booking_confirmations: true, waitlist_updates: true, class_changes: true, class_reminders: true },
    });
  return {
    createApiClient: () => ({ get: empty, post: never, patch: never, delete: never }),
    ApiError: class ApiError extends Error {},
  };
});

jest.mock('expo-router', () => {
  const R = require('react');
  const Tabs = ({ children, screenOptions }: { children: React.ReactNode; screenOptions: { tabBarStyle?: { display?: string } } }) => {
    mockTabBarStyle = screenOptions.tabBarStyle;
    return R.createElement(R.Fragment, null, children);
  };
  Tabs.Screen = ({ name, options }: { name: string; options: unknown }) => {
    mockTabScreens.push(name);
    mockTabOptions[name] = options;
    return null;
  };
  return {
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
    useLocalSearchParams: () => ({ classId: 'c1', gymId: 'g1' }),
    usePathname: () => mockPathname,
    useSegments: () => [],
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
    Redirect: () => null,
    Link: ({ children }: { children: unknown }) => children,
    Stack: { Screen: () => null },
    Tabs,
  };
});

import ClassManagement from '@/app/class-management';
import CreateClass from '@/app/create-class';
import CoachClasses from '@/app/coach-classes';
import CoachClassDetails from '@/app/coach-class-details';
import CoachMarkAttendance from '@/app/coach-mark-attendance';
import Members from '@/app/members';
import Coaches from '@/app/coaches';
import Invites from '@/app/invites';
import Announcements from '@/app/announcements';
import GymSettings from '@/app/gym-settings';
import ScheduleTab from '@/app/(tabs)/schedule';
import MyBookingsTab from '@/app/(tabs)/my-bookings';
import TrainingHistoryTab from '@/app/(tabs)/training-history';
import RecordsTab from '@/app/(tabs)/records';
import ProfileTab from '@/app/(tabs)/profile';
import TabLayout from '@/app/(tabs)/_layout';

const SCREENS: { name: string; Screen: React.ComponentType; activeItem: string; role?: 'coach' }[] = [
  { name: 'class-management', Screen: ClassManagement, activeItem: 'schedule' },
  { name: 'create-class', Screen: CreateClass, activeItem: 'schedule' },
  { name: 'coach-classes', role: 'coach', Screen: CoachClasses, activeItem: 'coach-classes' },
  { name: 'coach-class-details', role: 'coach', Screen: CoachClassDetails, activeItem: 'coach-classes' },
  { name: 'coach-mark-attendance', role: 'coach', Screen: CoachMarkAttendance, activeItem: 'coach-classes' },
  { name: 'members', Screen: Members, activeItem: 'members' },
  { name: 'coaches', Screen: Coaches, activeItem: 'coaches' },
  { name: 'invites', Screen: Invites, activeItem: 'invites' },
  { name: 'announcements', Screen: Announcements, activeItem: 'announcements' },
  { name: 'gym-settings', Screen: GymSettings, activeItem: 'settings' },
  { name: 'tab schedule', Screen: ScheduleTab, activeItem: 'schedule' },
  { name: 'tab my-bookings', Screen: MyBookingsTab, activeItem: 'my-bookings' },
  { name: 'tab training-history', Screen: TrainingHistoryTab, activeItem: 'training-history' },
  { name: 'tab records', Screen: RecordsTab, activeItem: 'records' },
  { name: 'tab profile', Screen: ProfileTab, activeItem: 'profile' },
];

const CASES = SCREENS.map((s) => [s.name, s.activeItem] as const);
// The owner/coach screens that keep a persistent left sidebar on desktop; the tabs use the top nav.
const STAFF_CASES = SCREENS.filter((s) => !s.name.startsWith('tab ')).map((s) => [s.name, s.activeItem] as const);

type Node = { props?: { testID?: string }; children?: (Node | string)[] | null };

// Depth-first render order: the index of the first node whose testID matches, or
// whose text child equals `text`.
function renderIndex(root: Node | Node[] | null, match: (n: Node) => boolean): number {
  let i = 0;
  let found = -1;
  const walk = (n: Node | string) => {
    if (found >= 0 || typeof n === 'string') return;
    if (match(n)) found = i;
    i += 1;
    (n.children ?? []).forEach(walk);
  };
  [root].flat().forEach((n) => n && walk(n));
  return found;
}

const BACK_SCREENS: [string, string, (n: Node) => boolean][] = [
  ['create-class', 'schedule', (n) => n.props?.testID === 'create-class-back-btn'],
  ['class-management', 'schedule', (n) => n.props?.testID === 'class-management-back-btn'],
  ['coach-class-details', 'coach-classes', (n) => (n.children ?? []).includes('Back')],
  ['coach-mark-attendance', 'coach-classes', (n) => (n.children ?? []).includes('Back')],
];

// Flow screens with back buttons that also render MobileTabBar on mobile
const FLOW_SCREENS_WITH_TABS: [string, string][] = [
  ['create-class', 'schedule'],
  ['coach-class-details', 'coach-classes'],
  ['coach-mark-attendance', 'coach-classes'],
];

// The eight owner screens that render MobileHeader / title / MobileTabBar on mobile. `isTitle`
// finds the title row: its text, or for class-management (title is the async class name,
// empty here) the back button that sits in the same row.
const CHROME_SCREENS: [string, (n: Node) => boolean][] = [
  ['class-management', (n) => n.props?.testID === 'class-management-back-btn'],
  ['members', (n) => (n.children ?? []).includes('Members')],
  ['coaches', (n) => (n.children ?? []).includes('Coaches')],
  ['invites', (n) => (n.children ?? []).includes('Invites')],
  ['announcements', (n) => (n.children ?? []).includes('Announcements')],
  ['gym-settings', (n) => (n.children ?? []).includes('Gym Settings')],
  ['coach-classes', (n) => (n.children ?? []).includes('My Assigned Classes')],
];

const TABS = ['schedule', 'my-bookings', 'training-history', 'records', 'profile'];

describe('nav-consistency', () => {
  // Ionicons loads its font asynchronously; let that settle inside act before the
  // environment is torn down.
  afterEach(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  });

  beforeEach(() => {
    mockIsMobile = true;
    mockRealChrome = false;
    mockRole = 'owner';
    mockTabScreens = [];
    mockTabOptions = {};
    mockPathname = '/schedule';
  });

  describe('mobile', () => {
    it.each(CASES)('%s renders the NavButton keyed %s', async (name, activeItem) => {
      const Screen = SCREENS.find((s) => s.name === name)!.Screen;
      render(<Screen />);

      expect(await screen.findByTestId(`nav-button-${activeItem}`)).toBeTruthy();
    });

    it.each(['class-management', 'members', 'coaches', 'invites', 'announcements', 'gym-settings', 'coach-classes'] as const)('%s renders MobileHeader above its title', async (name) => {
      const { Screen, activeItem } = SCREENS.find((s) => s.name === name)!;
      const { toJSON } = render(<Screen />);

      const header = await screen.findByTestId('mobile-header');
      expect(header).toBeTruthy();

      const tree = toJSON() as Node | Node[] | null;
      const headerIndex = renderIndex(tree, (n) => n.props?.testID === 'mobile-header');
      expect(headerIndex).toBeGreaterThan(-1);

      const titleIndex = renderIndex(tree, CHROME_SCREENS.find(([n]) => n === name)![1]);
      expect(titleIndex).toBeGreaterThan(-1);
      expect(headerIndex).toBeLessThan(titleIndex);
    });

    it.each(CHROME_SCREENS.map(([name]) => name))('%s renders one real hamburger, one bell, and the tab bar last', async (name) => {
      mockRealChrome = true;
      const { Screen } = SCREENS.find((s) => s.name === name)!;
      const { toJSON } = render(<Screen />);

      await screen.findByTestId('mobile-header');
      expect(screen.getAllByTestId('nav-button-open-drawer')).toHaveLength(1);
      expect(screen.getAllByTestId('notification-bell')).toHaveLength(1);
      expect(screen.getAllByTestId('mobile-tab-bar')).toHaveLength(1);

      const tree = toJSON() as Node | Node[] | null;
      const titleAt = renderIndex(tree, CHROME_SCREENS.find(([n]) => n === name)![1]);
      const tabBarAt = renderIndex(tree, (n) => n.props?.testID === 'mobile-tab-bar');
      expect(titleAt).toBeGreaterThan(-1);
      expect(tabBarAt).toBeGreaterThan(titleAt);
    });

    it.each(['class-management', 'members', 'coaches', 'invites', 'announcements', 'gym-settings', 'coach-classes'] as const)('%s renders MobileTabBar', async (name) => {
      const { Screen } = SCREENS.find((s) => s.name === name)!;
      render(<Screen />);

      expect(await screen.findByTestId('mobile-tab-bar')).toBeTruthy();
    });

    it.each(['class-management', 'members', 'coaches', 'invites', 'announcements', 'gym-settings', 'coach-classes'] as const)('%s renders exactly one NavButton on mobile', async (name) => {
      const { Screen, activeItem } = SCREENS.find((s) => s.name === name)!;
      render(<Screen />);

      const navButton = await screen.findByTestId(`nav-button-${activeItem}`);
      expect(navButton).toBeTruthy();
    });

    it.each(['class-management', 'members', 'coaches', 'invites', 'announcements', 'gym-settings', 'coach-classes'] as const)('%s root has flexDirection column on mobile', async (name) => {
      const { Screen } = SCREENS.find((s) => s.name === name)!;
      const { toJSON } = render(<Screen />);

      const tree = toJSON() as Node | null;
      expect(tree).toBeTruthy();
      if (tree && typeof tree !== 'string') {
        const flatStyle = StyleSheet.flatten((tree.props as any)?.style ?? {});
        expect(flatStyle.flexDirection).toBe('column');
      }
    });

    it.each(FLOW_SCREENS_WITH_TABS.map(([name]) => name))('%s renders MobileTabBar on mobile', async (name) => {
      const { Screen } = SCREENS.find((s) => s.name === name)!;
      render(<Screen />);

      expect(await screen.findByTestId('mobile-tab-bar')).toBeTruthy();
    });

    it.each(BACK_SCREENS.map(([name]) => name))('%s puts the NavButton before the back button', async (name) => {
      const [, activeItem, isBack] = BACK_SCREENS.find(([n]) => n === name)!;
      const Screen = SCREENS.find((s) => s.name === name)!.Screen;

      const { toJSON } = render(<Screen />);
      await screen.findByTestId(`nav-button-${activeItem}`);

      const tree = toJSON() as Node | Node[] | null;
      const navAt = renderIndex(tree, (n) => n.props?.testID === `nav-button-${activeItem}`);
      const backAt = renderIndex(tree, isBack);
      expect(backAt).toBeGreaterThan(-1);
      expect(navAt).toBeGreaterThan(-1);
      expect(navAt).toBeLessThan(backAt);
    });

    it('leaves the mobile tab layout unwrapped by the rail', async () => {
      render(<TabLayout />);
      await act(async () => {});

      expect(screen.queryByTestId('nav-schedule')).toBeNull();
    });

    it.each(['owner', 'coach', 'athlete'] as const)('%s gets the same five bottom tabs', (role) => {
      mockRole = role;

      render(<TabLayout />);

      expect(mockTabScreens).toEqual(TABS);
      expect(mockTabBarStyle?.display).not.toBe('none');
      expect(
        (mockTabOptions.schedule as { tabBarButtonTestID: string }).tabBarButtonTestID,
      ).toBe('tab-schedule');
    });
  });

  describe('desktop', () => {
    beforeEach(() => {
      mockIsMobile = false;
    });

    it.each(CASES)('%s has no NavButton on desktop (the top nav is the desktop nav)', async (name, activeItem) => {
      const Screen = SCREENS.find((s) => s.name === name)!.Screen;
      render(<Screen />);

      await screen.findByTestId('notification-bell').catch(() => undefined);
      expect(screen.queryByTestId(`nav-button-${activeItem}`)).toBeNull();
    });

    it.each(STAFF_CASES)('%s keeps the persistent AppSidebar with %s active', async (name, activeItem) => {
      const { Screen, role } = SCREENS.find((s) => s.name === name)!;
      mockRole = role ?? 'owner';

      render(<Screen />);

      const item = await screen.findByTestId(`nav-${activeItem}`);
      expect(item).toHaveStyle({ backgroundColor: Ground.sunken });
      expect(screen.getByTestId('nav-profile')).not.toHaveStyle({ backgroundColor: Ground.sunken });
      expect(screen.queryByTestId(`nav-button-${activeItem}`)).toBeNull();
    });

    it.each(['owner', 'coach'] as const)('%s keeps the rail beside every tab route', async (role) => {
      mockRole = role;
      for (const tab of TABS) {
        mockPathname = `/${tab}`;
        const { unmount } = render(<TabLayout />);

        const item = await screen.findByTestId(`nav-${tab}`);
        expect(item).toHaveStyle({ backgroundColor: Ground.sunken });
        const other = tab === 'profile' ? 'nav-schedule' : 'nav-profile';
        expect(screen.getByTestId(other)).not.toHaveStyle({ backgroundColor: Ground.sunken });
        unmount();
      }
    });

    it('gives an athlete no rail beside the tabs', async () => {
      mockRole = 'athlete';

      render(<TabLayout />);
      await act(async () => {});

      expect(screen.queryByTestId('nav-schedule')).toBeNull();
    });

    it('renders no bottom tab bar', () => {
      render(<TabLayout />);

      expect(mockTabBarStyle).toEqual({ display: 'none' });
      expect(mockTabScreens).toEqual(TABS);
    });

    it.each(['class-management', 'members', 'coaches', 'invites', 'announcements', 'gym-settings', 'coach-classes'] as const)('%s renders neither MobileHeader nor MobileTabBar on desktop', async (name) => {
      const { Screen } = SCREENS.find((s) => s.name === name)!;
      render(<Screen />);

      await act(async () => {});

      expect(screen.queryByTestId('mobile-header')).toBeNull();
      expect(screen.queryByTestId('mobile-tab-bar')).toBeNull();
    });

    it.each(FLOW_SCREENS_WITH_TABS.map(([name]) => name))('%s renders no MobileTabBar on desktop', async (name) => {
      const { Screen } = SCREENS.find((s) => s.name === name)!;
      render(<Screen />);

      await act(async () => {});

      expect(screen.queryByTestId('mobile-tab-bar')).toBeNull();
    });

    it.each(['class-management', 'members', 'coaches', 'invites', 'announcements', 'gym-settings', 'coach-classes'] as const)('%s shows the desktop nav instead of the mobile chrome', async (name) => {
      const { Screen, activeItem, role } = SCREENS.find((s) => s.name === name)!;
      mockRole = role ?? 'owner';
      render(<Screen />);

      const item = await screen.findByTestId(`nav-${activeItem}`);
      expect(item).toHaveStyle({ backgroundColor: Ground.sunken });
      expect(screen.queryByTestId('mobile-header')).toBeNull();
      expect(screen.queryByTestId('mobile-tab-bar')).toBeNull();
    });

    it.each(['class-management', 'members', 'coaches', 'invites', 'announcements', 'gym-settings', 'coach-classes'] as const)('%s root has flexDirection row on desktop', async (name) => {
      const { Screen, role } = SCREENS.find((s) => s.name === name)!;
      mockRole = role ?? 'owner';
      const { toJSON } = render(<Screen />);

      const tree = toJSON() as Node | null;
      expect(tree).toBeTruthy();
      if (tree && typeof tree !== 'string') {
        const flatStyle = StyleSheet.flatten((tree.props as any)?.style ?? {});
        expect(flatStyle.flexDirection).toBe('row');
      }
    });
  });
});
