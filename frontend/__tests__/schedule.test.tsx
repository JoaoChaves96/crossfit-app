/**
 * Tests for the athlete-facing Schedule screen ((tabs)/schedule.tsx).
 *
 * This screen fetches the gym class schedule and the user's bookings, then
 * derives a per-card booking status (open / booked / waitlisted / full) and
 * renders the appropriate badge and action button on each ClassCard.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, waitFor, fireEvent } from '@testing-library/react-native';
import ScheduleScreen from '@/app/(tabs)/schedule';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { GymContext } from '@/context/GymContext';
import { createMockApiClient } from '@/test-utils/mock-api-client';
import { components } from '@/types/api.gen';

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock('@/utils/api-client', () => ({
  createApiClient: jest.fn(),
}));

// Notification state lives in an app-wide provider not mounted in these tests;
// stub it so NotificationBell renders without a NotificationsProvider.
jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    loading: false,
    refresh: jest.fn(() => Promise.resolve()),
    markAsRead: jest.fn(() => Promise.resolve()),
    markAllAsRead: jest.fn(() => Promise.resolve()),
  }),
}));

jest.mock('@/utils/alert', () => ({
  showConfirm: jest.fn(),
  showError: jest.fn(),
  showAlert: jest.fn(),
}));

// The header's GymMenu fetches `/api/me/gyms` through this same mocked client.
// Every mock below routes by URL and rejects anything it doesn't recognise, so
// that request resolves to "no other gyms" — which is what this suite wants:
// GymMenu.test.tsx owns the switching behaviour.

// expo-router global mock (jest-setup.ts) omits useFocusEffect which is
// imported by schedule.tsx. Override here to include it.
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: jest.fn(() => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
  })),
  useLocalSearchParams: jest.fn(() => ({})),
  useSegments: jest.fn(() => []),
  // DesktopTopNav (desktop register only) marks its active item via usePathname.
  usePathname: jest.fn(() => '/(tabs)/schedule'),
  // Invoke the callback via React.useEffect so async state updates happen
  // after the component mounts, matching the real useFocusEffect timing.
  useFocusEffect: jest.fn((cb: () => void) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    require('react').useEffect(cb, []);
  }),
  Link: jest.fn(({ children }: { children: unknown }) => children),
  Redirect: jest.fn(() => null),
  Stack: { Screen: jest.fn(() => null) },
  Tabs: { Screen: jest.fn(() => null) },
}));

import { createApiClient } from '@/utils/api-client';

// jsdom's window is 750px wide, which is under the 768px mobile breakpoint, so
// an unpinned suite silently tests the mobile register only. Pin it, and let
// the desktop describe block opt in — the desktop register is a separate return
// with its own top nav and a 3-column grid that mobile has no equivalent for.
let mockIsDesktop = false;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobile: !mockIsDesktop, isDesktop: mockIsDesktop, width: mockIsDesktop ? 1280 : 390 }),
}));

// ─── Types ────────────────────────────────────────────────────────────────────

type GymClass = components['schemas']['ClassScheduleItemDto'];
type UserBookingItem = components['schemas']['UserBookingItemDto'];

// ─── Data factories ───────────────────────────────────────────────────────────

function buildGymClass(overrides?: Partial<GymClass>): GymClass {
  return {
    id: 'class-1',
    classTypeId: 'ct-1',
    classTypeName: 'CrossFit',
    scheduledDate: todayIso(),
    scheduledTime: '07:00',
    coachUserId: 'coach-1',
    coachName: 'Jane Smith',
    capacity: 20,
    duration: 60,
    bookedCount: 10,
    spaceId: 'space-1',
    spaceName: 'Main Floor',
    state: 'published',
    seriesId: null,
    ...overrides,
  };
}

function buildUserBooking(overrides?: Partial<UserBookingItem>): UserBookingItem {
  return {
    id: 'booking-1',
    classId: 'class-1',
    status: 'booked',
    waitlistPosition: null,
    ...overrides,
  };
}

function buildScheduleResponse(classes: GymClass[]) {
  return { classes };
}

/** Today's local date as "YYYY-MM-DD" (mirrors the screen's Day-view logic). */
function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function buildBookingsResponse(bookings: UserBookingItem[]) {
  return { bookings };
}

