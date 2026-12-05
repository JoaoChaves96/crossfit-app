import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  useLocalSearchParams: () => ({ token: 'verify-token-abc' }),
}));

const mockPost = jest.fn();
jest.mock('@/utils/api-client', () => {
  class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return { ApiError, createApiClient: () => ({ post: mockPost }) };
});

const mockLogin = jest.fn();
const mockRouteForRole = jest.fn();
jest.mock('@/utils/routeForRole', () => ({
  routeForRole: (...args: unknown[]) => mockRouteForRole(...args),
}));

import { AuthContext } from '@/context/AuthContext';
import VerifyEmailScreen from '@/app/verify-email/[token]';

function renderScreen() {
  return render(
    <AuthContext.Provider
      value={
        {
          token: null,
          user: null,
          isAuthenticated: false,
          isLoading: false,
          login: mockLogin,
          logout: jest.fn(),
        } as never
      }>
      <VerifyEmailScreen />
    </AuthContext.Provider>,
  );
}

describe('VerifyEmailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('posts the route token once, signs the user in and routes on', async () => {
    mockPost.mockResolvedValue({ accessToken: 'a.b.c' });
    renderScreen();

    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('a.b.c'));
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/api/auth/verify-email', {
      token: 'verify-token-abc',
    });
    expect(mockRouteForRole).toHaveBeenCalled();
  });

  it('shows the invalid state and a way to log in when the link is refused', async () => {
    const { ApiError } = jest.requireMock('@/utils/api-client');
    mockPost.mockRejectedValue(new ApiError(400, 'no longer valid'));
    renderScreen();

    expect(await screen.findByTestId('verify-invalid-message')).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('verify-go-to-login'));
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });
});
