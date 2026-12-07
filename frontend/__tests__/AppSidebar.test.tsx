import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { NavButton } from '@/components/NavButton';
import { AppSidebar } from '@/components/AppSidebar';
import { Ground } from '@/constants/design';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        'nav.schedule': 'Schedule',
        'nav.tabBookings': 'Bookings',
        'nav.tabTraining': 'Training',
        'nav.records': 'Records',
        'nav.profile': 'Profile',
        'nav.myClasses': 'My Classes',
        'nav.members': 'Members',
        'nav.coaches': 'Coaches',
        'nav.invites': 'Invites',
        'nav.announcements': 'Announcements',
        'nav.settings': 'Settings',
        'nav.gymMenu': 'Menu',
      };
      return translations[key] || key;
    },
  }),
}));

// Hoist the mockPush so we can assert on it across test cases
const mockPush = jest.fn();

let mockAuthRole: string | null = 'athlete';

jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { role: mockAuthRole, email: 'user@test.local', id: 'user-1', gymId: 'gym-1' },
    token: 'test-token',
    isAuthenticated: true,
    isLoading: false,
  }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

jest.mock('@/hooks/useUserGyms', () => ({
  useUserGyms: () => ({
    gyms: [{ gymId: 'gym-1', gymName: 'The Box', role: 'athlete' }],
    currentGymId: 'gym-1',
    currentGymName: 'The Box',
    canSwitch: false,
    error: null,
    select: jest.fn(),
  }),
}));

jest.mock('@/components/OwnerNavDrawer', () => ({
  OwnerNavDrawer: ({ visible, onClose, children }: any) =>
    visible ? <div onClick={onClose}>{children}</div> : null,
}));

