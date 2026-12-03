import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import ProfileScreen from '@/app/(tabs)/profile';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { LocaleProvider } from '@/context/LocaleContext';
import { setActiveLocale } from '@/i18n';
import { createMockApiClient } from '@/test-utils/mock-api-client';

jest.mock('@/utils/api-client', () => ({ createApiClient: jest.fn() }));
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isDesktop: false, isMobile: true }),
}));
jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    notifications: [], unreadCount: 0, loading: false,
    refresh: jest.fn(), markAsRead: jest.fn(), markAllAsRead: jest.fn(),
  }),
}));
import { createApiClient } from '@/utils/api-client';

const AUTH: AuthContextType = {
  user: { id: 'u', email: 'j@e.com', role: 'athlete', gymId: 'g' },
  token: 't', isAuthenticated: true, isLoading: false, login: jest.fn(), logout: jest.fn(),
};
const PROFILE = {
  id: 'u', name: 'John', avatarUrl: null, email: 'j@e.com', locale: 'en',
  createdAt: '2024-01-15T00:00:00.000Z',
  notificationPreferences: { booking_confirmations: true, waitlist_updates: true, class_changes: true, class_reminders: true },
};

afterEach(() => setActiveLocale('en'));

it('lists the enabled languages and switching to Português updates the text and PATCHes', async () => {
  const api = createMockApiClient();
  api.get.mockResolvedValue(PROFILE);
  api.patch.mockResolvedValue({});
  (createApiClient as jest.Mock).mockReturnValue(api);
  render(
    <AuthContext.Provider value={AUTH}>
      <LocaleProvider>
        <ProfileScreen />
      </LocaleProvider>
    </AuthContext.Provider>,
  );
  await waitFor(() => screen.getByTestId('profile-language-select'));
  expect(screen.getByText('Language')).toBeTruthy();

  fireEvent.press(screen.getByTestId('profile-language-select'));
  expect(screen.getByTestId('profile-language-option-en')).toBeTruthy();
  fireEvent.press(screen.getByTestId('profile-language-option-pt-PT'));

  await waitFor(() => expect(screen.getByText('Idioma')).toBeTruthy());
  expect(api.patch).toHaveBeenCalledWith('/api/me', { locale: 'pt-PT' });
});
