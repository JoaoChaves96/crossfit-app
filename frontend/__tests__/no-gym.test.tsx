import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

import NoGymScreen from '@/app/no-gym';

describe('NoGymScreen', () => {
  beforeEach(() => mockPush.mockReset());

  it('offers Find a box and opens the search screen', () => {
    render(<NoGymScreen />);

    fireEvent.press(screen.getByTestId('no-gym-find-box-btn'));

    expect(mockPush).toHaveBeenCalledWith('/find-box');
  });
});
