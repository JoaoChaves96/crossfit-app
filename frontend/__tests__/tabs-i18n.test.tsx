import React from 'react';
import { screen, waitFor, fireEvent } from '@testing-library/react-native';
import { renderWithLocale } from '@/test-utils/renderWithLocale';
import { setActiveLocale } from '@/i18n';
import ProfileScreen from '@/app/(tabs)/profile';
import { AppSidebar } from '@/components/AppSidebar';
import { GymSuspendedBanner } from '@/components/GymSuspendedBanner';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { createMockApiClient } from '@/test-utils/mock-api-client';

jest.mock('@/utils/api-client', () => ({
  createApiClient: jest.fn(),
  ApiError: class ApiError extends Error {},
}));
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isDesktop: false, isMobile: true }),
}));
jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({ unreadCount: 0 }),
}));
jest.mock('@/hooks/useUserGyms', () => ({
  useUserGyms: () => ({
    gyms: [{ gymId: 'g', gymName: 'Box', status: 'suspended' }],
    currentGymId: 'g', currentGymName: 'Box', canSwitch: false, error: null, select: jest.fn(),
  }),
}));
import { createApiClient } from '@/utils/api-client';

const AUTH: AuthContextType = {
  user: { id: 'u', email: 'j@e.com', role: 'athlete', gymId: 'g' },
  token: 't', isAuthenticated: true, isLoading: false, login: jest.fn(), logout: jest.fn(),
};
const PROFILE = {
  id: 'u', name: 'John', avatarUrl: null, email: 'j@e.com', locale: 'pt-PT',
  createdAt: '2024-01-15T00:00:00.000Z',
  notificationPreferences: { booking_confirmations: true, waitlist_updates: true, class_changes: true, class_reminders: true },
};

afterEach(() => setActiveLocale('en'));

it('renders the profile screen in pt-PT, interpolating the member-since date and keeping the name', async () => {
  const api = createMockApiClient();
  api.get.mockResolvedValue(PROFILE);
  (createApiClient as jest.Mock).mockReturnValue(api);
  renderWithLocale(
    <AuthContext.Provider value={AUTH}><ProfileScreen /></AuthContext.Provider>,
    'pt-PT',
  );
  await waitFor(() => screen.getByTestId('profile-language-select'));
  expect(screen.getByText('Membro desde janeiro de 2024')).toBeTruthy();
  expect(screen.getByText('SEGURANÇA')).toBeTruthy();
  expect(screen.getByText('Terminar sessão')).toBeTruthy();
  expect(screen.getAllByText('John').length).toBeGreaterThan(0);
  fireEvent.press(screen.getByTestId('change-password-open-btn'));
  expect(screen.getByText('Atualizar palavra-passe')).toBeTruthy();
});

it('renders owner navigation in pt-PT', () => {
  renderWithLocale(<AuthContext.Provider value={AUTH}><AppSidebar role="owner" activeItem="schedule" /></AuthContext.Provider>, 'pt-PT');
  expect(screen.getByText('Treinadores')).toBeTruthy();
  expect(screen.getByText('Terminar sessão')).toBeTruthy();
});

it('renders coach navigation in pt-PT', () => {
  renderWithLocale(<AuthContext.Provider value={AUTH}><AppSidebar role="coach" activeItem="schedule" /></AuthContext.Provider>, 'pt-PT');
  expect(screen.getByText('As minhas aulas')).toBeTruthy();
});

it('renders the suspended banner in pt-PT', () => {
  renderWithLocale(<GymSuspendedBanner />, 'pt-PT');
  expect(screen.getByText(/Este ginásio está suspenso/)).toBeTruthy();
});
