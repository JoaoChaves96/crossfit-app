import React from 'react';
import { screen, waitFor, act } from '@testing-library/react-native';
import i18n from '@/i18n';
import { renderWithLocale } from '@/test-utils/renderWithLocale';

jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobile: true, isDesktop: false, width: 390 }),
}));
const mockApiClient = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn(), delete: jest.fn() };
jest.mock('@/utils/api-client', () => ({ createApiClient: () => mockApiClient }));
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ token: 't', isLoading: false }) }));
jest.mock('@/hooks/useGym', () => ({ useGym: () => ({ currentGymId: 'g1', isLoading: false }) }));
jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    notifications: [], unreadCount: 0, loading: false,
    refresh: jest.fn(), markAsRead: jest.fn(), markAllAsRead: jest.fn(),
  }),
}));
jest.mock('@/utils/alert', () => ({ showConfirm: jest.fn(), showError: jest.fn(), showAlert: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: jest.fn(() => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn() })),
  useLocalSearchParams: jest.fn(() => ({})),
  useSegments: jest.fn(() => []),
  usePathname: jest.fn(() => '/(tabs)/schedule'),
  useFocusEffect: jest.fn((cb: () => void) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    require('react').useEffect(cb, []);
  }),
  Link: jest.fn(({ children }: { children: unknown }) => children),
  Redirect: jest.fn(() => null),
  Stack: { Screen: jest.fn(() => null) },
  Tabs: { Screen: jest.fn(() => null) },
}));

import TrainingHistoryScreen from '@/app/(tabs)/training-history';
import ScheduleScreen from '@/app/(tabs)/schedule';

afterEach(async () => {
  await act(async () => { await i18n.changeLanguage('en'); });
  Object.values(mockApiClient).forEach((fn) => fn.mockReset());
});

function mockHistory() {
  mockApiClient.get.mockResolvedValue({
    history: [{
      classId: 'c1', className: 'CrossFit', coachName: 'Jane',
      scheduledAt: '2026-03-05T12:00:00Z', result: null,
    }],
  });
}

describe('training-history date', () => {
  it('en keeps the en-GB text', async () => {
    mockHistory();
    renderWithLocale(<TrainingHistoryScreen />, 'en');
    await waitFor(() => expect(screen.getByText(/^Thu,? 5 Mar$/)).toBeTruthy());
  });

  it('pt-PT renders a Portuguese weekday and month', async () => {
    mockHistory();
    renderWithLocale(<TrainingHistoryScreen />, 'pt-PT');
    await waitFor(() => expect(screen.getByText(/^quinta/)).toBeTruthy());
  });
});

describe('schedule plan cutoff date', () => {
  function mockSchedule() {
    mockApiClient.get.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/classes')
        ? { gymName: 'G', planExpiresAt: '2026-12-05', classes: [] }
        : { bookings: [] }));
  }

  it('en keeps the en-US text', async () => {
    mockSchedule();
    renderWithLocale(<ScheduleScreen />, 'en');
    await waitFor(() => expect(screen.getByText(/through Dec 5, 2026\./)).toBeTruthy());
  });

  it('pt-PT renders the Portuguese month', async () => {
    mockSchedule();
    renderWithLocale(<ScheduleScreen />, 'pt-PT');
    await waitFor(() => expect(screen.getByText(/até 5\/12\/2026\./)).toBeTruthy());
  });
});
