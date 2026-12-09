import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';

const mockApiClient = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn(), delete: jest.fn() };

// Pinned to the desktop register: jsdom is 750px, so an unpinned suite would test mobile only.
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobile: false, isDesktop: true, width: 1280 }),
}));
jest.mock('@/utils/api-client', () => ({ createApiClient: () => mockApiClient }));
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ token: 'test-token', user: { role: 'owner' } }) }));
jest.mock('@/hooks/useGym', () => ({ useGym: () => ({ currentGymId: 'gym-abc' }) }));
jest.mock('@/hooks/useUserGyms', () => ({
  useUserGyms: () => ({
    gyms: [{ gymId: 'gym-abc', gymName: 'The Box', role: 'owner' }],
    currentGymId: 'gym-abc',
    currentGymName: 'The Box',
    canSwitch: false,
    error: null,
    select: jest.fn(),
  }),
}));
jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({ notifications: [], unreadCount: 0, loading: false, refresh: jest.fn() }),
}));

import MembersScreen from '@/app/members';
import { Accent } from '@/constants/design';

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildMember(overrides = {}) {
  return {
    id: 'gm-1',
    userId: 'user-1',
    name: 'Jane Doe',
    email: 'jane@example.com',
    status: 'active',
    joinedAt: '2026-01-15T10:00:00.000Z',
    planId: 'plan-1',
    planName: 'Unlimited',
    expiresAt: '2026-12-01T00:00:00.000Z',
    membershipStatus: 'active',
    autoRoll: false,
    autoRollCount: 0,
    ...overrides,
  };
}

const MEMBERS = [
  buildMember({ id: 'ok', name: 'Active Amy', membershipStatus: 'active' }),
  buildMember({ id: 'late-1', name: 'Late Lou', membershipStatus: 'expired' }),
  buildMember({ id: 'late-2', name: 'Late Liv', membershipStatus: 'expired' }),
  buildMember({ id: 'late-np', name: 'Noplan Ned', membershipStatus: 'expired', planId: null, planName: null, expiresAt: null }),
  buildMember({ id: 'soon', name: 'Soon Sam', membershipStatus: 'expiring' }),
  buildMember({ id: 'susp', name: 'Paused Pat', membershipStatus: 'inactive' }),
];

async function renderScreen() {
  render(<MembersScreen />);
  await screen.findByText('Active Amy');
}

