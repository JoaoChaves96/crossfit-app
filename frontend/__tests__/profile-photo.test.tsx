/**
 * Profile photo on the Profile screen: add, replace, remove.
 * The picker/upload pipeline is covered by avatar-upload.test.ts; here the
 * screen's job is to call it, show the result and surface a failure.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import ProfileScreen from '@/app/(tabs)/profile';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { createMockApiClient } from '@/test-utils/mock-api-client';

jest.mock('@/utils/api-client', () => ({ createApiClient: jest.fn() }));
jest.mock('@/hooks/useResponsiveLayout', () => ({ useResponsiveLayout: () => ({ isDesktop: false }) }));
jest.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    loading: false,
    refresh: jest.fn(() => Promise.resolve()),
    markAsRead: jest.fn(() => Promise.resolve()),
    markAllAsRead: jest.fn(() => Promise.resolve()),
  }),
}));
jest.mock('@/utils/avatar-upload', () => ({
  pickAndUploadAvatar: jest.fn(),
  removeAvatar: jest.fn(),
}));

import { createApiClient } from '@/utils/api-client';
import { pickAndUploadAvatar, removeAvatar } from '@/utils/avatar-upload';

const PHOTO = 'https://img.example.test/avatars/u/a.jpg';

function profile(avatarUrl: string | null) {
  return {
    id: 'user-1',
    name: 'John Doe',
    avatarUrl,
    email: 'john@example.com',
    createdAt: '2024-01-15T00:00:00.000Z',
    notificationPreferences: {
      booking_confirmations: true,
      waitlist_updates: true,
      class_changes: true,
      class_reminders: true,
    },
  };
}

const AUTH: AuthContextType = {
  user: { id: 'user-1', email: 'john@example.com', role: 'athlete', gymId: 'gym-1' },
  token: 'test-token',
  isAuthenticated: true,
  isLoading: false,
  login: jest.fn(),
  logout: jest.fn(),
};

function renderScreen(initial: ReturnType<typeof profile>) {
  const api = createMockApiClient();
  api.get.mockResolvedValueOnce(initial);
  (createApiClient as jest.Mock).mockReturnValue(api);
  render(
    <AuthContext.Provider value={AUTH}>
      <ProfileScreen />
    </AuthContext.Provider>,
  );
}

beforeEach(() => jest.clearAllMocks());

describe('Profile photo', () => {
  it('offers "Add photo" and no remove when there is none', async () => {
    renderScreen(profile(null));
    await waitFor(() => expect(screen.getByText('Add photo')).toBeTruthy());
    expect(screen.queryByTestId('profile-remove-photo-btn')).toBeNull();
  });

  it('shows the uploaded photo after picking one', async () => {
    (pickAndUploadAvatar as jest.Mock).mockResolvedValue(profile(PHOTO));
    renderScreen(profile(null));
    await waitFor(() => screen.getByTestId('profile-change-photo-btn'));

    fireEvent.press(screen.getByTestId('profile-change-photo-btn'));

    await waitFor(() => expect(screen.getByTestId('avatar-image')).toBeTruthy());
    expect(screen.getByText('Change photo')).toBeTruthy();
  });

  it('keeps the current state when the user backs out of the picker', async () => {
    (pickAndUploadAvatar as jest.Mock).mockResolvedValue(null);
    renderScreen(profile(null));
    await waitFor(() => screen.getByTestId('profile-change-photo-btn'));

    fireEvent.press(screen.getByTestId('profile-change-photo-btn'));

    await waitFor(() => expect(pickAndUploadAvatar).toHaveBeenCalled());
    expect(screen.queryByTestId('avatar-image')).toBeNull();
    expect(screen.queryByTestId('profile-photo-error')).toBeNull();
  });

  it('says so when the upload fails and keeps the old photo', async () => {
    (pickAndUploadAvatar as jest.Mock).mockRejectedValue(new Error('boom'));
    renderScreen(profile(PHOTO));
    await waitFor(() => screen.getByTestId('profile-change-photo-btn'));

    fireEvent.press(screen.getByTestId('profile-change-photo-btn'));

    await waitFor(() => expect(screen.getByTestId('profile-photo-error')).toBeTruthy());
    expect(screen.getByTestId('avatar-image')).toBeTruthy();
  });

  it('removes the photo', async () => {
    (removeAvatar as jest.Mock).mockResolvedValue(profile(null));
    renderScreen(profile(PHOTO));
    await waitFor(() => screen.getByTestId('profile-remove-photo-btn'));

    fireEvent.press(screen.getByTestId('profile-remove-photo-btn'));

    await waitFor(() => expect(removeAvatar).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId('avatar-image')).toBeNull());
    expect(screen.getByText('Add photo')).toBeTruthy();
  });
});
