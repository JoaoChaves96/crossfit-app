import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';

const mockGet = jest.fn();
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({ get: mockGet }),
}));
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ token: 't' }) }));
jest.mock('@/hooks/useGym', () => ({
  useGym: () => ({ currentGymId: 'gym-a', switchGym: jest.fn() }),
}));

import { GymSuspendedBanner } from '@/components/GymSuspendedBanner';

const gyms = (status: string) => ({
  gyms: [{ gymId: 'gym-a', gymName: 'Box A', role: 'athlete', status }],
});

describe('GymSuspendedBanner', () => {
  beforeEach(() => mockGet.mockReset());

  it('shows when the current gym is suspended', async () => {
    mockGet.mockResolvedValue(gyms('suspended'));
    render(<GymSuspendedBanner />);
    expect(await screen.findByTestId('gym-suspended-banner')).toBeTruthy();
    expect(screen.getByText(/nothing can be changed/)).toBeTruthy();
  });

  it('stays hidden for an active gym', async () => {
    mockGet.mockResolvedValue(gyms('active'));
    render(<GymSuspendedBanner />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    expect(screen.queryByTestId('gym-suspended-banner')).toBeNull();
  });

  it('ignores a suspended gym that is not the current one', async () => {
    mockGet.mockResolvedValue({
      gyms: [
        { gymId: 'gym-a', gymName: 'Box A', role: 'athlete', status: 'active' },
        { gymId: 'gym-b', gymName: 'Box B', role: 'athlete', status: 'suspended' },
      ],
    });
    render(<GymSuspendedBanner />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    expect(screen.queryByTestId('gym-suspended-banner')).toBeNull();
  });
});
