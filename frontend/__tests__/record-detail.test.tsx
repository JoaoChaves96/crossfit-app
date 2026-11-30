/** Workout page (app/record-detail.tsx): the ladder for lifts, the whiteboard for benchmarks. Pinned at 390 and 1280. */
import React from 'react';
import { act, within, render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import RecordDetailScreen from '@/app/record-detail';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { GymContext, GymContextType } from '@/context/GymContext';
import { createMockApiClient, MockApiClient } from '@/test-utils/mock-api-client';

let mockMovementId = 'm1';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/record-detail',
  useLocalSearchParams: () => ({ movementId: mockMovementId }),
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
const mockShowConfirm = jest.fn();
jest.mock('@/utils/alert', () => ({ showConfirm: (...a: unknown[]) => mockShowConfirm(...a) }));
import { createApiClient } from '@/utils/api-client';

const AUTH: AuthContextType = {
  user: { id: 'u1', email: 'a@b.c', role: 'athlete', gymId: null },
  token: 'tok', isAuthenticated: true, isLoading: false, login: jest.fn(), logout: jest.fn(),
};

const GYM = {
  gyms: [], activeGym: null, isLoading: false, setActiveGym: jest.fn(), refresh: jest.fn(),
} as unknown as GymContextType;

const LIFT = { id: 'm1', name: 'Back Squat', category: 'weightlifting', scoreType: 'load', description: null };
const FRAN = { id: 'f1', name: 'Fran', category: 'girls', scoreType: 'time', description: '21-15-9 for time\nThrusters 43/30 kg\nPull-ups' };
const CINDY = { id: 'c1', name: 'Cindy', category: 'girls', scoreType: 'rounds_reps', description: 'AMRAP 20 minutes\n5 Pull-ups\n10 Push-ups\n15 Air squats' };
const HERO = { id: 'h1', name: 'Badger', category: 'heroes', scoreType: 'time', description: null };
const row = (over: Record<string, unknown>) => ({
  id: 'h1', weightKg: null, reps: null, estimated1RM: null, scaling: null, timeSeconds: null,
  rounds: null, repsInFinal: null, note: null, loggedAt: new Date(Date.now() - 3_600_000).toISOString(), ...over,
});

let api: MockApiClient;
/** The desktop nav makes its own GETs; count only the workout's history reads. */
const historyReads = () => api.get.mock.calls.filter(([u]) => String(u).includes('/history')).length;
async function renderDetail(movement: { id: string }, history: unknown[] = [], waitFor_: string = 'results') {
  api = createMockApiClient();
  api.get.mockResolvedValue({ movement, history, total: history.length });
  api.post.mockResolvedValue({});
  api.patch.mockResolvedValue({});
  api.delete.mockResolvedValue(undefined);
  (createApiClient as jest.Mock).mockReturnValue(api);
  mockMovementId = movement.id;
  render(
    <AuthContext.Provider value={AUTH}>
      <GymContext.Provider value={GYM}>
        <RecordDetailScreen />
      </GymContext.Provider>
    </AuthContext.Provider>,
  );
  await screen.findByTestId(waitFor_);
}
/** Mobile hides the log form behind a button; desktop shows it. */
async function openForm() {
  const btn = screen.queryByTestId('record-open-form');
  if (btn) fireEvent.press(btn);
  await screen.findByTestId('record-save');
}

beforeEach(() => jest.clearAllMocks());

describe.each([[390], [1280]])('lift ladder at %ipx', (width) => {
  beforeEach(() => { mockWidth = width; });

  const HISTORY = [
    row({ id: 'a', reps: 5, weightKg: 100, note: 'Belt on' }),
    row({ id: 'b', reps: 5, weightKg: 95, loggedAt: '2026-10-01T10:00:00Z' }),
  ];

  it('shows ten rungs: logged in bold with its date, unlogged as a marked estimate', async () => {
    await renderDetail(LIFT, HISTORY, 'lift-ladder');

    expect(screen.getByTestId('rung-5-logged').props.children).toBe('100 kg');
    // best 1RM = 100 * (1 + 5/30) = 116.7; 3RM = 116.7 / 1.1 = 106
    expect(screen.getByTestId('rung-3-estimate').props.children).toBe('est. 106 kg');
    expect(screen.getByTestId('rung-1-estimate').props.children).toBe('est. 117 kg');
    expect(screen.getByTestId('record-best').props.children).toBe('Best 100 kg × 5');
    expect(screen.getAllByTestId(/^rung-\d+$/)).toHaveLength(10);
  });

  it('shows the trend chart above the ladder', async () => {
    await renderDetail(LIFT, HISTORY, 'lift-ladder');

    expect(screen.getByTestId('trend-chart')).toBeTruthy();
  });

  it('logs through the ladder: tap a rung, POST with movementId, refetch, quiet Saved', async () => {
    await renderDetail(LIFT, HISTORY, 'lift-ladder');

    fireEvent.press(screen.getByTestId('rung-3'));
    fireEvent.changeText(screen.getByTestId('lift-weight'), '105.5');
    fireEvent.changeText(screen.getByTestId('lift-note'), 'clean reps');
    fireEvent.press(screen.getByTestId('lift-save'));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/api/athletes/me/records', {
        movementId: 'm1', reps: 3, weightKg: 105.5, note: 'clean reps',
      }),
    );
    expect(await screen.findByTestId('record-saved')).toBeTruthy();
    expect(historyReads()).toBe(2);
    expect(screen.queryByTestId('lift-editor-3')).toBeNull();
  });

  it('rejects a zero weight without calling the API', async () => {
    await renderDetail(LIFT, HISTORY, 'lift-ladder');

    fireEvent.press(screen.getByTestId('rung-3'));
    fireEvent.changeText(screen.getByTestId('lift-weight'), '0');
    fireEvent.press(screen.getByTestId('lift-save'));

    expect(await screen.findByText('Enter a weight in kg greater than 0.')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('keeps the editor open with the server error when saving fails', async () => {
    await renderDetail(LIFT, HISTORY, 'lift-ladder');
    api.post.mockRejectedValue(new Error('nope'));

    fireEvent.press(screen.getByTestId('rung-3'));
    fireEvent.changeText(screen.getByTestId('lift-weight'), '100');
    fireEvent.press(screen.getByTestId('lift-save'));

    expect(await screen.findByText('nope')).toBeTruthy();
    expect(screen.getByTestId('lift-editor-3')).toBeTruthy();
  });

  it('edits a history row in place with PATCH and no movementId', async () => {
    await renderDetail(LIFT, HISTORY, 'lift-ladder');

    fireEvent.press(screen.getByTestId('record-edit-a'));
    fireEvent.changeText(screen.getByTestId('lift-weight'), '102');
    fireEvent.press(screen.getByTestId('lift-save'));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/api/athletes/me/records/a', { reps: 5, weightKg: 102, note: 'Belt on' }),
    );
    expect(historyReads()).toBe(2);
  });

  it('deletes only after the confirm button is pressed, then refetches', async () => {
    await renderDetail(LIFT, HISTORY, 'lift-ladder');

    fireEvent.press(screen.getByTestId('record-delete-a'));
    expect(api.delete).not.toHaveBeenCalled();
    const buttons = mockShowConfirm.mock.calls[0][2] as { style: string; onPress: () => Promise<void> }[];
    buttons.find((b) => b.style === 'cancel')!.onPress();
    expect(api.delete).not.toHaveBeenCalled();
    await act(async () => { await buttons.find((b) => b.style === 'destructive')!.onPress(); });

    expect(api.delete).toHaveBeenCalledWith('/api/athletes/me/records/a');
    await waitFor(() => expect(historyReads()).toBe(2));
  });

  it('shows skeleton rows while loading', async () => {
    api = createMockApiClient();
    api.get.mockReturnValue(new Promise(() => undefined));
    (createApiClient as jest.Mock).mockReturnValue(api);
    render(<AuthContext.Provider value={AUTH}><GymContext.Provider value={GYM}><RecordDetailScreen /></GymContext.Provider></AuthContext.Provider>);

    expect(await screen.findByTestId('records-skeleton')).toBeTruthy();
  });

  it('shows the error and retries', async () => {
    api = createMockApiClient();
    let failed = false;
    api.get.mockImplementation(async (url: string) => {
      if (url.includes('/history') && !failed) { failed = true; throw new Error('boom'); }
      return { movement: LIFT, history: [], total: 0 };
    });
    (createApiClient as jest.Mock).mockReturnValue(api);
    render(<AuthContext.Provider value={AUTH}><GymContext.Provider value={GYM}><RecordDetailScreen /></GymContext.Provider></AuthContext.Provider>);
    expect(await screen.findByTestId('record-detail-error')).toBeTruthy();

    fireEvent.press(screen.getByTestId('record-detail-error-retry'));

    expect(await screen.findByTestId('lift-ladder')).toBeTruthy();
  });
});

