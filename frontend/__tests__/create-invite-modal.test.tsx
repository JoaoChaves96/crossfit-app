import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react-native';

const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({ get: mockGet, post: mockPost }),
}));

import { CreateInviteModal } from '@/components/CreateInviteModal';

const PLANS = {
  plans: [
    { id: 'plan-a', name: 'Unlimited', status: 'active' },
    { id: 'plan-old', name: 'Retired', status: 'archived' },
  ],
};

function renderModal(canPickPlan?: boolean) {
  render(
    <CreateInviteModal
      visible
      gymId="gym-1"
      token="t"
      canPickPlan={canPickPlan}
      onClose={jest.fn()}
      onSuccess={jest.fn()}
    />,
  );
}

describe('CreateInviteModal — plan picker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue(PLANS);
    mockPost.mockResolvedValue({ inviteToken: 'k', inviteLink: 'l', inviteeEmail: 'a@b.co', expiresAt: '', role: 'athlete', delivery: 'sent' });
  });

  it('shows active plans only, for an owner', async () => {
    renderModal(true);
    fireEvent.press(await screen.findByTestId('invite-plan-select'));
    expect(await screen.findByTestId('invite-plan-option-plan-a')).toBeTruthy();
    expect(screen.queryByTestId('invite-plan-option-plan-old')).toBeNull();
    expect(mockGet).toHaveBeenCalledWith('/api/gyms/gym-1/configuration/membership-plans');
  });

  it('sends membershipPlanId when a plan is chosen', async () => {
    renderModal(true);
    fireEvent.press(await screen.findByTestId('invite-plan-select'));
    fireEvent.press(await screen.findByTestId('invite-plan-option-plan-a'));
    fireEvent.changeText(screen.getByTestId('invite-email-input'), 'a@b.co');
    fireEvent.press(screen.getByTestId('invite-send-btn'));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        '/api/gyms/gym-1/invites',
        expect.objectContaining({ inviteeEmail: 'a@b.co', membershipPlanId: 'plan-a' }),
      ),
    );
  });

  it('omits membershipPlanId when "No plan" is left selected', async () => {
    renderModal(true);
    await screen.findByTestId('invite-plan-select');
    fireEvent.changeText(screen.getByTestId('invite-email-input'), 'a@b.co');
    fireEvent.press(screen.getByTestId('invite-send-btn'));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    expect(mockPost.mock.calls[0][1]).not.toHaveProperty('membershipPlanId');
  });

  it('shows no picker and never fetches plans when the caller is not the owner', async () => {
    renderModal(false);
    await screen.findByTestId('invite-email-input');
    expect(screen.queryByTestId('invite-plan-select')).toBeNull();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