// ─── Render helpers ───────────────────────────────────────────────────────────

const AUTH_CONTEXT: AuthContextType = {
  user: { id: 'user-1', email: 'athlete@example.com', role: 'athlete', gymId: 'gym-1' },
  token: 'test-token',
  isAuthenticated: true,
  isLoading: false,
  login: jest.fn(),
  logout: jest.fn(),
};

const GYM_CONTEXT = {
  currentGymId: 'gym-1',
  isLoading: false,
  setCurrentGymId: jest.fn(),
  switchGym: jest.fn(),
};

function renderScreen(mockApi = createMockApiClient(), role: 'athlete' | 'coach' | 'owner' = 'athlete') {
  (createApiClient as jest.Mock).mockReturnValue(mockApi);

  return render(
    <AuthContext.Provider value={{ ...AUTH_CONTEXT, user: { ...AUTH_CONTEXT.user!, role } }}>
      <GymContext.Provider value={GYM_CONTEXT}>
        <ScheduleScreen />
      </GymContext.Provider>
    </AuthContext.Provider>
  );
}

// ─── Tests ────────────────────────────────────────────────────────────────────

// Top-level, so every describe below starts in the mobile register regardless of
// what an earlier block pinned.
beforeEach(() => {
  mockIsDesktop = false;
});

describe('ScheduleScreen — a member with no plan', () => {
  it('shows the quiet no-plan notice instead of the permission error', async () => {
    const api = createMockApiClient();
    (api.get as jest.Mock).mockRejectedValue(
      Object.assign(new Error('You do not have permission to do that.'), {
        status: 403,
        detail: '{"message":"no plan","code":"NO_ACTIVE_PLAN"}',
      }),
    );
    renderScreen(api);
    expect(await screen.findByTestId('no-plan-notice')).toBeTruthy();
    expect(screen.queryByTestId('schedule-error')).toBeNull();
  });
});

describe('ScheduleScreen — booking status badges', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Open status ────────────────────────────────────────────────────────────

  describe('when class has available spots and user has no booking', () => {
    it('renders the "Open" badge', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([buildGymClass({ bookedCount: 5, capacity: 20 })]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Open')).toBeTruthy();
      });
    });

    it('renders the "Book Class" action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([buildGymClass({ bookedCount: 5, capacity: 20 })]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Book Class')).toBeTruthy();
      });
    });
  });

  // ── Booked status ──────────────────────────────────────────────────────────

  describe('when user has a confirmed booking for the class', () => {
    it('renders the "Booked" badge', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-booked', bookedCount: 8, capacity: 20 });
      const booking = buildUserBooking({ classId: 'class-booked', status: 'booked' });

      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([booking]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Booked')).toBeTruthy();
      });
    });

    it('renders the "Cancel Booking" action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-booked', bookedCount: 8, capacity: 20 });
      const booking = buildUserBooking({ classId: 'class-booked', status: 'booked' });

      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([booking]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Cancel Booking')).toBeTruthy();
      });
    });
  });

  // ── Full status ────────────────────────────────────────────────────────────

  describe('when class is at full capacity and user has no booking', () => {
    it('renders the "Full" badge', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-full', bookedCount: 20, capacity: 20 });

      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Full')).toBeTruthy();
      });
    });

    it('renders the "Join Waitlist" action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-full', bookedCount: 20, capacity: 20 });

      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Join Waitlist')).toBeTruthy();
      });
    });
  });

  // ── Waitlisted status ──────────────────────────────────────────────────────

  describe('when user is on the waitlist for the class', () => {
    it('renders the "Waitlisted" badge', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-waitlisted', bookedCount: 20, capacity: 20 });
      const booking = buildUserBooking({
        classId: 'class-waitlisted',
        status: 'waitlisted',
        waitlistPosition: 2,
      });

      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([booking]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Waitlisted')).toBeTruthy();
      });
    });

    it('renders the "Leave Waitlist" action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-waitlisted', bookedCount: 20, capacity: 20 });
      const booking = buildUserBooking({
        classId: 'class-waitlisted',
        status: 'waitlisted',
        waitlistPosition: 1,
      });

      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([booking]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Leave Waitlist')).toBeTruthy();
      });
    });
  });
});

