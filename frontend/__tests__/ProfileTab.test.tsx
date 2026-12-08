import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { ProfileTab } from '@/components/gym-settings/ProfileTab';
import { createMockApiClient } from '@/test-utils/mock-api-client';

// ─── Module mocks ─────────────────────────────────────────────────────────────

const mockApiClient = createMockApiClient();

jest.mock('@/utils/api-client', () => ({
  createApiClient: () => mockApiClient,
}));

const mockRefreshUserGyms = jest.fn();
jest.mock('@/hooks/useUserGyms', () => ({
  refreshUserGyms: () => mockRefreshUserGyms(),
}));

const mockPickAndUploadGymLogo = jest.fn();
const mockRemoveGymLogo = jest.fn();
jest.mock('@/utils/avatar-upload', () => ({
  pickAndUploadGymLogo: (...args: unknown[]) => mockPickAndUploadGymLogo(...args),
  removeGymLogo: (...args: unknown[]) => mockRemoveGymLogo(...args),
}));

// jsdom's window is 750px — under the 768px breakpoint — so an unpinned suite
// only ever renders the mobile register. SelectField renders a floating menu on
// desktop and a bottom sheet on mobile, so pin the register and run both.
let mockIsMobile = false;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({
    isMobile: mockIsMobile,
    isDesktop: !mockIsMobile,
    width: mockIsMobile ? 390 : 1280,
  }),
}));

// ─── Test data factories ──────────────────────────────────────────────────────

