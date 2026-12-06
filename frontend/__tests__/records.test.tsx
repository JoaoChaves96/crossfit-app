/**
 * Records home, the logbook (app/(tabs)/records.tsx). jsdom is 750px wide, so
 * the responsive register is pinned explicitly and the suite runs at 390 and 1280.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import RecordsScreen from '@/app/(tabs)/records';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { GymContext, GymContextType } from '@/context/GymContext';
import { createMockApiClient, MockApiClient } from '@/test-utils/mock-api-client';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const R = jest.requireActual('react');
  return {
    useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
    usePathname: () => '/records',
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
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

const item = (over: Record<string, unknown>) => ({
  recordId: 'r1', movementId: 'm1', movementName: 'Back Squat', movementCategory: 'weightlifting',
  scoreType: 'load', weightKg: 100, reps: 5, estimated1RM: 116, scaling: null, timeSeconds: null,
  rounds: null, repsInFinal: null, note: null, // Exactly now: an earlier time falls in last week during the first hour of a Monday (jest pins TZ).
  loggedAt: new Date().toISOString(),
  isPr: false, delta: null, deltaUnit: null, ...over,
});
const feed = (items: unknown[], nextBefore: string | null = null) => ({ items, nextBefore });
const CATALOGUE = {
  movements: [
    { id: 'f1', name: 'Fran', category: 'girls', scoreType: 'time', description: null },
    { id: 'm1', name: 'Back Squat', category: 'weightlifting', scoreType: 'load', description: null },
  ],
  total: 2,
};

let api: MockApiClient;
function setup(routes: Record<string, unknown | (() => unknown)>) {
  api = createMockApiClient();
  api.get.mockImplementation(async (url: string) => {
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) throw new Error(`unmocked ${url}`);
    const v = routes[key];
    return typeof v === 'function' ? (v as () => unknown)() : v;
  });
  (createApiClient as jest.Mock).mockReturnValue(api);
  render(
    <AuthContext.Provider value={AUTH}>
      <GymContext.Provider value={GYM}>
        <RecordsScreen />
      </GymContext.Provider>
    </AuthContext.Provider>,
  );
}
const FEED = '/api/athletes/me/records/feed';

beforeEach(() => jest.clearAllMocks());

describe.each([[390], [1280]])('logbook at %ipx', (width) => {
  beforeEach(() => { mockWidth = width; });

  it('renders the feed grouped, with figures, PR chip, delta and note', async () => {
    setup({
      [FEED]: feed([
        item({ recordId: 'r1', isPr: true, delta: 5, deltaUnit: 'kg', note: 'Belt on' }),
        item({ recordId: 'r2', movementId: 'f1', movementName: 'Fran', scoreType: 'time', weightKg: null, reps: null, timeSeconds: 230, scaling: 'scaled', delta: 12, deltaUnit: 'seconds', isPr: true }),
      ]),
    });

    expect(await screen.findByText('This week')).toBeTruthy();
    expect(screen.getByText('100 kg × 5')).toBeTruthy();
    expect(screen.getByText('+5 kg on your last', { exact: false })).toBeTruthy();
    expect(screen.getByText('Belt on')).toBeTruthy();
    expect(screen.getByText('3:50')).toBeTruthy();
    expect(screen.getByText('Scaled')).toBeTruthy();
    expect(screen.getByText('12 s faster', { exact: false })).toBeTruthy();
    expect(screen.getAllByText('PR')).toHaveLength(2);
  });

  it('shows no PR chip on an ordinary row', async () => {
    setup({ [FEED]: feed([item({ isPr: false })]) });

    await screen.findByTestId('feed-row-r1');

    expect(screen.queryByText('PR')).toBeNull();
  });

  it('shows skeleton rows while loading', async () => {
    setup({ [FEED]: () => new Promise(() => undefined) });

    expect(await screen.findByTestId('records-skeleton')).toBeTruthy();
  });

  it('opens the movement workout page when an entry is tapped', async () => {
    setup({ [FEED]: feed([item({})]) });

    fireEvent.press(await screen.findByTestId('feed-row-r1'));

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/record-detail', params: { movementId: 'm1' } });
  });

  it('opens the picker in pick mode from Log a result and the plain list from Browse', async () => {
    setup({ [FEED]: feed([item({})]) });

    fireEvent.press(await screen.findByTestId('records-log'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/movements', params: { mode: 'pick' } });

    fireEvent.press(screen.getByTestId('records-browse'));
    expect(mockPush).toHaveBeenCalledWith('/movements');
  });

  it('re-queries the feed with the category when a filter chip is chosen', async () => {
    setup({ [FEED]: feed([item({})]) });
    await screen.findByTestId('feed-row-r1');

    fireEvent.press(screen.getByTestId('records-chip-Girls'));

    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringContaining('category=girls')));
  });

  it('says so when a filter has nothing, without the starter empty state', async () => {
    setup({ [FEED]: (): unknown => feed([]) , '/api/athletes/me/records/movements': CATALOGUE });
    await screen.findByTestId('records-empty');

    fireEvent.press(screen.getByTestId('records-chip-Heroes'));

    expect(await screen.findByTestId('records-filter-empty')).toBeTruthy();
    expect(screen.queryByTestId('records-empty')).toBeNull();
  });

  it('loads the next page with nextBefore and appends it', async () => {
    const cursor = '2026-11-01T00:00:00.000Z';
    let calls = 0;
    setup({
      [FEED]: () => (++calls === 1
        ? feed([item({ recordId: 'r1' })], cursor)
        : feed([item({ recordId: 'r2', movementName: 'Deadlift' })])),
    });
    await screen.findByTestId('feed-row-r1');

    fireEvent.press(screen.getByTestId('records-load-more'));

    expect(await screen.findByTestId('feed-row-r2')).toBeTruthy();
    expect(screen.getByTestId('feed-row-r1')).toBeTruthy();
    expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining(`before=${encodeURIComponent(cursor)}`));
    expect(screen.queryByTestId('records-load-more')).toBeNull();
  });

  it('teaches on an empty book with starter suggestions that exist in the catalogue', async () => {
    setup({ [FEED]: feed([]), '/api/athletes/me/records/movements': CATALOGUE });

    expect(await screen.findByText('Your record book is empty')).toBeTruthy();
    expect(await screen.findByTestId('starter-Fran')).toBeTruthy();
    expect(screen.getByTestId('starter-Back Squat')).toBeTruthy();
    expect(screen.queryByTestId('starter-Murph')).toBeNull();

    fireEvent.press(screen.getByTestId('starter-Fran'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/record-detail', params: { movementId: 'f1' } });
  });

  it('shows the error and retries', async () => {
    let fail = true;
    setup({ [FEED]: () => { if (fail) throw new Error('boom'); return feed([item({})]); } });
    expect(await screen.findByTestId('records-error')).toBeTruthy();

    fail = false;
    fireEvent.press(screen.getByTestId('records-error-retry'));

    expect(await screen.findByTestId('feed-row-r1')).toBeTruthy();
  });
});
