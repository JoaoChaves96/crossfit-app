import React from 'react';
import { screen, waitFor, fireEvent } from '@testing-library/react-native';
import { renderWithLocale } from '@/test-utils/renderWithLocale';
import LoginScreen from '@/app/login';
import InviteAcceptanceScreen from '@/app/invite/[inviteToken]';
import NoGymScreen from '@/app/no-gym';

const mockGet = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({ inviteToken: 'tok-abc' }),
}));
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({ get: mockGet, post: jest.fn() }),
  ApiError: class ApiError extends Error {},
}));

import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { GymContext, GymContextType } from '@/context/GymContext';

const auth: AuthContextType = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  login: jest.fn(),
  logout: jest.fn(),
};
const gym: GymContextType = {
  currentGymId: null,
  isLoading: false,
  setCurrentGymId: jest.fn(),
  switchGym: jest.fn(),
};
const wrap = (ui: React.ReactElement) => (
  <AuthContext.Provider value={auth}>
    <GymContext.Provider value={gym}>{ui}</GymContext.Provider>
  </AuthContext.Provider>
);

describe('auth and onboarding in pt-PT', () => {
  it('renders the login screen and its validation error in Portuguese', () => {
    renderWithLocale(wrap(<LoginScreen />), 'pt-PT');
    expect(screen.getByText('Iniciar sessão', { exact: true })).toBeTruthy();
    fireEvent.press(screen.getByTestId('login-submit-btn'));
    expect(screen.getByText('Introduz o teu email e a palavra-passe.')).toBeTruthy();
  });

  it('interpolates the gym name on the invite screen', async () => {
    mockGet.mockResolvedValue({
      gymId: 'g',
      gymName: 'Box One',
      gymLocation: 'Lisbon',
      inviteeEmail: 'a@b.pt',
      inviterName: 'Olivia',
      inviterRole: 'owner',
      expiresAt: '2026-08-20T00:00:00.000Z',
      status: 'pending',
      role: 'athlete',
    });
    renderWithLocale(wrap(<InviteAcceptanceScreen />), 'pt-PT');
    await waitFor(() => expect(screen.getByText('Entrar em Box One no BoxOps')).toBeTruthy());
  });

  it('renders the no-gym screen in Portuguese', () => {
    renderWithLocale(wrap(<NoGymScreen />), 'pt-PT');
    expect(screen.getByText('Configurar o meu ginásio')).toBeTruthy();
  });
});