// ─── Lifecycle-state gating ─────────────────────────────────────────────────
//
// Only `published` classes may offer a booking/waitlist action. Non-published
// classes (booking_closed / in_progress / completed) render a display-only
// status badge and no action button, mirroring the gating in class-details.

describe('ScheduleScreen — lifecycle-state gating', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('when a published open class has no user booking', () => {
    it('renders the "Book Class" action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({
        id: 'class-published',
        state: 'published',
        bookedCount: 5,
        capacity: 20,
      });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Book Class')).toBeTruthy();
      });
    });
  });

  describe('when a booking_closed class has no user booking', () => {
    it('renders the "Closed" badge', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({
        id: 'class-closed',
        state: 'booking_closed',
        bookedCount: 5,
        capacity: 20,
      });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Closed')).toBeTruthy();
      });
    });

    it('does not render any booking action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({
        id: 'class-closed',
        state: 'booking_closed',
        bookedCount: 5,
        capacity: 20,
      });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Closed')).toBeTruthy();
      });
      expect(screen.queryByText('Book Class')).toBeNull();
      expect(screen.queryByText('Join Waitlist')).toBeNull();
    });
  });

  describe('when the athlete is booked but booking has closed', () => {
    it('replaces Cancel Booking with a "can no longer be cancelled" note', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-closed-booked', state: 'booking_closed', bookedCount: 8, capacity: 20 });
      const booking = buildUserBooking({ classId: 'class-closed-booked', status: 'booked' });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([booking]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Booking closed. This can no longer be cancelled.')).toBeTruthy();
      });
      expect(screen.queryByText('Cancel Booking')).toBeNull();
    });
  });

  describe.each(['in_progress', 'completed'] as const)('when the athlete is booked and the class is %s', (state) => {
    it('offers no Cancel Booking button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({ id: 'class-over', state, bookedCount: 8, capacity: 20 });
      const booking = buildUserBooking({ classId: 'class-over', status: 'booked' });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([booking]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await screen.findByTestId('athlete-class-card-class-over');
      expect(screen.queryByText('Cancel Booking')).toBeNull();
    });
  });

  describe('the "Today" link', () => {
    it('stays mounted on today\'s week so the controls never change height', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([buildGymClass()]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      const today = await screen.findByTestId('schedule-today', { includeHiddenElements: true });
      expect(StyleSheet.flatten(today.props.style)?.opacity).toBe(0);
    });
  });

  describe('when an in_progress class has no user booking', () => {
    it('renders the "In Progress" badge and no action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({
        id: 'class-in-progress',
        state: 'in_progress',
        bookedCount: 12,
        capacity: 20,
      });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('In Progress')).toBeTruthy();
      });
      expect(screen.queryByText('Book Class')).toBeNull();
      expect(screen.queryByText('Join Waitlist')).toBeNull();
    });
  });

  describe('when a completed class has no user booking', () => {
    it('renders the "Completed" badge and no action button', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({
        id: 'class-completed',
        state: 'completed',
        bookedCount: 18,
        capacity: 20,
      });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Completed')).toBeTruthy();
      });
      expect(screen.queryByText('Book Class')).toBeNull();
      expect(screen.queryByText('Join Waitlist')).toBeNull();
    });
  });

  describe('when a full but non-published class has no user booking', () => {
    it('does not offer "Join Waitlist" (renders lifecycle badge instead)', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({
        id: 'class-completed-full',
        state: 'completed',
        bookedCount: 20,
        capacity: 20,
      });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Completed')).toBeTruthy();
      });
      expect(screen.queryByText('Join Waitlist')).toBeNull();
      expect(screen.queryByText('Full')).toBeNull();
    });
  });

  describe('when a user has a confirmed booking on a non-published class', () => {
    it('still reflects the "Booked" status regardless of lifecycle state', async () => {
      // Arrange
      const mockApi = createMockApiClient();
      const cls = buildGymClass({
        id: 'class-completed-booked',
        state: 'completed',
        bookedCount: 15,
        capacity: 20,
      });
      const booking = buildUserBooking({
        classId: 'class-completed-booked',
        status: 'booked',
      });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([cls]));
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([booking]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });

      // Act
      renderScreen(mockApi);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Booked')).toBeTruthy();
      });
    });
  });
});

