/**
 * AppSidebar as the owner/coach desktop rail and mobile drawer content: the
 * sign-out path, self-routing, and where the identity slot lives per register.
 * (Role-based item lists and activeItem styling are in AppSidebar.test.tsx.)
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockLogout = jest.fn(() => Promise.resolve());
let mockRole: 'owner' | 'coach' | 'athlete' = 'owner';
jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    token: 'test-token',
    user: { id: 'u1', role: mockRole, email: 'u@e.com', gymId: 'gym-1' },
    logout: mockLogout,
  }),
}));

// GymMenu, in the coach's desktop identity slot, fetches the gym list. One gym:
// this suite is about placement, and GymMenu.test.tsx owns switching.
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({
    get: jest.fn().mockResolvedValue({
      gyms: [{ gymId: 'gym-1', gymName: 'Box One', role: 'coach' }],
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

jest.mock('@/hooks/useUserGyms', () => ({
  useUserGyms: () => ({
    gyms: [{ gymId: 'gym-1', gymName: 'Box One', role: 'coach' }],
    currentGymId: 'gym-1',
    currentGymName: 'Box One',
    currentGymLogoUrl: 'https://img.example.test/gym-logos/gym-1/a.jpg',
    canSwitch: false,
    error: null,
    select: jest.fn(),
  }),
}));

// jsdom is 750px, under the breakpoint, so pin the register.
let mockIsMobile = false;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({
    isMobile: mockIsMobile,
    isDesktop: !mockIsMobile,
    width: mockIsMobile ? 390 : 1280,
  }),
}));

import { AppSidebar, DesktopNav } from '@/components/AppSidebar';
import { getMockRouter } from '@/test-utils/mock-navigation';

describe('AppSidebar — owner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRole = 'owner';
    mockIsMobile = false;
  });

  it('lists Members and never an Athletes item', () => {
    render(<AppSidebar role="owner" activeItem="members" />);

    expect(screen.getByText('Members')).toBeTruthy();
    expect(screen.queryByText('Athletes')).toBeNull();
  });

  it('renders a Log Out control', () => {
    render(<AppSidebar role="owner" activeItem="members" />);

    expect(screen.getByTestId('nav-logout')).toBeTruthy();
  });

  it('logs out and redirects to /login when Log Out is pressed, without navigating', async () => {
    const onNavigate = jest.fn();
    render(<AppSidebar role="owner" activeItem="members" onNavigate={onNavigate} />);

    await act(async () => {
      fireEvent.press(screen.getByTestId('nav-logout'));
    });

    expect(mockLogout).toHaveBeenCalled();
    expect(getMockRouter().replace).toHaveBeenCalledWith('/login');
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('routes via expo-router to the item href when no onNavigate is given', () => {
    render(<AppSidebar role="owner" activeItem="members" />);

    fireEvent.press(screen.getByTestId('nav-members'));

    expect(getMockRouter().push).toHaveBeenCalledWith('/members');
  });

  it('hands the href to onNavigate instead of routing when it is given', () => {
    const onNavigate = jest.fn();
    render(<AppSidebar role="owner" activeItem="members" onNavigate={onNavigate} />);

    fireEvent.press(screen.getByTestId('nav-members'));

    expect(onNavigate).toHaveBeenCalledWith('/members');
    expect(getMockRouter().push).not.toHaveBeenCalled();
  });

  it('the mobile drawer starts with the box avatar and name, not the BoxOps logo', async () => {
    mockIsMobile = true;

    render(<AppSidebar role="owner" activeItem="members" />);
    await act(async () => {});

    expect(screen.getByText('Box One')).toBeTruthy();
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    expect(screen.getByTestId('avatar-image').props.source).toEqual({
      uri: 'https://img.example.test/gym-logos/gym-1/a.jpg',
    });
    expect(screen.queryByText('BoxOps')).toBeNull();
  });

  it('the owner desktop rail is headed by the box avatar and name, not the BoxOps logo', async () => {
    // mockIsMobile defaults to false, so this is a desktop test
    render(<AppSidebar role="owner" activeItem="members" />);

    expect(await screen.findByText('Box One')).toBeTruthy();
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    expect(screen.getByTestId('avatar-image').props.source).toEqual({
      uri: 'https://img.example.test/gym-logos/gym-1/a.jpg',
    });
    expect(screen.queryByText('BoxOps')).toBeNull();
  });
});

describe('AppSidebar — coach and athlete', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRole = 'coach';
    mockIsMobile = false;
  });

  it('heads the coach desktop sidebar with the box avatar and gym menu, not the product name', async () => {
    render(<AppSidebar role="coach" activeItem="coach-classes" />);

    expect(await screen.findByText('Box One')).toBeTruthy();
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    expect(screen.getByTestId('avatar-image')).toBeTruthy();
    expect(screen.queryByText('BoxOps')).toBeNull();
  });

  it('the mobile drawer starts with the gym name for coach', async () => {
    mockIsMobile = true;

    render(<AppSidebar role="coach" activeItem="coach-classes" />);
    await act(async () => {});

    expect(screen.getByText('Box One')).toBeTruthy();
    // The drawer's gym name is the switcher: the mobile headers show the screen title now.
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    expect(screen.queryByText('BoxOps')).toBeNull();
  });

  it('offers a coach no sign-out of its own', async () => {
    render(<AppSidebar role="coach" activeItem="coach-classes" />);
    await act(async () => {});

    expect(screen.queryByTestId('nav-logout')).toBeNull();
  });

  it('the mobile drawer starts with the gym name for athlete', async () => {
    mockRole = 'athlete';
    mockIsMobile = true;

    render(<AppSidebar role="athlete" activeItem="schedule" />);
    await act(async () => {});

    expect(screen.getByText('Box One')).toBeTruthy();
    expect(screen.queryByText('BoxOps')).toBeNull();
  });

  it('offers an athlete neither a logo nor a sign-out', () => {
    mockRole = 'athlete';
    render(<AppSidebar role="athlete" activeItem="schedule" />);

    expect(screen.queryByText('BoxOps')).toBeNull();
    expect(screen.queryByTestId('nav-logout')).toBeNull();
  });
});

describe('AppSidebar — mobile drawer sign-out', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile = true;
  });

  it.each(['athlete', 'coach', 'owner'] as const)('%s sees Log Out and it signs out', async (role) => {
    mockRole = role;

    render(<AppSidebar role={role} activeItem="schedule" />);
    await act(async () => {});
    await act(async () => {
      fireEvent.press(screen.getByTestId('nav-logout'));
    });

    expect(mockLogout).toHaveBeenCalled();
  });
});

describe('DesktopNav', () => {
  beforeEach(() => {
    mockRole = 'owner';
    mockIsMobile = false;
  });

  it('renders the sidebar on desktop', () => {
    render(<DesktopNav activeItem="members" />);

    expect(screen.getByTestId('nav-members')).toBeTruthy();
  });

  it('renders nothing on mobile, where NavButton opens the sidebar', () => {
    mockIsMobile = true;

    render(<DesktopNav activeItem="members" />);

    expect(screen.queryByTestId('nav-members')).toBeNull();
  });
});
