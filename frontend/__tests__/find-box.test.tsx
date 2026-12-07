import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// jsdom is 750px wide, so an unpinned suite would silently test the mobile
// register only. Pin it and run both.
let mockIsMobile = false;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({
    isMobile: mockIsMobile,
    isDesktop: !mockIsMobile,
    width: mockIsMobile ? 390 : 1280,
  }),
}));

const mockGet = jest.fn();
jest.mock('@/utils/api-client', () => ({
  createApiClient: () => ({ get: mockGet }),
}));
let mockRole = 'athlete';
jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ token: 'test-token', user: { id: 'u1', role: mockRole } }),
}));
let mockGymId: string | null = 'gym-1';
jest.mock('@/hooks/useGym', () => ({ useGym: () => ({ currentGymId: mockGymId }) }));
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockCanGoBack = true;
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: mockBack,
    replace: mockReplace,
    canGoBack: () => mockCanGoBack,
  }),
}));

// The shell pieces are shared components with their own suites; here only the
// choice of shell per role and register is under test.
jest.mock('@/components/AppSidebar', () => {
  const { View } = jest.requireActual('react-native');
  return { DesktopNav: ({ activeItem }: { activeItem: string }) => <View testID={`rail-${activeItem}`} /> };
});
jest.mock('@/components/DesktopTopNav', () => {
  const { View } = jest.requireActual('react-native');
  return { DesktopTopNav: () => <View testID="top-bar" /> };
});
jest.mock('@/components/MobileHeader', () => {
  const { View } = jest.requireActual('react-native');
  return { MobileHeader: ({ activeItem }: { activeItem: string }) => <View testID={`mobile-header-${activeItem}`} /> };
});
jest.mock('@/components/MobileTabBar', () => {
  const { View } = jest.requireActual('react-native');
  return { MobileTabBar: () => <View testID="mobile-tab-bar" /> };
});

import FindBoxScreen from '@/app/find-box';

const BOX = {
  id: 'g1',
  name: 'CrossFit Downtown',
  description: 'A community box',
  location: 'Lisboa',
  logoUrl: null,
};

async function typeAndWait(text: string) {
  fireEvent.changeText(screen.getByTestId('find-box-input'), text);
  await act(async () => {
    jest.advanceTimersByTime(350);
  });
}