describe('MembersScreen payments', () => {
  beforeEach(() => {
    Object.values(mockApiClient).forEach((fn) => fn.mockReset());
    mockApiClient.get.mockResolvedValue({ members: MEMBERS });
    mockApiClient.post.mockResolvedValue({});
  });

  it('shows counts on the chips and lists only expired members under Overdue, including those without a plan', async () => {
    await renderScreen();

    expect(screen.getByText('Overdue 3')).toBeTruthy();
    expect(screen.getByText('Due soon 1')).toBeTruthy();

    fireEvent.press(screen.getByTestId('members-filter-overdue'));

    expect(screen.getByText('Late Lou')).toBeTruthy();
    expect(screen.getByText('Late Liv')).toBeTruthy();
    expect(screen.getByText('Noplan Ned')).toBeTruthy();
    expect(screen.queryByText('Active Amy')).toBeNull();
    expect(screen.queryByText('Soon Sam')).toBeNull();
    expect(screen.queryByText('Paused Pat')).toBeNull();
  });

  it('offers Mark paid only for members with a plan', async () => {
    await renderScreen();
    fireEvent.press(screen.getByTestId('members-filter-overdue'));

    expect(screen.getByTestId('member-markpaid-late-1')).toBeTruthy();
    expect(screen.queryByTestId('member-markpaid-late-np')).toBeNull();
    expect(screen.queryByTestId('member-select-late-np')).toBeNull();
  });

  it('shows no payment controls under All', async () => {
    await renderScreen();

    expect(screen.queryByTestId('member-markpaid-late-1')).toBeNull();
    expect(screen.queryByTestId('member-select-late-1')).toBeNull();
  });

  it('posts one payment for the row and refetches, confirming with quiet text', async () => {
    await renderScreen();
    fireEvent.press(screen.getByTestId('members-filter-overdue'));

    fireEvent.press(screen.getByTestId('member-markpaid-late-1'));

    await waitFor(() => expect(mockApiClient.post).toHaveBeenCalledTimes(1));
    const [url, body] = mockApiClient.post.mock.calls[0];
    expect(url).toBe('/api/gyms/gym-abc/members/late-1/payments');
    expect(body).toEqual({ method: 'mbway', idempotencyKey: expect.stringMatching(UUID_SHAPE) });
    await waitFor(() => expect(mockApiClient.get).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Saved')).toBeTruthy();
  });

  it('posts one batch with the selected ids and the chosen method, then clears the selection', async () => {
    await renderScreen();
    fireEvent.press(screen.getByTestId('members-filter-overdue'));

    fireEvent.press(screen.getByTestId('member-select-late-1'));
    fireEvent.press(screen.getByTestId('member-select-late-2'));
    fireEvent.press(screen.getByTestId('mark-paid-method'));
    fireEvent.press(screen.getByTestId('mark-paid-method-cash'));
    fireEvent.press(screen.getByTestId('mark-paid-submit'));

    await waitFor(() => expect(mockApiClient.post).toHaveBeenCalledTimes(1));
    const [url, body] = mockApiClient.post.mock.calls[0];
    expect(url).toBe('/api/gyms/gym-abc/payments/batch');
    expect(body).toEqual({
      membershipIds: ['late-1', 'late-2'],
      method: 'cash',
      idempotencyKey: expect.stringMatching(UUID_SHAPE),
    });
    await waitFor(() => expect(mockApiClient.get).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(screen.queryByTestId('mark-paid-submit')).toBeNull();
  });

  it('reuses the idempotency key when the same attempt is retried and mints a new one for a new attempt', async () => {
    mockApiClient.post.mockRejectedValueOnce(new Error('boom')).mockResolvedValue({});
    await renderScreen();
    fireEvent.press(screen.getByTestId('members-filter-overdue'));
    fireEvent.press(screen.getByTestId('member-select-late-1'));

    fireEvent.press(screen.getByTestId('mark-paid-submit'));
    expect(await screen.findByText('boom')).toBeTruthy();
    fireEvent.press(screen.getByTestId('mark-paid-submit'));
    await waitFor(() => expect(mockApiClient.post).toHaveBeenCalledTimes(2));

    const [first, second] = mockApiClient.post.mock.calls.map((c) => c[1].idempotencyKey);
    expect(second).toBe(first);

    fireEvent.press(screen.getByTestId('member-select-late-2'));
    fireEvent.press(screen.getByTestId('mark-paid-submit'));
    await waitFor(() => expect(mockApiClient.post).toHaveBeenCalledTimes(3));
    expect(mockApiClient.post.mock.calls[2][1].idempotencyKey).not.toBe(first);
  });

  it('rejects a paid date in the future without posting', async () => {
    await renderScreen();
    fireEvent.press(screen.getByTestId('members-filter-overdue'));
    fireEvent.press(screen.getByTestId('member-select-late-1'));

    fireEvent.changeText(screen.getByTestId('mark-paid-date'), '2999-01-01');
    fireEvent.press(screen.getByTestId('mark-paid-submit'));

    expect(await screen.findByText('The date cannot be in the future.')).toBeTruthy();
    expect(mockApiClient.post).not.toHaveBeenCalled();
  });

  it('clears the selection when the search changes, so nothing hidden can be posted', async () => {
    await renderScreen();
    fireEvent.press(screen.getByTestId('members-filter-overdue'));
    fireEvent.press(screen.getByTestId('member-select-late-1'));
    expect(screen.getByTestId('mark-paid-submit')).toBeTruthy();

    fireEvent.changeText(screen.getByTestId('members-search-input'), 'Liv');

    expect(screen.queryByTestId('mark-paid-submit')).toBeNull();
    expect(screen.getByText('0 selected')).toBeTruthy();
  });

  it('shows the monthly payments view under the Payments chip, hiding the member list and the mark-paid bar', async () => {
    mockApiClient.get.mockImplementation(async (url: string) =>
      url.includes('/payments') ? { month: '2026-12', totalCents: 0, payments: [] } : { members: MEMBERS },
    );
    await renderScreen();

    fireEvent.press(screen.getByTestId('members-filter-payments'));

    expect(await screen.findByTestId('payments-month-empty')).toBeTruthy();
    expect(screen.queryByText('Active Amy')).toBeNull();
    expect(screen.queryByTestId('mark-paid-bar')).toBeNull();
  });

  it('keeps Invite quiet in the Payments view so the active chip is the only accent', async () => {
    mockApiClient.get.mockImplementation(async (url: string) =>
      url.includes('/payments') ? { month: '2026-12', totalCents: 0, payments: [] } : { members: MEMBERS },
    );
    await renderScreen();

    fireEvent.press(screen.getByTestId('members-filter-payments'));

    await screen.findByTestId('payments-month-empty');
    const style = screen.getByTestId('members-invite-btn').props.style;
    expect(JSON.stringify(style)).not.toContain(Accent.base);
  });
});
