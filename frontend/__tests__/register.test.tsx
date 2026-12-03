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
  mockPost.mockResolvedValue({ accessToken: 'x' });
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