function buildProfile(
  overrides?: Partial<{
    timezone: string;
    listed: boolean;
    latitude: number | null;
    longitude: number | null;
    logoUrl: string | null;
  }>,
) {
  return {
    id: 'gym-abc',
    name: 'CrossFit Downtown',
    description: 'A community box',
    location: '123 Main St',
    timezone: overrides?.timezone ?? 'Europe/Lisbon',
    listed: overrides?.listed ?? false,
    latitude: overrides && 'latitude' in overrides ? overrides.latitude : null,
    longitude: overrides && 'longitude' in overrides ? overrides.longitude : null,
    logoUrl: overrides?.logoUrl ?? null,
    status: 'active',
    createdAt: '2026-01-15T10:00:00.000Z',
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function renderTab() {
  return render(<ProfileTab gymId="gym-abc" token="test-token" />);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe.each([
  ['desktop', false],
  ['mobile', true],
])('ProfileTab time zone (%s)', (_register, isMobile) => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile = isMobile;
  });

  it('renders the gym timezone and saves a change', async () => {
    // Arrange
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    mockApiClient.patch.mockResolvedValueOnce(buildProfile({ timezone: 'America/New_York' }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-timezone-select')).toBeTruthy());
    expect(screen.getByText('Lisbon (Europe/Lisbon)')).toBeTruthy();

    // Act
    fireEvent.press(screen.getByTestId('gym-timezone-select'));
    fireEvent.press(screen.getByText('New York (America/New_York)'));
    fireEvent.press(screen.getByText('Save Changes'));

    // Assert
    await waitFor(() => expect(mockApiClient.patch).toHaveBeenCalledTimes(1));
    expect(mockApiClient.patch).toHaveBeenCalledWith(
      '/api/gyms/gym-abc/profile',
      expect.objectContaining({ timezone: 'America/New_York' }),
    );
    // A saved name shows in the sidebar, which reads the gym list once.
    await waitFor(() => expect(mockRefreshUserGyms).toHaveBeenCalledTimes(1));
  });

  it('keeps Save Changes disabled until the timezone changes', async () => {
    // Arrange
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-timezone-select')).toBeTruthy());

    // Act: pressing Save on a clean form must not send anything.
    fireEvent.press(screen.getByText('Save Changes'));

    // Assert
    expect(mockApiClient.patch).not.toHaveBeenCalled();
  });

  it('offers a stored zone that is outside the curated list', async () => {
    // Arrange: Indian/Mauritius is not in COMMON_TIME_ZONES.
    mockApiClient.get.mockResolvedValueOnce(buildProfile({ timezone: 'Indian/Mauritius' }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-timezone-select')).toBeTruthy());

    // Assert: the trigger shows it...
    expect(screen.getByText('Indian/Mauritius')).toBeTruthy();

    // ...and it is a selectable row, so opening the picker cannot silently
    // discard the gym's real zone.
    fireEvent.press(screen.getByTestId('gym-timezone-select'));
    expect(screen.getAllByText('Indian/Mauritius')).toHaveLength(2);
  });
});

describe.each([
  ['desktop', false],
  ['mobile', true],
])('ProfileTab list in search (%s)', (_register, isMobile) => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile = isMobile;
  });

  it('shows the list-in-search switch, off when the gym is not listed', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    renderTab();
    await waitFor(() => expect(screen.getByText('List my box in search')).toBeTruthy());

    // Pressing Save on a clean form sends nothing, so "off" is the loaded state.
    fireEvent.press(screen.getByText('Save Changes'));
    expect(mockApiClient.patch).not.toHaveBeenCalled();
    expect(screen.getByTestId('gym-listed-off')).toBeTruthy();
  });

  it('turning it on and saving sends listed: true with the other fields', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    mockApiClient.patch.mockResolvedValueOnce(buildProfile({ listed: true }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-listed-on')).toBeTruthy());

    fireEvent.press(screen.getByTestId('gym-listed-on'));
    fireEvent.press(screen.getByText('Save Changes'));

    await waitFor(() => expect(mockApiClient.patch).toHaveBeenCalledTimes(1));
    expect(mockApiClient.patch).toHaveBeenCalledWith(
      '/api/gyms/gym-abc/profile',
      expect.objectContaining({ listed: true, name: 'CrossFit Downtown' }),
    );
  });

  it('the switch alone makes the form dirty, and saving syncs it back', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile({ listed: true }));
    mockApiClient.patch.mockResolvedValueOnce(buildProfile({ listed: false }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-listed-off')).toBeTruthy());

    fireEvent.press(screen.getByTestId('gym-listed-off'));
    fireEvent.press(screen.getByText('Save Changes'));

    await waitFor(() => expect(mockApiClient.patch).toHaveBeenCalledTimes(1));
    expect(mockApiClient.patch).toHaveBeenCalledWith(
      '/api/gyms/gym-abc/profile',
      expect.objectContaining({ listed: false }),
    );
  });

  describe('map pin notice', () => {
    const NOTICE = "We couldn't place this address on the map.";

    it('says so when a listed box has no pin', async () => {
      mockApiClient.get.mockResolvedValueOnce(buildProfile({ listed: true }));
      renderTab();

      await waitFor(() => expect(screen.getByText(NOTICE)).toBeTruthy());
    });

    it('says nothing when the box is pinned', async () => {
      mockApiClient.get.mockResolvedValueOnce(
        buildProfile({ listed: true, latitude: 38.7, longitude: -9.1 }),
      );
      renderTab();
      await waitFor(() => expect(screen.getByTestId('gym-listed-on')).toBeTruthy());

      expect(screen.queryByText(NOTICE)).toBeNull();
    });

    it('says nothing when the box is not listed', async () => {
      mockApiClient.get.mockResolvedValueOnce(buildProfile({ listed: false }));
      renderTab();
      await waitFor(() => expect(screen.getByTestId('gym-listed-off')).toBeTruthy());

      expect(screen.queryByText(NOTICE)).toBeNull();
    });

    it('appears after a save that could not place the address, and goes after one that could', async () => {
      mockApiClient.get.mockResolvedValueOnce(buildProfile({ listed: false }));
      mockApiClient.patch
        .mockResolvedValueOnce(buildProfile({ listed: true }))
        .mockResolvedValueOnce(
          buildProfile({ listed: true, latitude: 38.7, longitude: -9.1 }),
        );
      renderTab();
      await waitFor(() => expect(screen.getByTestId('gym-listed-on')).toBeTruthy());

      fireEvent.press(screen.getByTestId('gym-listed-on'));
      fireEvent.press(screen.getByText('Save Changes'));
      await waitFor(() => expect(screen.getByText(NOTICE)).toBeTruthy());

      fireEvent.changeText(screen.getByDisplayValue('123 Main St'), '9 Better St');
      fireEvent.press(screen.getByText('Save Changes'));
      await waitFor(() => expect(mockApiClient.patch).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByText(NOTICE)).toBeNull());
    });
  });
});