describe.each([[390], [1280]])('whiteboard at %ipx', (width) => {
  beforeEach(() => { mockWidth = width; });

  it('shows the trend chart with the results', async () => {
    await renderDetail(FRAN, [
      row({ id: 'a', timeSeconds: 240, scaling: 'rx' }),
      row({ id: 'b', timeSeconds: 200, scaling: 'rx', loggedAt: '2026-10-01T10:00:00Z' }),
    ]);

    expect(screen.getByTestId('trend-chart')).toBeTruthy();
  });

  it('sets the rep ladder large, one movement per line, loads on the right', async () => {
    await renderDetail(FRAN);

    expect(screen.getByTestId('whiteboard-ladder').props.children).toBe('21-15-9');
    expect(screen.getByTestId('whiteboard-format').props.children).toBe('for time');
    expect(screen.getByText('Thrusters')).toBeTruthy();
    expect(screen.getByTestId('whiteboard-load-0').props.children).toBe('43/30 kg');
    expect(screen.getByText('Pull-ups')).toBeTruthy();
    expect(screen.queryByTestId('whiteboard-load-1')).toBeNull();
  });

  it('renders an AMRAP format as one line', async () => {
    await renderDetail(CINDY);

    expect(screen.getByTestId('whiteboard-format').props.children).toBe('AMRAP 20 minutes');
    expect(screen.queryByTestId('whiteboard-ladder')).toBeNull();
    expect(screen.getByText('15 Air squats')).toBeTruthy();
  });

  it('shows quiet text, not a broken panel, when the description is null', async () => {
    await renderDetail(HERO);

    expect(screen.getByTestId('whiteboard-empty').props.children).toBe('Workout text coming soon');
  });
});

