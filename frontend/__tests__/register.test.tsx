import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import RegisterScreen from '@/app/register';
import { AuthContext, AuthContextType } from '@/context/AuthContext';

let mockTags = [{ languageTag: 'pt-PT' }];
jest.mock('expo-localization', () => ({ getLocales: () => mockTags }));
const mockPost = jest.fn();
jest.mock('@/utils/api-client', () => ({
  ...jest.requireActual('@/utils/api-client'),
  createApiClient: () => ({ post: mockPost }),
}));

const AUTH: AuthContextType = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  login: jest.fn(() => Promise.resolve()),
  logout: jest.fn(),
};

it('sends the detected locale in the register body', async () => {
  mockPost.mockResolvedValue(undefined);
  const { getByTestId, getByText } = render(
    <AuthContext.Provider value={AUTH}>
      <RegisterScreen />
    </AuthContext.Provider>,
  );
  fireEvent.changeText(getByTestId('register-name-input'), 'Ana');
  fireEvent.changeText(getByTestId('register-email-input'), 'ana@example.com');
  fireEvent.changeText(getByTestId('register-password-input'), 'password123');
  fireEvent.press(getByText('Create Account'));
  await waitFor(() => expect(mockPost).toHaveBeenCalled());
  expect(mockPost).toHaveBeenCalledWith('/api/auth/register', {
    name: 'Ana',
    email: 'ana@example.com',
    password: 'password123',
    locale: 'pt-PT',
  });
});

describe('after registering', () => {
  const submit = async () => {
    const utils = render(
      <AuthContext.Provider value={AUTH}>
        <RegisterScreen />
      </AuthContext.Provider>,
    );
    fireEvent.changeText(utils.getByTestId('register-name-input'), 'Ana');
    fireEvent.changeText(utils.getByTestId('register-email-input'), 'ana@example.com');
    fireEvent.changeText(utils.getByTestId('register-password-input'), 'password123');
    fireEvent.press(utils.getByText('Create Account'));
    return utils;
  };

  beforeEach(() => {
    mockPost.mockReset();
    mockPost.mockResolvedValue(undefined);
    (AUTH.login as jest.Mock).mockClear();
    mockTags = [{ languageTag: 'en' }];
  });

  it('shows a check-your-inbox message with the address and does not log in', async () => {
    const { findByTestId, queryByTestId } = await submit();
    const msg = await findByTestId('register-check-inbox');
    expect(msg).toHaveTextContent(/ana@example\.com/);
    expect(queryByTestId('register-submit-btn')).toBeNull();
    expect(AUTH.login).not.toHaveBeenCalled();
  });

  it('resends the verification email on request', async () => {
    const { findByTestId } = await submit();
    fireEvent.press(await findByTestId('resend-verification-btn'));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/api/auth/resend-verification', {
        email: 'ana@example.com',
      }),
    );
    expect(await findByTestId('resend-verification-sent')).toBeTruthy();
  });
});
