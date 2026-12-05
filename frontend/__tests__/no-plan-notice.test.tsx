import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { NoPlanNotice, isNoPlanError } from '@/components/NoPlanNotice';

describe('isNoPlanError', () => {
  it('matches only a 403 carrying NO_ACTIVE_PLAN', () => {
    expect(isNoPlanError({ status: 403, detail: '{"code":"NO_ACTIVE_PLAN"}' })).toBe(true);
    expect(isNoPlanError({ status: 403, detail: '{"message":"Forbidden"}' })).toBe(false);
    expect(isNoPlanError({ status: 500, detail: 'NO_ACTIVE_PLAN' })).toBe(false);
    expect(isNoPlanError(new Error('x'))).toBe(false);
    expect(isNoPlanError(null)).toBe(false);
  });
});

describe('NoPlanNotice', () => {
  it('explains that the gym has to assign a plan', () => {
    render(<NoPlanNotice />);
    expect(screen.getByText('No plan yet')).toBeTruthy();
    expect(screen.getByText(/hasn't assigned you a membership plan/)).toBeTruthy();
  });
});