describe.each([[390], [1280]])('benchmark results at %ipx', (width) => {
  beforeEach(() => { mockWidth = width; });

  it('lays the form out for the register: behind a button on mobile, open on desktop', async () => {
    await renderDetail(FRAN);

    expect(screen.queryByTestId('record-open-form') !== null).toBe(width === 390);
    expect(screen.queryByTestId('record-save') !== null).toBe(width === 1280);
  });

  it('posts mm + ss as timeSeconds with RX and the movementId, then refetches and says Saved', async () => {
    await renderDetail(FRAN);

    await openForm();
    fireEvent.changeText(screen.getByTestId('record-minutes'), '3');
    fireEvent.changeText(screen.getByTestId('record-seconds'), '50');
    fireEvent.press(screen.getByTestId('record-save'));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/api/athletes/me/records', { movementId: 'f1', scaling: 'rx', timeSeconds: 230 }),
    );
    expect(await screen.findByTestId('record-saved')).toBeTruthy();
    expect(historyReads()).toBe(2);
  });

  it('asks how you scaled it first when Scaled is chosen, and posts the note', async () => {
    await renderDetail(FRAN);
    await openForm();

    fireEvent.press(screen.getByTestId('record-scaling-scaled'));

    expect(screen.getByText('How did you scale it?')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('record-note'), '30/20 kg thrusters');
    fireEvent.changeText(screen.getByTestId('record-minutes'), '5');
    fireEvent.press(screen.getByTestId('record-save'));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/api/athletes/me/records', {
        movementId: 'f1', scaling: 'scaled', timeSeconds: 300, note: '30/20 kg thrusters',
      }),
    );
  });

  it('posts rounds and reps in the last round for an AMRAP', async () => {
    await renderDetail(CINDY);
    await openForm();

    fireEvent.changeText(screen.getByTestId('record-rounds'), '12');
    fireEvent.changeText(screen.getByTestId('record-reps-in-final'), '5');
    fireEvent.press(screen.getByTestId('record-save'));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/api/athletes/me/records', {
        movementId: 'c1', scaling: 'rx', rounds: 12, repsInFinal: 5,
      }),
    );
  });

  it('rejects seconds above 59 without calling the API', async () => {
    await renderDetail(FRAN);
    await openForm();

    fireEvent.changeText(screen.getByTestId('record-minutes'), '3');
    fireEvent.changeText(screen.getByTestId('record-seconds'), '75');
    fireEvent.press(screen.getByTestId('record-save'));

    expect(await screen.findByTestId('record-form-error')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('edits a row prefilled with PATCH and no movementId', async () => {
    await renderDetail(FRAN, [row({ id: 'x', timeSeconds: 230, scaling: 'rx', note: 'ok' })]);

    fireEvent.press(screen.getByTestId('record-edit-x'));
    expect(screen.getByTestId('record-minutes').props.value).toBe('3');
    expect(screen.getByTestId('record-seconds').props.value).toBe('50');
    fireEvent.changeText(screen.getByTestId('record-seconds'), '40');
    fireEvent.press(screen.getByTestId('record-save'));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/api/athletes/me/records/x', { scaling: 'rx', timeSeconds: 220, note: 'ok' }),
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('lists history with score, scaling chip and note, and deletes only after confirm', async () => {
    await renderDetail(FRAN, [row({ id: 'x', timeSeconds: 230, scaling: 'scaled', note: 'banded' })]);

    expect(screen.getByText('3:50')).toBeTruthy();
    expect(within(screen.getByTestId('record-history-row-x')).getByText('Scaled')).toBeTruthy();
    expect(screen.getByText('banded')).toBeTruthy();
    expect(screen.getByTestId('record-best').props.children).toBe('Best 3:50 Scaled');

    fireEvent.press(screen.getByTestId('record-delete-x'));
    expect(api.delete).not.toHaveBeenCalled();
    const destructive = (mockShowConfirm.mock.calls[0][2] as { style: string; onPress: () => Promise<void> }[])
      .find((b) => b.style === 'destructive')!;
    await act(async () => { await destructive.onPress(); });

    expect(api.delete).toHaveBeenCalledWith('/api/athletes/me/records/x');
  });
});
