import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';

const mockApiClient = { get: jest.fn(), post: jest.fn() };
jest.mock('@/utils/api-client', () => ({ createApiClient: () => mockApiClient }));
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ token: 'test-token' }) }));
jest.mock('@/hooks/useGym', () => ({ useGym: () => ({ currentGymId: 'gym-abc' }) }));
// The web confirm is window.confirm; the test drives the destructive button directly.
const mockShowConfirm = jest.fn();
jest.mock('@/utils/alert', () => ({ showConfirm: (...args: unknown[]) => mockShowConfirm(...args) }));

import { PaymentHistory } from '@/components/members/PaymentHistory';
import { PaymentsMonth } from '@/components/members/PaymentsMonth';

function buildPayment(overrides = {}) {
  return {
    id: 'p1',
    gymMembershipId: 'gm-1',
    memberName: 'Jane Doe',
    planName: 'Unlimited',
    amountCents: 4500,
    method: 'mbway',
    paidAt: '2026-12-01T10:00:00.000Z',
    periodStart: '2026-12-01T00:00:00.000Z',
    periodEnd: '2027-01-01T00:00:00.000Z',
    voidedAt: null,
    recordedByName: 'Owner',
    ...overrides,
  };
}

const flatStyle = (el: { props: { style?: unknown } }) => ([] as object[]).concat(el.props.style as object).flat(5);
const isStruck = (el: { props: { style?: unknown } }) =>
  flatStyle(el).some((s) => s && (s as { textDecorationLine?: string }).textDecorationLine === 'line-through');

beforeEach(() => {
  Object.values(mockApiClient).forEach((fn) => fn.mockReset());
  mockShowConfirm.mockReset();
  mockShowConfirm.mockImplementation((_t, _m, buttons: { style?: string; onPress: () => void }[]) =>
    buttons.find((b) => b.style === 'destructive')?.onPress(),
  );
});

describe('PaymentHistory', () => {
  const history = [buildPayment(), buildPayment({ id: 'p2', amountCents: 3000, voidedAt: '2026-12-02T10:00:00.000Z' })];

  it('strikes voided rows through and offers Void only on live ones', async () => {
    mockApiClient.get.mockResolvedValue(history);
    render(<PaymentHistory membershipId="gm-1" onChanged={jest.fn()} />);

    await screen.findByTestId('payment-row-p1');

    expect(screen.getByText('€30.00 · MB WAY')).toBeTruthy();
    expect(isStruck(screen.getByText('€30.00 · MB WAY'))).toBe(true);
    expect(isStruck(screen.getByText('€45.00 · MB WAY'))).toBe(false);
    expect(screen.getByTestId('payment-void-p1')).toBeTruthy();
    expect(screen.queryByTestId('payment-void-p2')).toBeNull();
  });

  it('confirms in the destructive style, posts the void, refetches and tells the panel', async () => {
    const onChanged = jest.fn();
    mockApiClient.get.mockResolvedValue(history);
    mockApiClient.post.mockResolvedValue({});
    render(<PaymentHistory membershipId="gm-1" onChanged={onChanged} />);
    await screen.findByTestId('payment-void-p1');

    fireEvent.press(screen.getByTestId('payment-void-p1'));

    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(mockShowConfirm.mock.calls[0][2].some((b: { style?: string }) => b.style === 'destructive')).toBe(true);
    expect(mockApiClient.post).toHaveBeenCalledWith('/api/gyms/gym-abc/payments/p1/void', {});
    expect(mockApiClient.get).toHaveBeenCalledTimes(2);
  });

  it('does nothing when the confirmation is declined', async () => {
    mockShowConfirm.mockImplementation(() => undefined);
    mockApiClient.get.mockResolvedValue(history);
    render(<PaymentHistory membershipId="gm-1" onChanged={jest.fn()} />);
    await screen.findByTestId('payment-void-p1');

    fireEvent.press(screen.getByTestId('payment-void-p1'));

    expect(mockApiClient.post).not.toHaveBeenCalled();
  });

  it('points the owner to the expiry date field on a 409 and does not notify the panel', async () => {
    const onChanged = jest.fn();
    mockApiClient.get.mockResolvedValue(history);
    mockApiClient.post.mockRejectedValue(Object.assign(new Error('Conflict'), { status: 409 }));
    render(<PaymentHistory membershipId="gm-1" onChanged={onChanged} />);
    await screen.findByTestId('payment-void-p1');

    fireEvent.press(screen.getByTestId('payment-void-p1'));

    expect(await screen.findByText('Coverage has moved on since this payment. Change the expiry date in the member panel instead.')).toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('shows a generic error on any other failure', async () => {
    mockApiClient.get.mockResolvedValue(history);
    mockApiClient.post.mockRejectedValue(Object.assign(new Error('Server'), { status: 500 }));
    render(<PaymentHistory membershipId="gm-1" onChanged={jest.fn()} />);
    await screen.findByTestId('payment-void-p1');

    fireEvent.press(screen.getByTestId('payment-void-p1'));

    expect(await screen.findByText('Could not void the payment. Try again.')).toBeTruthy();
  });

  it('shows the empty line when there are no payments', async () => {
    mockApiClient.get.mockResolvedValue([]);
    render(<PaymentHistory membershipId="gm-1" onChanged={jest.fn()} />);

    expect(await screen.findByText('No payments recorded yet.')).toBeTruthy();
  });
});

describe('PaymentsMonth', () => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const prev = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 1, 1));
  const prevMonth = `${prev.getUTCFullYear()}-${pad(prev.getUTCMonth() + 1)}`;

  it('requests the current month, shows the backend total and strikes voided rows', async () => {
    mockApiClient.get.mockResolvedValue({
      month: thisMonth,
      totalCents: 4500,
      payments: [buildPayment(), buildPayment({ id: 'p2', memberName: 'Voided Vi', amountCents: 3000, voidedAt: '2026-12-02T10:00:00.000Z' })],
    });
    render(<PaymentsMonth />);

    expect(await screen.findByTestId('payments-month-total')).toHaveTextContent('€45.00');
    expect(mockApiClient.get).toHaveBeenCalledWith(`/api/gyms/gym-abc/payments?month=${thisMonth}`);
    expect(isStruck(screen.getByText('Voided Vi'))).toBe(true);
    expect(isStruck(screen.getByText('Jane Doe'))).toBe(false);
    expect(screen.getAllByText('Unlimited · MB WAY · Dec 1, 2026')).toHaveLength(2);
  });

  it('refetches with the previous month and keeps Next disabled on the current one', async () => {
    mockApiClient.get.mockResolvedValue({ month: thisMonth, totalCents: 0, payments: [] });
    render(<PaymentsMonth />);
    await screen.findByTestId('payments-month-total');
    expect(screen.getByTestId('payments-month-next').props.accessibilityState?.disabled ?? screen.getByTestId('payments-month-next').props.disabled).toBeTruthy();

    fireEvent.press(screen.getByTestId('payments-month-prev'));

    await waitFor(() =>
      expect(mockApiClient.get).toHaveBeenCalledWith(`/api/gyms/gym-abc/payments?month=${prevMonth}`),
    );
    await waitFor(() => expect(screen.getByTestId('payments-month-next').props.accessibilityState?.disabled).toBeFalsy());
  });

  it('shows the empty line for a month without payments', async () => {
    mockApiClient.get.mockResolvedValue({ month: thisMonth, totalCents: 0, payments: [] });
    render(<PaymentsMonth />);

    expect(await screen.findByTestId('payments-month-empty')).toBeTruthy();
  });
});