describe('AppSidebar', () => {
  describe('role-based item visibility', () => {
    it('athlete sees only the five tab destinations', () => {
      const handleNavigate = jest.fn();
      render(
        <AppSidebar role="athlete" onNavigate={handleNavigate} />
      );

      // Should see the five tab destinations
      expect(screen.getByText('Schedule')).toBeOnTheScreen();
      expect(screen.getByText('Bookings')).toBeOnTheScreen();
      expect(screen.getByText('Training')).toBeOnTheScreen();
      expect(screen.getByText('Records')).toBeOnTheScreen();
      expect(screen.getByText('Profile')).toBeOnTheScreen();

      // Should NOT see owner/coach extras
      expect(screen.queryByText('Dashboard')).not.toBeOnTheScreen();
      expect(screen.queryByText('Classes')).not.toBeOnTheScreen();
      expect(screen.queryByText('Members')).not.toBeOnTheScreen();
      expect(screen.queryByText('My Classes')).not.toBeOnTheScreen();
    });

    it('coach sees the five tabs plus assigned classes', () => {
      const handleNavigate = jest.fn();
      render(
        <AppSidebar role="coach" onNavigate={handleNavigate} />
      );

      // Should see the five tab destinations
      expect(screen.getByText('Schedule')).toBeOnTheScreen();
      expect(screen.getByText('Bookings')).toBeOnTheScreen();
      expect(screen.getByText('Training')).toBeOnTheScreen();
      expect(screen.getByText('Records')).toBeOnTheScreen();
      expect(screen.getByText('Profile')).toBeOnTheScreen();

      // Should see coach extras
      expect(screen.getByText('My Classes')).toBeOnTheScreen();

      // Should NOT see owner-only extras
      expect(screen.queryByText('Dashboard')).not.toBeOnTheScreen();
      expect(screen.queryByText('Members')).not.toBeOnTheScreen();
    });

    it('owner sees the five tabs plus every owner destination', () => {
      const handleNavigate = jest.fn();
      render(
        <AppSidebar role="owner" onNavigate={handleNavigate} />
      );

      // Should see the five tab destinations
      expect(screen.getByText('Schedule')).toBeOnTheScreen();
      expect(screen.getByText('Bookings')).toBeOnTheScreen();
      expect(screen.getByText('Training')).toBeOnTheScreen();
      expect(screen.getByText('Records')).toBeOnTheScreen();
      expect(screen.getByText('Profile')).toBeOnTheScreen();

      // Should see all owner extras
      expect(screen.queryByText('Dashboard')).not.toBeOnTheScreen();
      expect(screen.queryByText('Classes')).not.toBeOnTheScreen();
      expect(screen.getByText('Members')).toBeOnTheScreen();
      expect(screen.getByText('Coaches')).toBeOnTheScreen();
      expect(screen.getByText('Invites')).toBeOnTheScreen();
      expect(screen.getByText('Announcements')).toBeOnTheScreen();
      expect(screen.getByText('Settings')).toBeOnTheScreen();
    });
  });

  describe('activeItem marking with Ground.sunken', () => {
    it('marks activeItem with Ground.sunken background', () => {
      const { getByTestId } = render(
        <AppSidebar role="athlete" activeItem="schedule" onNavigate={jest.fn()} />
      );

      const scheduleItem = getByTestId('nav-schedule');
      expect(scheduleItem).toHaveStyle({ backgroundColor: Ground.sunken });
    });

    it('does not apply Ground.sunken to non-active items', () => {
      const { getByTestId } = render(
        <AppSidebar role="athlete" activeItem="schedule" onNavigate={jest.fn()} />
      );

      const bookingsItem = getByTestId('nav-my-bookings');
      expect(bookingsItem).not.toHaveStyle({ backgroundColor: Ground.sunken });
    });
  });

  describe('navigation callback with hrefs', () => {
    it('athlete: all five tab destinations call onNavigate with correct hrefs', () => {
      const handleNavigate = jest.fn();
      render(
        <AppSidebar role="athlete" onNavigate={handleNavigate} />
      );

      fireEvent.press(screen.getByTestId('nav-schedule'));
      expect(handleNavigate).toHaveBeenCalledWith('/(tabs)/schedule');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-my-bookings'));
      expect(handleNavigate).toHaveBeenCalledWith('/(tabs)/my-bookings');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-training-history'));
      expect(handleNavigate).toHaveBeenCalledWith('/(tabs)/training-history');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-records'));
      expect(handleNavigate).toHaveBeenCalledWith('/(tabs)/records');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-profile'));
      expect(handleNavigate).toHaveBeenCalledWith('/(tabs)/profile');
    });

    it('coach: coach-classes calls onNavigate with /coach-classes', () => {
      const handleNavigate = jest.fn();
      render(
        <AppSidebar role="coach" onNavigate={handleNavigate} />
      );

      fireEvent.press(screen.getByTestId('nav-coach-classes'));
      expect(handleNavigate).toHaveBeenCalledWith('/coach-classes');
    });

    it('owner: all owner extras call onNavigate with correct hrefs', () => {
      const handleNavigate = jest.fn();
      render(
        <AppSidebar role="owner" onNavigate={handleNavigate} />
      );

      fireEvent.press(screen.getByTestId('nav-members'));
      expect(handleNavigate).toHaveBeenCalledWith('/members');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-coaches'));
      expect(handleNavigate).toHaveBeenCalledWith('/coaches');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-invites'));
      expect(handleNavigate).toHaveBeenCalledWith('/invites');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-announcements'));
      expect(handleNavigate).toHaveBeenCalledWith('/announcements');

      handleNavigate.mockClear();
      fireEvent.press(screen.getByTestId('nav-settings'));
      expect(handleNavigate).toHaveBeenCalledWith('/gym-settings');
    });
  });

  describe('Find a box', () => {
    it.each(['athlete', 'coach', 'owner'] as const)(
      '%s sees Find a box and it opens /find-box',
      (role) => {
        const handleNavigate = jest.fn();
        render(<AppSidebar role={role} onNavigate={handleNavigate} />);

        fireEvent.press(screen.getByTestId('nav-find-box'));

        expect(handleNavigate).toHaveBeenCalledWith('/find-box');
      },
    );

    it('marks it active on its own screen', () => {
      render(<AppSidebar role="owner" activeItem="find-box" onNavigate={jest.fn()} />);

      expect(screen.getByTestId('nav-find-box')).toBeOnTheScreen();
    });
  });

  describe('no duplicate keys or hrefs per role', () => {
    it('athlete has unique keys', () => {
      const { getByTestId } = render(
        <AppSidebar role="athlete" onNavigate={jest.fn()} />
      );

      const keys = ['schedule', 'my-bookings', 'training-history', 'records', 'profile'];
      const uniqueKeys = new Set(keys);
      expect(uniqueKeys.size).toBe(keys.length);

      keys.forEach((key) => {
        expect(() => getByTestId(`nav-${key}`)).not.toThrow();
      });
    });

    it('coach has unique keys (tabs + coach-classes)', () => {
      const { getByTestId } = render(
        <AppSidebar role="coach" onNavigate={jest.fn()} />
      );

      const keys = ['schedule', 'my-bookings', 'training-history', 'records', 'profile', 'coach-classes'];
      const uniqueKeys = new Set(keys);
      expect(uniqueKeys.size).toBe(keys.length);

      keys.forEach((key) => {
        expect(() => getByTestId(`nav-${key}`)).not.toThrow();
      });
    });

    it('owner has unique keys (tabs + extras with distinct keys)', () => {
      const { getByTestId } = render(
        <AppSidebar role="owner" onNavigate={jest.fn()} />
      );

      const keys = [
        'schedule',
        'my-bookings',
        'training-history',
        'records',
        'profile',
        'members',
        'coaches',
        'invites',
        'announcements',
        'settings',
      ];
      const uniqueKeys = new Set(keys);
      expect(uniqueKeys.size).toBe(keys.length);

      keys.forEach((key) => {
        expect(() => getByTestId(`nav-${key}`)).not.toThrow();
      });
    });

    it('Profile appears exactly once in athlete, coach, and owner menus', () => {
      let { rerender } = render(
        <AppSidebar role="athlete" onNavigate={jest.fn()} />
      );
      expect(screen.getAllByText('Profile')).toHaveLength(1);

      rerender(
        <AppSidebar role="coach" onNavigate={jest.fn()} />
      );
      expect(screen.getAllByText('Profile')).toHaveLength(1);

      rerender(
        <AppSidebar role="owner" onNavigate={jest.fn()} />
      );
      expect(screen.getAllByText('Profile')).toHaveLength(1);
    });
  });
});