// ─── Controls: Week/Day toggle + class-type filter chips ─────────────────────
//
// The Controls area (design frame wUe5e / node NzxqW) sits below the header and
// provides a Week/Day segmented toggle and a row of class-type filter chips.
// Filtering is client-side over the already-fetched classes.

describe('ScheduleScreen — class-type filter chips', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function mockTwoTypes() {
    const mockApi = createMockApiClient();
    const crossfit = buildGymClass({ id: 'c-cf', classTypeName: 'CrossFit', scheduledTime: '07:00' });
    const gymnastics = buildGymClass({ id: 'c-gym', classTypeName: 'Gymnastics', scheduledTime: '09:00' });
    mockApi.get.mockImplementation((url: string) => {
      if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([crossfit, gymnastics]));
      if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
      return Promise.reject(new Error(`Unexpected GET: ${url}`));
    });
    return mockApi;
  }

  it('renders the canonical class-type chips', async () => {
    // Arrange
    const mockApi = mockTwoTypes();

    // Act
    renderScreen(mockApi);

    // Assert (chips carry testIDs; class-type text also appears on cards)
    await waitFor(() => {
      expect(screen.getByTestId('schedule-chip-All')).toBeTruthy();
    });
    expect(screen.getByTestId('schedule-chip-CrossFit')).toBeTruthy();
    expect(screen.getByTestId('schedule-chip-Gymnastics')).toBeTruthy();
    expect(screen.getByTestId('schedule-chip-Hyrox')).toBeTruthy();
  });

  it('shows all class types when "All" is selected (default)', async () => {
    // Arrange
    const mockApi = mockTwoTypes();

    // Act
    renderScreen(mockApi);

    // Assert
    await waitFor(() => {
      expect(screen.getByText('07:00 – 08:00')).toBeTruthy();
    });
    expect(screen.getByText('09:00 – 10:00')).toBeTruthy();
  });

  it('filters the list to the selected class type', async () => {
    // Arrange
    const mockApi = mockTwoTypes();
    renderScreen(mockApi);
    await waitFor(() => {
      expect(screen.getByText('09:00 – 10:00')).toBeTruthy();
    });

    // Act — select the "Gymnastics" chip
    fireEvent.press(screen.getByTestId('schedule-chip-Gymnastics'));

    // Assert — CrossFit class (07:00) hidden, Gymnastics class (09:00) shown
    await waitFor(() => {
      expect(screen.queryByText('07:00 – 08:00')).toBeNull();
    });
    expect(screen.getByText('09:00 – 10:00')).toBeTruthy();
  });
});

