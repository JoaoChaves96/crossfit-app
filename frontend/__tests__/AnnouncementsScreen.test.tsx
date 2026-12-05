import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react-native';

// jsdom is 750px wide, so an unpinned suite would silently test the mobile
// register only. Pin it explicitly.
let mockIsMobile = false;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({
    isMobile: mockIsMobile,
    isDesktop: !mockIsMobile,
    width: mockIsMobile ? 390 : 1280,
  }),
}));

const mockPost = jest.fn();
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({ post: mockPost }),
}));

let mockRole = 'owner';
jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ token: 'test-token', user: { id: 'u1', role: mockRole } }),
}));
jest.mock('@/hooks/useGym', () => ({ useGym: () => ({ currentGymId: 'gym-1' }) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

// The confirm is a window.confirm on web and Alert.alert on native; here it is
// a spy whose answer each test chooses.
let mockConfirmAnswer: 'confirm' | 'cancel' = 'confirm';
const mockShowConfirm = jest.fn();
const mockShowError = jest.fn();
jest.mock('@/utils/alert', () => ({
  showConfirm: (
    title: string,
    message: string,
    buttons: { text: string; style?: string; onPress: () => void }[],
  ) => {
    mockShowConfirm(title, message);
    const pick = buttons.find((b) =>
      mockConfirmAnswer === 'cancel' ? b.style === 'cancel' : b.style !== 'cancel',
    );
    pick?.onPress();
  },
  showError: (...args: unknown[]) => mockShowError(...args),
}));

import AnnouncementsScreen from '@/app/announcements';

function type(text: string) {
  fireEvent.changeText(screen.getByTestId('announcement-input'), text);
}

describe('AnnouncementsScreen', () => {
  beforeEach(() => {
    mockIsMobile = false;
    mockRole = 'owner';
    mockConfirmAnswer = 'confirm';
    [mockPost, mockShowConfirm, mockShowError].forEach((fn) => fn.mockReset());
  });

  it('keeps Send disabled for empty or whitespace-only text', () => {
    render(<AnnouncementsScreen />);
    fireEvent.press(screen.getByTestId('announcement-send-btn'));
    type('   \n ');
    fireEvent.press(screen.getByTestId('announcement-send-btn'));

    expect(mockShowConfirm).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows a live character count and caps the field at 1000', () => {
    render(<AnnouncementsScreen />);
    expect(screen.getByTestId('announcement-count').props.children).toBeTruthy();
    expect(screen.getByText('0/1000')).toBeTruthy();

    type('Benches are out');
    expect(screen.getByText('15/1000')).toBeTruthy();
    expect(screen.getByTestId('announcement-input').props.maxLength).toBe(1000);
  });

  it('asks before sending, then posts the trimmed text and clears the field', async () => {
    mockPost.mockResolvedValue({ recipientCount: 3 });
    render(<AnnouncementsScreen />);

    type('  Benches are out on Friday at noon.  ');
    fireEvent.press(screen.getByTestId('announcement-send-btn'));

    expect(mockShowConfirm).toHaveBeenCalledTimes(1);
    expect(mockShowConfirm.mock.calls[0][1]).toMatch(/all members/i);
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/api/gyms/gym-1/announcements', {
        message: 'Benches are out on Friday at noon.',
      }),
    );
    await waitFor(() => expect(screen.getByText('Sent to 3 people')).toBeTruthy());
    expect(screen.getByTestId('announcement-input').props.value).toBe('');
  });

  it('sends nothing when the owner cancels the confirm', async () => {
    mockConfirmAnswer = 'cancel';
    render(<AnnouncementsScreen />);

    type('Benches are out');
    fireEvent.press(screen.getByTestId('announcement-send-btn'));

    expect(mockShowConfirm).toHaveBeenCalledTimes(1);
    expect(mockPost).not.toHaveBeenCalled();
    expect(screen.getByTestId('announcement-input').props.value).toBe('Benches are out');
  });

  it('keeps the text and reports the error when the post fails', async () => {
    mockPost.mockRejectedValue(new Error('boom'));
    render(<AnnouncementsScreen />);

    type('Benches are out');
    fireEvent.press(screen.getByTestId('announcement-send-btn'));

    await waitFor(() => expect(mockShowError).toHaveBeenCalled());
    expect(screen.getByTestId('announcement-input').props.value).toBe('Benches are out');
    expect(screen.queryByText(/^Sent to/)).toBeNull();
  });

  it('renders on mobile too', () => {
    mockIsMobile = true;
    render(<AnnouncementsScreen />);
    expect(screen.getByTestId('announcement-input')).toBeTruthy();
    expect(screen.getByTestId('nav-button-open-drawer')).toBeTruthy();
  });

  it.each(['athlete', 'coach'])('denies a %s', (role) => {
    mockRole = role;
    render(<AnnouncementsScreen />);
    expect(screen.queryByTestId('announcement-input')).toBeNull();
    expect(screen.getByText(/gym owners only/i)).toBeTruthy();
  });
});