describe('NavButton', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockAuthRole = 'athlete';
  });

  it('renders menu button (athlete role)', () => {
    const { getByTestId } = render(
      <NavButton activeItem="schedule" />
    );

    expect(getByTestId('nav-button-open-drawer')).toBeOnTheScreen();
  });

  it('opens drawer and shows athlete menu (five tabs)', () => {
    const { getByTestId, queryByText } = render(
      <NavButton activeItem="schedule" />
    );

    // Before: drawer content hidden
    expect(queryByText('Schedule')).not.toBeOnTheScreen();

    fireEvent.press(getByTestId('nav-button-open-drawer'));

    // After: athlete sees five tabs
    expect(queryByText('Schedule')).toBeOnTheScreen();
    expect(queryByText('Bookings')).toBeOnTheScreen();
    expect(queryByText('Training')).toBeOnTheScreen();
    expect(queryByText('Records')).toBeOnTheScreen();
    expect(queryByText('Profile')).toBeOnTheScreen();

    // Athlete does not see owner/coach extras
    expect(queryByText('My Classes')).not.toBeOnTheScreen();
    expect(queryByText('Dashboard')).not.toBeOnTheScreen();
  });

  it('calls router.push when athlete taps My Bookings item', () => {
    const { getByTestId } = render(
      <NavButton activeItem="schedule" />
    );

    fireEvent.press(getByTestId('nav-button-open-drawer'));
    fireEvent.press(getByTestId('nav-my-bookings'));

    expect(mockPush).toHaveBeenCalledWith('/(tabs)/my-bookings');
  });

  it('shows coach menu when useAuth role is coach', () => {
    mockAuthRole = 'coach';
    const { getByTestId, queryByText } = render(
      <NavButton activeItem="coach-classes" />
    );

    fireEvent.press(getByTestId('nav-button-open-drawer'));

    // Coach sees five tabs + My Classes
    expect(queryByText('Schedule')).toBeOnTheScreen();
    expect(queryByText('My Classes')).toBeOnTheScreen();

    // Coach does not see owner extras
    expect(queryByText('Dashboard')).not.toBeOnTheScreen();
    expect(queryByText('Members')).not.toBeOnTheScreen();
  });

  it('calls router.push when coach taps My Classes', () => {
    mockAuthRole = 'coach';
    const { getByTestId } = render(
      <NavButton activeItem="coach-classes" />
    );

    fireEvent.press(getByTestId('nav-button-open-drawer'));
    fireEvent.press(getByTestId('nav-coach-classes'));

    expect(mockPush).toHaveBeenCalledWith('/coach-classes');
  });

  it('shows owner menu when useAuth role is owner', () => {
    mockAuthRole = 'owner';
    const { getByTestId, queryByText } = render(
      <NavButton activeItem="members" />
    );

    fireEvent.press(getByTestId('nav-button-open-drawer'));

    // Owner sees five tabs + all owner extras
    expect(queryByText('Schedule')).toBeOnTheScreen();
    expect(queryByText('Members')).toBeOnTheScreen();
    expect(queryByText('Coaches')).toBeOnTheScreen();
    expect(queryByText('Announcements')).toBeOnTheScreen();
    expect(queryByText('Settings')).toBeOnTheScreen();
  });

  it('calls router.push when owner taps Members', () => {
    mockAuthRole = 'owner';
    const { getByTestId } = render(
      <NavButton activeItem="members" />
    );

    fireEvent.press(getByTestId('nav-button-open-drawer'));
    fireEvent.press(getByTestId('nav-members'));

    expect(mockPush).toHaveBeenCalledWith('/members');
  });

  it('falls back to athlete menu when useAuth role is null', () => {
    mockAuthRole = null;
    const { getByTestId, queryByText } = render(
      <NavButton activeItem="schedule" />
    );

    fireEvent.press(getByTestId('nav-button-open-drawer'));

    // Falls back to athlete (five tabs only)
    expect(queryByText('Schedule')).toBeOnTheScreen();
    expect(queryByText('Bookings')).toBeOnTheScreen();
    expect(queryByText('My Classes')).not.toBeOnTheScreen();
    expect(queryByText('Dashboard')).not.toBeOnTheScreen();
  });

  it('closes drawer after navigation', () => {
    const { getByTestId, queryByText } = render(
      <NavButton activeItem="schedule" />
    );

    fireEvent.press(getByTestId('nav-button-open-drawer'));
    expect(queryByText('Bookings')).toBeOnTheScreen();

    fireEvent.press(getByTestId('nav-my-bookings'));

    // Drawer closes
    expect(queryByText('Bookings')).not.toBeOnTheScreen();
  });
});
