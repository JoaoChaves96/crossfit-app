import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SessionGate } from '@/components/SessionGate';
import { AuthContext } from '@/context/AuthContext';
import { GymContext } from '@/context/GymContext';

function renderGate(authLoading: boolean, gymLoading: boolean) {
  return render(
    <AuthContext.Provider value={{ isLoading: authLoading } as never}>
      <GymContext.Provider value={{ isLoading: gymLoading } as never}>
        <SessionGate />
      </GymContext.Provider>
    </AuthContext.Provider>,
  );
}

describe('SessionGate', () => {
  it('covers the app while auth is loading', () => {
    renderGate(true, false);
    expect(screen.getByTestId('session-gate')).toBeTruthy();
  });

  it('covers the app while the gym is loading', () => {
    renderGate(false, true);
    expect(screen.getByTestId('session-gate')).toBeTruthy();
  });

  it('renders nothing once both have loaded', () => {
    renderGate(false, false);
    expect(screen.queryByTestId('session-gate')).toBeNull();
  });
});
