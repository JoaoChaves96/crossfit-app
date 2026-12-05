import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';

const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));

const mockPost = jest.fn();
jest.mock('@/utils/api-client', () => {
  class ApiError extends Error {
    status: number;
    detail: string;
    constructor(status: number, detail: string) {
      super('user message');
      this.status = status;
      this.detail = detail;
    }
  }
  return { ApiError, createApiClient: () => ({ post: mockPost }) };
});

import LoginScreen from '@/app/login';
import { AuthContext } from '@/context/AuthContext';
import { GymContext } from '@/context/GymContext';

const auth = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  login: jest.fn(),
  logout: jest.fn(),
};
const gym = { setCurrentGymId: jest.fn() };

function renderLogin() {
  render(
    <AuthContext.Provider value={auth as never}>
      <GymContext.Provider value={gym as never}>
        <LoginScreen />
      </GymContext.Provider>
    </AuthContext.Provider>,
  );
  fireEvent.changeText(screen.getByTestId('login-email-input'), 'ana@example.com');
  fireEvent.changeText(screen.getByTestId('login-password-input'), 'password123');
  fireEvent.press(screen.getByTestId('login-submit-btn'));
}

describe('LoginScreen with an unverified account', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
  });

  it('shows the verify notice and a resend action on 403 EMAIL_NOT_VERIFIED', async () => {
    const { ApiError } = jest.requireMock('@/utils/api-client');
    mockPost.mockRejectedValueOnce(
      new ApiError(403, '{"code":"EMAIL_NOT_VERIFIED","message":"Email not verified"}'),
    );
    renderLogin();

    expect(await screen.findByTestId('login-not-verified')).toBeTruthy();
    mockPost.mockResolvedValueOnce(undefined);
    fireEvent.press(screen.getByTestId('resend-verification-btn'));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/api/auth/resend-verification', {
        email: 'ana@example.com',
      }),
    );
  });

  it('keeps the wrong-credentials message for a plain 401', async () => {
    const { ApiError } = jest.requireMock('@/utils/api-client');
    mockPost.mockRejectedValueOnce(new ApiError(401, '{}'));
    renderLogin();

    expect(await screen.findByText(/Wrong email or password/i)).toBeTruthy();
    expect(screen.queryByTestId('login-not-verified')).toBeNull();
  });

  it('from an invite link: prefills the invited email and returns to the invite after login', async () => {
    mockParams = { inviteToken: 'tok-1', email: 'dana@example.com' };
    mockPost.mockResolvedValueOnce({ accessToken: 'a.b.c' });
    render(
      <AuthContext.Provider value={auth as never}>
        <GymContext.Provider value={gym as never}>
          <LoginScreen />
        </GymContext.Provider>
      </AuthContext.Provider>,
    );
    expect(screen.getByTestId('login-email-input').props.value).toBe('dana@example.com');
    fireEvent.changeText(screen.getByTestId('login-password-input'), 'password123');
    fireEvent.press(screen.getByTestId('login-submit-btn'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/invite/tok-1'));
    expect(mockReplace).not.toHaveBeenCalledWith(expect.stringMatching(/schedule|dashboard|tabs/));
  });
});