describe('ScheduleScreen — week stepper and day strip', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockClasses = (classes: GymClass[]) => {
    const mockApi = createMockApiClient();
    mockApi.get.mockImplementation((url: string) => {
      if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse(classes));
      if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
      return Promise.reject(new Error(`Unexpected GET: ${url}`));
    });
    renderScreen(mockApi);
  };

  it('lists only today at first, hiding other days and old classes', async () => {
    mockClasses([
      buildGymClass({ id: 'c-today', scheduledDate: todayIso(), scheduledTime: '07:00' }),
      buildGymClass({ id: 'c-old', scheduledDate: '2025-05-06', scheduledTime: '09:00' }),
    ]);
    await waitFor(() => expect(screen.getByText('07:00 – 08:00')).toBeTruthy());
    expect(screen.queryByText('09:00 – 10:00')).toBeNull();
  });

  it('says there are no classes today when only old classes exist', async () => {
    mockClasses([buildGymClass({ id: 'c-old', scheduledDate: '2025-05-06', scheduledTime: '09:00' })]);
    await waitFor(() => expect(screen.getByText('There are no classes scheduled for today.')).toBeTruthy());
    expect(screen.queryByText('09:00 – 10:00')).toBeNull();
  });

  // Day `idx` (0 = Monday) of NEXT week, as YYYY-MM-DD.
  const nextWeekDay = (idx: number) => {
    const d = new Date(`${todayIso()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 7 + idx);
    return d.toISOString().slice(0, 10);
  };

  it('steps to the same weekday next week, and "Back to today" returns', async () => {
    const d = new Date(`${todayIso()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 7);
    mockClasses([buildGymClass({ id: 'c-next', scheduledDate: d.toISOString().slice(0, 10), scheduledTime: '18:00' })]);
    await waitFor(() => expect(screen.getByText('There are no classes scheduled for today.')).toBeTruthy());
    expect(screen.queryByTestId('schedule-today')).toBeNull();

    fireEvent.press(screen.getByTestId('schedule-next-week'));

    await waitFor(() => expect(screen.getByText('18:00 – 19:00')).toBeTruthy());
    fireEvent.press(screen.getByTestId('schedule-today'));
    await waitFor(() => expect(screen.queryByText('18:00 – 19:00')).toBeNull());
    expect(screen.queryByTestId('schedule-today')).toBeNull();
  });

  it('reaches a class on any day of next week from the day strip', async () => {
    mockClasses([
      buildGymClass({ id: 'c-mon', scheduledDate: nextWeekDay(0), scheduledTime: '07:00' }),
      buildGymClass({ id: 'c-sun', scheduledDate: nextWeekDay(6), scheduledTime: '16:00' }),
    ]);
    await waitFor(() => expect(screen.getByTestId('schedule-next-week')).toBeTruthy());
    fireEvent.press(screen.getByTestId('schedule-next-week'));

    fireEvent.press(screen.getByTestId(`schedule-day-${nextWeekDay(6)}`));

    await waitFor(() => expect(screen.getByText('16:00 – 17:00')).toBeTruthy());
    expect(screen.queryByText('07:00 – 08:00')).toBeNull();
  });

  it('uses the neutral empty message when the stepped-to period has no classes', async () => {
    mockClasses([buildGymClass({ id: 'c-today', scheduledDate: todayIso(), scheduledTime: '07:00' })]);
    await waitFor(() => expect(screen.getByText('07:00 – 08:00')).toBeTruthy());

    fireEvent.press(screen.getByTestId('schedule-next-week'));

    await waitFor(() =>
      expect(screen.getByText('There are no classes scheduled for this day.')).toBeTruthy());
  });

  it('decides "today" in the gym zone, not the device zone', async () => {
    // Arrange — 23:30Z on the 28th is already the 29th on the suite's pinned
    // Asia/Kolkata device (jest-tz.setup.ts) but still the 28th in Los Angeles.
    // Only Date is faked so waitFor keeps its timers.
    jest.useFakeTimers({
      now: new Date('2026-11-28T23:30:00.000Z'),
      doNotFake: [
        'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
        'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick',
        'requestAnimationFrame', 'cancelAnimationFrame', 'performance',
      ],
    });
    try {
      const mockApi = createMockApiClient();
      const deviceDay = buildGymClass({ id: 'c-29', scheduledDate: '2026-11-29', scheduledTime: '07:00' });
      const gymDay = buildGymClass({ id: 'c-28', scheduledDate: '2026-11-28', scheduledTime: '09:00' });
      mockApi.get.mockImplementation((url: string) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ ...buildScheduleResponse([deviceDay, gymDay]), timezone: 'America/Los_Angeles' });
        }
        if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
        return Promise.reject(new Error(`Unexpected GET: ${url}`));
      });
      renderScreen(mockApi);
      await waitFor(() => {
        expect(screen.getByText('09:00 – 10:00')).toBeTruthy();
      });

      // Assert — the gym's today (the 28th) is focused, not the device's 29th
      await waitFor(() => {
        expect(screen.queryByText('07:00 – 08:00')).toBeNull();
      });
      expect(screen.getByText('09:00 – 10:00')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});

// ─── Desktop register ─────────────────────────────────────────────────────────