describe('ProfileTab box avatar', () => {
  const LOGO = 'https://img.example.test/gym-logos/gym-abc/a.jpg';

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile = false;
  });

  it('offers to add a photo and shows initials while the box has none', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    renderTab();

    await waitFor(() => expect(screen.getByTestId('gym-logo-change-btn')).toBeTruthy());
    expect(screen.getByText('Add photo')).toBeTruthy();
    expect(screen.getByText('CD')).toBeTruthy();
    expect(screen.queryByTestId('gym-logo-remove-btn')).toBeNull();
  });

  it('uploads through the gym endpoint and shows the new avatar', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    mockPickAndUploadGymLogo.mockResolvedValueOnce(buildProfile({ logoUrl: LOGO }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-logo-change-btn')).toBeTruthy());

    fireEvent.press(screen.getByTestId('gym-logo-change-btn'));

    await waitFor(() => expect(screen.getByTestId('avatar-image')).toBeTruthy());
    expect(mockRefreshUserGyms).toHaveBeenCalledTimes(1); // the sidebar re-reads the gym list
    expect(mockPickAndUploadGymLogo).toHaveBeenCalledWith(mockApiClient, 'gym-abc');
    expect(screen.getByTestId('avatar-image').props.source).toEqual({ uri: LOGO });
    expect(screen.getByText('Change photo')).toBeTruthy();
  });

  it('removes the avatar and falls back to initials', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile({ logoUrl: LOGO }));
    mockRemoveGymLogo.mockResolvedValueOnce(buildProfile());
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-logo-remove-btn')).toBeTruthy());

    fireEvent.press(screen.getByTestId('gym-logo-remove-btn'));

    await waitFor(() => expect(screen.queryByTestId('gym-logo-remove-btn')).toBeNull());
    expect(screen.queryByTestId('avatar-image')).toBeNull();
    expect(mockRemoveGymLogo).toHaveBeenCalledWith(mockApiClient, 'gym-abc');
    expect(mockRefreshUserGyms).toHaveBeenCalledTimes(1);
    expect(screen.getByText('CD')).toBeTruthy();
  });

  it('does not say "Uploading" while the avatar is being removed', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile({ logoUrl: LOGO }));
    let finish!: (p: unknown) => void;
    mockRemoveGymLogo.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-logo-remove-btn')).toBeTruthy());

    fireEvent.press(screen.getByTestId('gym-logo-remove-btn'));

    await waitFor(() => expect(screen.queryByTestId('gym-logo-remove-btn')).toBeNull());
    expect(screen.queryByText('Uploading…')).toBeNull();
    expect(screen.getByText('Change photo')).toBeTruthy();
    finish(buildProfile());
    await waitFor(() => expect(screen.getByText('Add photo')).toBeTruthy());
  });

  it('says "Uploading" while a new avatar is being sent', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    let finish!: (p: unknown) => void;
    mockPickAndUploadGymLogo.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-logo-change-btn')).toBeTruthy());

    fireEvent.press(screen.getByTestId('gym-logo-change-btn'));

    await waitFor(() => expect(screen.getByText('Uploading…')).toBeTruthy());
    finish(buildProfile({ logoUrl: LOGO }));
    await waitFor(() => expect(screen.getByText('Change photo')).toBeTruthy());
  });

  it('keeps the old avatar and says so when the upload fails', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile({ logoUrl: LOGO }));
    mockPickAndUploadGymLogo.mockRejectedValueOnce(new Error('boom'));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-logo-change-btn')).toBeTruthy());

    fireEvent.press(screen.getByTestId('gym-logo-change-btn'));

    await waitFor(() => expect(screen.getByTestId('gym-logo-error')).toBeTruthy());
    expect(screen.getByTestId('avatar-image').props.source).toEqual({ uri: LOGO });
    expect(mockRefreshUserGyms).not.toHaveBeenCalled(); // nothing changed, nothing to re-read
  });

  it('does not touch the unsaved form while the avatar changes', async () => {
    mockApiClient.get.mockResolvedValueOnce(buildProfile());
    mockPickAndUploadGymLogo.mockResolvedValueOnce(buildProfile({ logoUrl: LOGO }));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('gym-logo-change-btn')).toBeTruthy());
    fireEvent.changeText(screen.getByDisplayValue('CrossFit Downtown'), 'Renamed Box');

    fireEvent.press(screen.getByTestId('gym-logo-change-btn'));

    await waitFor(() => expect(screen.getByTestId('avatar-image')).toBeTruthy());
    expect(screen.getByDisplayValue('Renamed Box')).toBeTruthy();
    // The name edit is still unsaved, so the save button is still live.
    expect(screen.getByTestId('gym-profile-save-btn').props.accessibilityState?.disabled).not.toBe(true);
  });
});
