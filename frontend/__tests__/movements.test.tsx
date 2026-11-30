/** Movements list and picker (app/movements.tsx), pinned at 390 and 1280. */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import MovementsScreen from '@/app/movements';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { GymContext, GymContextType } from '@/context/GymContext';
import { createMockApiClient } from '@/test-utils/mock-api-client';

const mockPush = jest.fn();
let mockMode: string | undefined;
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/movements',
  useLocalSearchParams: () => ({ mode: mockMode }),
}));
jest.mock('@/utils/api-client', () => ({ createApiClient: jest.fn() }));
let mockWidth = 390;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isDesktop: mockWidth >= 1024, isMobile: mockWidth < 1024, width: mockWidth }),
}));
jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    notifications: [], unreadCount: 0, loading: false,
    refresh: jest.fn(), markAsRead: jest.fn(), markAllAsRead: jest.fn(),
  }),
}));
import { createApiClient } from '@/utils/api-client';

const AUTH: AuthContextType = {
  user: { id: 'u1', email: 'a@b.c', role: 'athlete', gymId: 'g1' },
  token: 'tok', isAuthenticated: true, isLoading: false, login: jest.fn(), logout: jest.fn(),
};

const GYM = {
  gyms: [], activeGym: null, isLoading: false, setActiveGym: jest.fn(), refresh: jest.fn(),
} as unknown as GymContextType;

const mv = (id: string, name: string, category: string, scoreType: string) =>
  ({ id, name, category, scoreType, description: null });
const MOVEMENTS = {
  movements: [
    mv('m1', 'Back Squat', 'weightlifting', 'load'),
    mv('m2', 'Deadlift', 'weightlifting', 'load'),
    mv('f1', 'Fran', 'girls', 'time'),
    mv('h1', 'Murph', 'heroes', 'time'),
  ],
  total: 4,
};
const RECORDS = {
  records: [{
    id: 'r1', movementId: 'f1', movementName: 'Fran', movementCategory: 'girls', scoreType: 'time',
    bestResult: { weightKg: null, reps: null, estimated1RM: null, scaling: 'rx', timeSeconds: 230, rounds: null, repsInFinal: null },
    latestNote: null, lastLoggedAt: '2026-11-20T10:00:00Z',
  }],
  total: 1,
};
const feedItem = (movementId: string) => ({ movementId });

function setup(feedItems: unknown[] = []) {
  const api = createMockApiClient();
  api.get.mockImplementation(async (url: string) => {
    if (url.startsWith('/api/athletes/me/records/feed')) return { items: feedItems, nextBefore: null };
    if (url === '/api/athletes/me/records/movements') return MOVEMENTS;
    if (url === '/api/athletes/me/records') return RECORDS;
    throw new Error(`unmocked ${url}`);
  });
  (createApiClient as jest.Mock).mockReturnValue(api);
  render(
    <AuthContext.Provider value={AUTH}>
      <GymContext.Provider value={GYM}>
        <MovementsScreen />
      </GymContext.Provider>
    </AuthContext.Provider>,
  );
  return api;
}

beforeEach(() => { jest.clearAllMocks(); mockMode = undefined; });

describe.each([[390], [1280]])('movements at %ipx', (width) => {
  beforeEach(() => { mockWidth = width; });

  it('groups movements by category and shows the last result', async () => {
    setup();

    await screen.findByTestId('movement-row-f1');

    expect(screen.getByText('Lifts')).toBeTruthy();
    expect(screen.getByText('Girls')).toBeTruthy();
    expect(screen.getByText('Heroes')).toBeTruthy();
    expect(screen.getByText('3:50')).toBeTruthy();
    expect(screen.getByText('RX')).toBeTruthy();
  });

  it('opens a movement workout page when tapped', async () => {
    setup();

    fireEvent.press(await screen.findByTestId('movement-row-h1'));

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/record-detail', params: { movementId: 'h1' } });
  });

  it('puts the most-logged movements first in pick mode', async () => {
    mockMode = 'pick';
    const api = setup([feedItem('m2'), feedItem('m2'), feedItem('f1')]);

    await screen.findByTestId('most-row-m2');

    expect(api.get).toHaveBeenCalledWith(expect.stringContaining('/records/feed?limit=100'));
    expect(screen.getByText('Most logged')).toBeTruthy();
    expect(screen.getByTestId('most-row-f1')).toBeTruthy();
    expect(screen.queryByTestId('most-row-m1')).toBeNull();
  });

  it('filters by the search text', async () => {
    mockMode = 'pick';
    setup();
    await screen.findByTestId('movement-row-f1');

    fireEvent.changeText(screen.getByTestId('movements-search'), 'dead');

    expect(screen.getByTestId('movement-row-m2')).toBeTruthy();
    expect(screen.queryByTestId('movement-row-f1')).toBeNull();
    expect(screen.queryByText('Most logged')).toBeNull();
  });

  it('says so when nothing matches', async () => {
    setup();
    await screen.findByTestId('movement-row-f1');

    fireEvent.changeText(screen.getByTestId('movements-search'), 'zzz');

    expect(screen.getByTestId('movements-none')).toBeTruthy();
  });
});