describe.each([
  ['desktop', false],
  ['mobile', true],
])('FindBoxScreen (%s)', (_register, isMobile) => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockIsMobile = isMobile;
    mockRole = 'athlete';
    mockGymId = 'gym-1';
    mockCanGoBack = true;
    [mockGet, mockBack, mockReplace].forEach((fn) => fn.mockReset());
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives the search field an accessible name, not only a placeholder', () => {
    render(<FindBoxScreen />);
    expect(screen.getByLabelText('Box name or place')).toBeTruthy();
  });

  it('shows the hint and makes no request under 2 letters', async () => {
    render(<FindBoxScreen />);
    expect(screen.getByText('Type at least 2 letters.')).toBeTruthy();

    await typeAndWait('a');
    await typeAndWait('  a ');

    expect(mockGet).not.toHaveBeenCalled();
  });

  it('searches after the debounce and shows name, location and the ask-to-be-added line', async () => {
    mockGet.mockResolvedValueOnce([BOX]);
    render(<FindBoxScreen />);

    fireEvent.changeText(screen.getByTestId('find-box-input'), 'down');
    expect(mockGet).not.toHaveBeenCalled(); // not before the debounce
    await act(async () => {
      jest.advanceTimersByTime(350);
    });

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/api/gyms/search?q=down');
    expect(screen.getByText('CrossFit Downtown')).toBeTruthy();
    expect(screen.getByText('Lisboa')).toBeTruthy();
    expect(screen.getByText('Ask this box to add you with your email.')).toBeTruthy();
  });

  it('sends the trimmed, URL-encoded query', async () => {
    mockGet.mockResolvedValueOnce([]);
    render(<FindBoxScreen />);

    await typeAndWait('  box & gym ');

    expect(mockGet).toHaveBeenCalledWith('/api/gyms/search?q=box%20%26%20gym');
  });

  it('a reply for an older query never overwrites a newer one', async () => {
    let resolveFirst!: (v: unknown) => void;
    mockGet
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce([{ ...BOX, id: 'g2', name: 'Newer Box' }]);
    render(<FindBoxScreen />);

    await typeAndWait('old');
    await typeAndWait('newer');
    await act(async () => {
      resolveFirst([{ ...BOX, id: 'g1', name: 'Older Box' }]);
    });

    expect(screen.getByText('Newer Box')).toBeTruthy();
    expect(screen.queryByText('Older Box')).toBeNull();
  });

  it('shows the empty copy for an empty result', async () => {
    mockGet.mockResolvedValueOnce([]);
    render(<FindBoxScreen />);

    await typeAndWait('nothing');

    expect(
      screen.getByText('No boxes found. Boxes only appear here when their owner lists them.'),
    ).toBeTruthy();
  });

  it('shows the failed copy when the request rejects', async () => {
    mockGet.mockRejectedValueOnce(new Error('boom'));
    render(<FindBoxScreen />);

    await typeAndWait('down');

    expect(screen.getByText("We couldn't search right now. Try again.")).toBeTruthy();
  });

  it('renders a gym with a null description and a null logo', async () => {
    mockGet.mockResolvedValueOnce([{ ...BOX, description: null, logoUrl: null }]);
    render(<FindBoxScreen />);

    await typeAndWait('down');

    expect(screen.getByText('CrossFit Downtown')).toBeTruthy();
    expect(screen.queryByText('A community box')).toBeNull();
  });

  it('clearing the field clears results and shows the hint again', async () => {
    mockGet.mockResolvedValueOnce([BOX]);
    render(<FindBoxScreen />);
    await typeAndWait('down');
    expect(screen.getByText('CrossFit Downtown')).toBeTruthy();

    await typeAndWait('');

    expect(screen.queryByText('CrossFit Downtown')).toBeNull();
    expect(screen.getByText('Type at least 2 letters.')).toBeTruthy();
  });
});

describe('FindBoxScreen shell', () => {
  beforeEach(() => {
    mockRole = 'athlete';
    mockGymId = 'gym-1';
    mockCanGoBack = true;
    [mockGet, mockBack, mockReplace].forEach((fn) => fn.mockReset());
  });

  it('desktop athlete gets the top bar and no back button', () => {
    mockIsMobile = false;
    render(<FindBoxScreen />);

    expect(screen.getByTestId('top-bar')).toBeTruthy();
    expect(screen.queryByTestId('rail-find-box')).toBeNull();
    expect(screen.queryByTestId('find-box-back-btn')).toBeNull();
  });

  it.each(['owner', 'coach'])('desktop %s gets the left rail with Find a box active', (role) => {
    mockIsMobile = false;
    mockRole = role;
    render(<FindBoxScreen />);

    expect(screen.getByTestId('rail-find-box')).toBeTruthy();
    expect(screen.queryByTestId('top-bar')).toBeNull();
    expect(screen.queryByTestId('find-box-back-btn')).toBeNull();
  });

  it.each(['athlete', 'owner'])('mobile %s gets the app header and tab bar', (role) => {
    mockIsMobile = true;
    mockRole = role;
    render(<FindBoxScreen />);

    expect(screen.getByTestId('mobile-header-find-box')).toBeTruthy();
    expect(screen.getByTestId('mobile-tab-bar')).toBeTruthy();
    expect(screen.queryByTestId('find-box-back-btn')).toBeNull();
  });

  it.each([false, true])('a person with no gym gets a plain header with a back icon (mobile: %s)', (mobile) => {
    mockIsMobile = mobile;
    mockGymId = null;
    render(<FindBoxScreen />);

    expect(screen.queryByTestId('top-bar')).toBeNull();
    expect(screen.queryByTestId('rail-find-box')).toBeNull();
    expect(screen.queryByTestId('mobile-header-find-box')).toBeNull();
    fireEvent.press(screen.getByTestId('find-box-back-btn'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('back goes home when there is no history to go back to', () => {
    mockIsMobile = true;
    mockGymId = null;
    mockCanGoBack = false;
    render(<FindBoxScreen />);

    fireEvent.press(screen.getByTestId('find-box-back-btn'));

    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});
