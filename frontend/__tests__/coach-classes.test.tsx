/**
 * Tests for CoachClassesScreen (app/coach-classes.tsx), covering where the gym
 * menu sits in each register.
 *
 * The screen used to carry an inline segmented gym switcher below its title.
 * That control is gone; the coach now switches gyms and signs out from the same
 * GymMenu the athlete uses. On desktop the menu lives in AppSidebar's
 * top-left slot, so this screen must not draw a second one — and on mobile the
 * sidebar is behind a drawer, so this screen is the only place it can go.
 */

import React from 'react';
import { act, render, screen } from '@testing-library/react-native';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
  }),
}));

// Routed by URL: the class list and the gym menu's own list both come through
// this client, and the menu is handed a single gym — GymMenu.test.tsx owns
// switching, this suite owns placement.
const mockGet = jest.fn((url: string): Promise<unknown> => {
  if (url === '/api/me/gyms') {
    return Promise.resolve({ gyms: [{ gymId: 'gym-1', gymName: 'Box One', role: 'coach' }] });
  }
  if (url === '/api/gyms/gym-1/coach/classes') {
    return Promise.resolve({ classes: [] });
  }
  return Promise.reject(new Error(`unexpected request: ${url}`));
});
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({ get: mockGet }),
}));

jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ token: 'test-token', user: { id: 'u1', role: 'coach', gymId: 'gym-1' }, logout: jest.fn() }),
}));

jest.mock('@/hooks/useGym', () => ({
  useGym: () => ({
    currentGymId: 'gym-1',
    isLoading: false,
    setCurrentGymId: jest.fn(),
    switchGym: jest.fn(),
  }),
}));

// jsdom is 750px, which is already the mobile register — pinned anyway so the
// desktop case can opt in, and so neither case depends on the window size.
let mockIsMobile = true;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({
    isMobile: mockIsMobile,
    isDesktop: !mockIsMobile,
    width: mockIsMobile ? 390 : 1280,
  }),
}));

import CoachClassesScreen from '@/app/coach-classes';

async function renderScreen() {
  render(<CoachClassesScreen />);
  await act(async () => {});
}

describe('CoachClassesScreen — gym menu placement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile = true;
  });

  it('carries the gym menu in the header on mobile', async () => {
    await renderScreen();

    // Beside the hamburger, not inside the drawer it opens: the control that
    // names the gym and signs the coach out has to be reachable without a tap.
    expect(screen.getByTestId('nav-button-open-drawer')).toBeTruthy();
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    expect(screen.getByText('Box One')).toBeTruthy();
  });

  it('leaves the menu to the sidebar on desktop', async () => {
    mockIsMobile = false;

    await renderScreen();

    // Exactly one trigger, the sidebar's. A second in the screen header would
    // be two controls opening the same menu. The sidebar is the persistent
    // AppSidebar with My Classes active, and NavButton is mobile-only.
    expect(screen.getAllByTestId('gym-menu-trigger')).toHaveLength(1);
    expect(screen.getByTestId('nav-coach-classes')).toBeTruthy();
    expect(screen.queryByTestId('nav-button-open-drawer')).toBeNull();
  });
});

describe('CoachClassesScreen — upcoming comes from startsAt', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile = true;
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2026-08-12T12:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // Parsing scheduledDate+scheduledTime on the device reads the gym's wall clock
  // in the DEVICE's zone. The two fields here are days before "now" in any zone,
  // while startsAt (the real instant) is tomorrow: only startsAt can say upcoming.
  it('lists a class under Upcoming by its real instant, not the device-parsed wall clock', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/api/me/gyms') {
        return Promise.resolve({ gyms: [{ gymId: 'gym-1', gymName: 'Box One', role: 'coach' }] });
      }
      return Promise.resolve({
        classes: [
          {
            id: 'c1',
            scheduledDate: '2026-08-10',
            scheduledTime: '07:00',
            startsAt: '2026-08-13T07:00:00.000Z',
            spaceName: 'Main Floor',
            classTypeName: 'Zebra WOD',
            capacity: 20,
            duration: 60,
            bookedCount: 0,
            state: 'published',
          },
        ],
      });
    });

    await renderScreen();

    expect(screen.getAllByText('Zebra WOD').length).toBeGreaterThan(0);
  });
});
