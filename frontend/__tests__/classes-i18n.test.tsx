import React from 'react';
import { act, screen } from '@testing-library/react-native';
import { renderWithLocale } from '@/test-utils/renderWithLocale';
import { setActiveLocale } from '@/i18n';
import { formatDayMonthTime, formatShortDate, formatTime12h, formatTimeOfDay } from '@/utils/datetime';
import { BookingsPanel } from '@/components/class-management/BookingsPanel';

jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobile: true, isDesktop: false, width: 390 }),
}));
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ token: 't', logout: jest.fn() }) }));
jest.mock('@/hooks/useGym', () => ({
  useGym: () => ({ currentGymId: 'gym-1', isLoading: false, setCurrentGymId: jest.fn(), switchGym: jest.fn() }),
}));
jest.mock('@/hooks/useUserGyms', () => ({
  useUserGyms: () => ({ gyms: [], currentGymId: 'gym-1', currentGymName: 'Box', canSwitch: false, error: null, select: jest.fn() }),
}));
jest.mock('@/hooks/useNotifications', () => ({ useNotifications: () => ({ unreadCount: 0 }) }));
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({
    get: (url: string) =>
      Promise.resolve(
        url.endsWith('/coach/classes')
          ? {
              classes: [
                {
                  id: 'c1', classTypeName: 'Strength', spaceName: 'Main', capacity: 12, bookedCount: 3,
                  duration: 60, state: 'published', scheduledDate: '2099-05-04', scheduledTime: '09:00:00',
                  startsAt: '2099-05-04T09:00:00.000Z',
                },
              ],
            }
          : { gyms: [] },
      ),
  }),
  ApiError: class ApiError extends Error {},
}));

import CoachClassesScreen from '@/app/coach-classes';

afterEach(() => setActiveLocale('en'));

describe('classes area in pt-PT', () => {
  it('renders the coach class list in Portuguese with interpolated values', async () => {
    renderWithLocale(<CoachClassesScreen />, 'pt-PT');
    await act(async () => {});
    expect(screen.getByText('As minhas aulas atribuídas')).toBeTruthy();
    expect(screen.getByText('Publicada')).toBeTruthy();
    expect(screen.getByText('3 / 12 reservas')).toBeTruthy();
    // 2099-05-04 is a Monday: weekday/month names come from the locale, time is 24h.
    expect(screen.getByText('Seg 4 Mai · 09:00')).toBeTruthy();
    // user/gym-authored value is passed through untouched
    expect(screen.getByText('Strength')).toBeTruthy();
  });

  it('renders the bookings panel counts in Portuguese', () => {
    renderWithLocale(
      <BookingsPanel
        bookedList={[{ bookingId: 'b1', athleteUserId: 'a1', displayName: 'Ana', avatarUrl: null, status: 'booked', waitlistPosition: null } as never]}
        waitlistedList={[]}
      />,
      'pt-PT',
    );
    expect(screen.getByText('Lista de presenças')).toBeTruthy();
    expect(screen.getByText('1 com reserva')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('keeps English helper output exact and localises the rest', async () => {
    expect(formatTime12h('13:30')).toBe('01:30 PM');
    expect(formatTimeOfDay('09:00')).toBe('9:00 AM');
    expect(formatShortDate('2099-05-04')).toBe('Mon, May 4');
    await setActiveLocale('pt-PT');
    expect(formatTime12h('13:30')).toBe('13:30');
    expect(formatTimeOfDay('09:05')).toBe('09:05');
    expect(formatShortDate('2099-05-04')).toBe('Seg, 4 Mai');
    expect(formatDayMonthTime('2099-05-04', '09:00:00')).toBe('Seg 4 Mai · 09:00');
  });
});
