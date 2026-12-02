import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { Avatar, getInitials } from '@/components/cleanink';

describe('getInitials', () => {
  it.each([
    ['Carlos Silva', 'CS'],
    ['  ana   maria  costa ', 'AM'],
    ['Cher', 'CH'],
    ['', '?'],
  ])('%j → %s', (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });
});

describe('Avatar', () => {
  it('shows initials when the person has no photo', () => {
    render(<Avatar name="Carlos Silva" url={null} />);
    expect(screen.getByText('CS')).toBeTruthy();
    expect(screen.queryByTestId('avatar-image')).toBeNull();
  });

  it('shows the photo when a url is given', () => {
    render(<Avatar name="Carlos Silva" url="https://img.example.test/a.jpg" />);
    expect(screen.getByTestId('avatar-image')).toBeTruthy();
    expect(screen.queryByText('CS')).toBeNull();
  });

  it('falls back to initials when the photo fails to load', () => {
    render(<Avatar name="Carlos Silva" url="https://img.example.test/gone.jpg" />);
    fireEvent(screen.getByTestId('avatar-image'), 'error');
    expect(screen.getByText('CS')).toBeTruthy();
  });
});