// The desktop register is a separate early return: a DesktopTopNav plus a
// three-column card grid, where mobile renders a tab bar and a single-column
// FlatList. Nothing below has a mobile equivalent, so it had no coverage at all.
describe('ScheduleScreen — desktop register', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsDesktop = true;
  });

  function mockSchedule(classes: GymClass[], bookings: UserBookingItem[] = []) {
    const mockApi = createMockApiClient();
    mockApi.get.mockImplementation((url: string) => {
      if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse(classes));
      if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse(bookings));
      return Promise.reject(new Error(`Unexpected GET: ${url}`));
    });
    return mockApi;
  }

  it('renders the desktop top nav instead of the mobile tab bar', async () => {
    // Arrange
    const mockApi = mockSchedule([buildGymClass()]);

    // Act
    renderScreen(mockApi);

    // Assert — all four top-nav destinations are present
    await waitFor(() => {
      expect(screen.getByText('Schedule')).toBeTruthy();
    });
    expect(screen.getByText('My Bookings')).toBeTruthy();
    expect(screen.getByText('Training History')).toBeTruthy();
    expect(screen.getByText('Profile')).toBeTruthy();
  });

  it('distributes every class across the three grid columns without dropping any', async () => {
    // Arrange — 7 classes on one date exercises the round-robin's uneven tail
    // (columns get 3 / 2 / 2). All share a date so they land in one grid.
    // Identify them by start time, not class type: classTypeName also feeds the
    // filter chip row, so a distinct name per class would match twice.
    const classes = Array.from({ length: 7 }, (_, i) =>
      buildGymClass({
        id: `class-${i}`,
        scheduledDate: todayIso(),
        scheduledTime: `0${i + 1}:00`,
      })
    );
    const mockApi = mockSchedule(classes);

    // Act
    renderScreen(mockApi);

    // Assert — every class is on screen exactly once; the grid partitions, it
    // does not duplicate or truncate.
    await waitFor(() => {
      expect(screen.getByText('01:00 – 02:00')).toBeTruthy();
    });
    for (let i = 0; i < 7; i++) {
      expect(screen.getAllByText(`0${i + 1}:00 – 0${i + 2}:00`)).toHaveLength(1);
    }
  });

  it('still derives booking status per card in the grid', async () => {
    // Arrange — a booked class and a full one, so the status badges the mobile
    // suite covers are proven to survive the grid path too
    const mockApi = mockSchedule(
      [
        buildGymClass({ id: 'booked-cls', scheduledDate: todayIso(), bookedCount: 5, capacity: 20 }),
        buildGymClass({ id: 'full-cls', scheduledDate: todayIso(), bookedCount: 20, capacity: 20, classTypeName: 'Olympic Lifting' }),
      ],
      [buildUserBooking({ classId: 'booked-cls', status: 'booked' })]
    );

    // Act
    renderScreen(mockApi);

    // Assert
    await waitFor(() => {
      expect(screen.getByText('Booked')).toBeTruthy();
    });
    expect(screen.getByText('Full')).toBeTruthy();
  });

  it('shows the filtered-empty message when no class matches the active filter', async () => {
    // Arrange — the only class is a CrossFit one. Note Day view cannot produce
    // this state: it deliberately falls back to the nearest day that has
    // classes, so a class-type chip that matches nothing is the way in.
    const mockApi = mockSchedule([buildGymClass({ classTypeId: 'ct-1', classTypeName: 'CrossFit' })]);
    renderScreen(mockApi);
    await waitFor(() => {
      expect(screen.getByTestId('schedule-chip-Gymnastics')).toBeTruthy();
    });

    // Act — filter to a canonical type that no loaded class has
    fireEvent.press(screen.getByTestId('schedule-chip-Gymnastics'));

    // Assert
    await waitFor(() => {
      expect(screen.getByText('No classes match the selected filters.')).toBeTruthy();
    });
  });
});

// ─── Refused schedule ─────────────────────────────────────────────────────────

