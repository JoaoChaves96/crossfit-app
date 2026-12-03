/** pt-PT rendering of the records and notifications area (movements, notifications, chart, helpers). */
import React from 'react';
import { screen, fireEvent } from '@testing-library/react-native';
import { renderWithLocale } from '@/test-utils/renderWithLocale';
import { setActiveLocale } from '@/i18n';
import MovementsScreen from '@/app/movements';
import NotificationsScreen from '@/app/notifications';
import { TrendChart } from '@/components/records/TrendChart';
import { EmptyLogbook } from '@/components/records/EmptyLogbook';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { createMockApiClient } from '@/test-utils/mock-api-client';
import {
  buildLiftBody, deltaText, formatRoundsReps, groupFeed, relativeDate, type FeedItem,
} from '@/utils/personal-records';
import { membershipChipProps } from '@/utils/membership-chip';
import { formatMetricLabel, formatResultValue } from '@/utils/result-format';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/movements',
  useLocalSearchParams: () => ({}),
  useFocusEffect: (cb: () => void) => { require('react').useEffect(cb, []); },
}));
jest.mock('@/utils/api-client', () => ({ createApiClient: jest.fn() }));
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isDesktop: false, isMobile: true, width: 390 }),
}));
const mockNotifications = jest.fn();
jest.mock('@/hooks/useNotifications', () => ({ useNotifications: () => mockNotifications() }));
import { createApiClient } from '@/utils/api-client';

const AUTH: AuthContextType = {
  user: { id: 'u1', email: 'a@b.c', role: 'athlete', gymId: 'g1' },
  token: 'tok', isAuthenticated: true, isLoading: false, login: jest.fn(), logout: jest.fn(),
};

afterEach(() => setActiveLocale('en'));

it('renders the movements screen in pt-PT, quoting the typed query without an article', async () => {
  const api = createMockApiClient();
  api.get.mockImplementation(async (url: string) => {
    if (url === '/api/athletes/me/records/movements') {
      return { movements: [{ id: 'm1', name: 'Back Squat', category: 'weightlifting', scoreType: 'load', description: null }], total: 1 };
    }
    return { records: [], total: 0 };
  });
  (createApiClient as jest.Mock).mockReturnValue(api);
  renderWithLocale(<AuthContext.Provider value={AUTH}><MovementsScreen /></AuthContext.Provider>, 'pt-PT');
  await screen.findByTestId('movement-row-m1');
  expect(screen.getByText('Todos os movimentos')).toBeTruthy();
  expect(screen.getByText('Levantamentos')).toBeTruthy();
  expect(screen.getByText('Back Squat')).toBeTruthy();
  fireEvent.changeText(screen.getByTestId('movements-search'), 'zzz');
  expect(screen.getByText('Nenhum movimento corresponde a "zzz".')).toBeTruthy();
});

it('renders the notifications chrome in pt-PT and leaves server text alone', () => {
  mockNotifications.mockReturnValue({
    notifications: [
      { id: 'n1', type: 'booking_confirmed', title: 'Reserva confirmada', body: 'Texto do servidor', data: null, read: false, createdAt: new Date(Date.now() - 5 * 60000).toISOString() },
      { id: 'n2', type: 'booking_confirmed', title: 'Server Title', body: 'Server body', data: null, read: true, createdAt: new Date().toISOString() },
    ],
    unreadCount: 1, loading: false, refresh: jest.fn(), markAsRead: jest.fn(), markAllAsRead: jest.fn(), clearRead: jest.fn(),
  });
  renderWithLocale(<NotificationsScreen />, 'pt-PT');
  expect(screen.getByText('Notificações')).toBeTruthy();
  expect(screen.getByText('Marcar tudo como lido')).toBeTruthy();
  expect(screen.getByText('Limpar lidas')).toBeTruthy();
  expect(screen.getByText('há 5 min')).toBeTruthy();
  expect(screen.getByText('Agora mesmo')).toBeTruthy();
  expect(screen.getByText('Server Title')).toBeTruthy();
});

it('renders the trend empty state and the empty logbook in pt-PT', () => {
  renderWithLocale(<TrendChart scoreType="load" rows={[]} />, 'pt-PT');
  expect(screen.getByText('Regista mais alguns resultados para ver a tua evolução.')).toBeTruthy();
  renderWithLocale(<EmptyLogbook catalogue={[{ id: 'f', name: 'Fran', category: 'girls', scoreType: 'time', description: null } as never]} onOpen={jest.fn()} />, 'pt-PT');
  expect(screen.getByText('O teu livro de recordes está vazio')).toBeTruthy();
  expect(screen.getByText('Fran')).toBeTruthy();
});

describe('helpers follow the active language', () => {
  const NOW = new Date(2026, 10, 25, 12, 0, 0);
  const item = { loggedAt: new Date(2026, 10, 24).toISOString() } as FeedItem;
  it('formats relative dates, deltas, rounds, groups, validation, metrics and chips in pt-PT', async () => {
    await setActiveLocale('pt-PT');
    expect(relativeDate(new Date(2026, 10, 22, 9).toISOString(), NOW)).toBe('há 3 dias');
    expect(relativeDate(NOW.toISOString(), NOW)).toBe('Hoje');
    expect(deltaText({ delta: 5, deltaUnit: 'kg' })).toBe('+5 kg face ao último registo');
    expect(deltaText({ delta: 1, deltaUnit: 'rounds' })).toBe('+1 ronda face ao último registo');
    expect(deltaText({ delta: 2, deltaUnit: 'rounds' })).toBe('+2 rondas face ao último registo');
    expect(formatRoundsReps(1, 5)).toBe('1 ronda + 5');
    expect(groupFeed([item], NOW)[0].heading).toBe('Esta semana');
    expect(buildLiftBody(11, '100', '')).toEqual({ error: 'As repetições têm de estar entre 1 e 10.' });
    expect(formatMetricLabel('time')).toBe('Tempo');
    expect(formatResultValue({ metricType: 'rounds', value: '12', unit: 'rounds' })).toBe('12 rondas');
    expect(membershipChipProps('inactive').label).toBe('Suspenso');
  });
  it('keeps English output identical', () => {
    expect(membershipChipProps('active').label).toBe('Active');
    expect(deltaText({ delta: 1, deltaUnit: 'rounds' })).toBe('+1 round on your last');
    expect(formatRoundsReps(2, null)).toBe('2 rounds');
  });
});
