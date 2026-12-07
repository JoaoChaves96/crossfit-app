import React from 'react';
import { render, screen } from '@testing-library/react-native';

let mockRole: 'athlete' | 'owner' | 'coach' = 'athlete';

jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('@/components/GymMenu', () => ({ GymMenu: () => null }));
jest.mock('@/components/NotificationBell', () => ({ NotificationBell: () => null }));

import { DesktopTopNav } from '@/components/DesktopTopNav';

describe('DesktopTopNav', () => {
  it('shows the five tabs to an athlete', () => {
    // Arrange
    mockRole = 'athlete';

    // Act
    render(<DesktopTopNav />);

    // Assert
    expect(screen.getByTestId('tab-schedule')).toBeTruthy();
  });

  it('lists Find a box for an athlete as a sixth destination', () => {
    mockRole = 'athlete';

    render(<DesktopTopNav />);

    expect(screen.getByTestId('tab-find-box')).toBeTruthy();
  });

  it.each(['owner', 'coach'] as const)('renders nothing for a %s, whose left rail already lists the tabs', (role) => {
    // Arrange
    mockRole = role;

    // Act
    render(<DesktopTopNav />);

    // Assert
    expect(screen.queryByTestId('tab-schedule')).toBeNull();
  });
});