// The refusal path is the one a gym switch can strand you on: switching into a
// gym whose plan doesn't cover its classes answers 403, and this state is what
// you land on. It used to render the message alone, with no header — so the
// control that got you here was no longer on screen to get you back.
describe('ScheduleScreen — refused schedule', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * The schedule request is refused, so the response that names the gym never
   * arrives. `/api/me/gyms` still answers — which is the point: the header's
   * name comes from the gym list, not from this screen.
   */
  function mockRefusal(gyms: { gymId: string; gymName: string }[] = [{ gymId: 'gym-1', gymName: 'Test Gym' }]) {
    const mockApi = createMockApiClient();
    mockApi.get.mockImplementation((url: string) => {
      if (url.includes('/classes')) return Promise.reject(new Error('You do not have permission to do that.'));
      if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
      if (url.includes('/me/gyms')) return Promise.resolve({ gyms });
      return Promise.reject(new Error(`Unexpected GET: ${url}`));
    });
    return mockApi;
  }

  it('keeps the gym menu reachable on mobile, named from the gym list', async () => {
    renderScreen(mockRefusal());

    await waitFor(() => expect(screen.getByTestId('schedule-error')).toBeTruthy());
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    // Named, too: a menu whose trigger is blank is a menu nobody presses. The
    // name has to come from the gym list here — the schedule response that
    // carries it is the request that just failed.
    await waitFor(() => expect(screen.getByText('Test Gym')).toBeTruthy());
  });

  it('names the gym on desktop from shared state, with no prop threaded in', async () => {
    // Pinned to desktop deliberately: DesktopTopNav is the desktop-only header,
    // and it used to default the name to a plausible-looking stand-in. It takes
    // no name at all now, so this passing proves the menu reads shared state.
    mockIsDesktop = true;

    renderScreen(mockRefusal());

    await waitFor(() => expect(screen.getByTestId('schedule-error')).toBeTruthy());
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Test Gym')).toBeTruthy());
  });

  it('shows no stand-in gym name when neither source has answered', async () => {
    mockIsDesktop = true;

    // Gym list resolves empty: nothing anywhere knows the name.
    renderScreen(mockRefusal([]));

    await waitFor(() => expect(screen.getByTestId('schedule-error')).toBeTruthy());
    // The control stays pressable and labelled for assistive tech, but the
    // header does not invent a name — a stand-in reads as the real one.
    expect(screen.getByTestId('gym-menu-trigger')).toBeTruthy();
    expect(screen.getByLabelText('Gym menu')).toBeTruthy();
    expect(screen.queryByText('My Gym')).toBeNull();
  });
});

describe('ScheduleScreen — staff', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function staffApi() {
    const mockApi = createMockApiClient();
    mockApi.get.mockImplementation((url: string) => {
      if (url.includes('/classes')) return Promise.resolve(buildScheduleResponse([buildGymClass()]));
      if (url.includes('/bookings')) return Promise.resolve(buildBookingsResponse([]));
      return Promise.reject(new Error(`Unexpected GET: ${url}`));
    });
    return mockApi;
  }

  it.each(['owner', 'coach'] as const)('%s tapping a card opens class management', async (role) => {
    // Arrange
    renderScreen(staffApi(), role);
    const card = await screen.findByTestId('athlete-class-card-class-1');

    // Act
    fireEvent.press(card);

    // Assert
    expect(mockPush).toHaveBeenCalledWith('/class-management?classId=class-1');
  });

  it.each(['owner', 'coach'] as const)('%s pressing Book Class opens class details, not management', async (role) => {
    // Arrange
    renderScreen(staffApi(), role);
    await screen.findByTestId('athlete-class-card-class-1');

    // Act
    fireEvent.press(screen.getByText('Book Class'), { stopPropagation: jest.fn() });

    // Assert
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/class-details',
      params: { gymId: 'gym-1', classId: 'class-1' },
    });
    expect(mockPush).not.toHaveBeenCalledWith('/class-management?classId=class-1');
  });

  it('an athlete tapping a card still opens class details', async () => {
    // Arrange
    renderScreen(staffApi());
    const card = await screen.findByTestId('athlete-class-card-class-1');

    // Act
    fireEvent.press(card);

    // Assert
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/class-details',
      params: { gymId: 'gym-1', classId: 'class-1' },
    });
  });

  it('the owner gets a create-class button that opens /create-class', async () => {
    // Arrange
    renderScreen(staffApi(), 'owner');

    // Act
    fireEvent.press(await screen.findByTestId('create-class-btn'));

    // Assert
    expect(mockPush).toHaveBeenCalledWith('/create-class');
  });

  it.each(['coach', 'athlete'] as const)('%s has no create-class button', async (role) => {
    // Arrange / Act
    renderScreen(staffApi(), role);
    await screen.findByTestId('athlete-class-card-class-1');

    // Assert
    expect(screen.queryByTestId('create-class-btn')).toBeNull();
  });
});
