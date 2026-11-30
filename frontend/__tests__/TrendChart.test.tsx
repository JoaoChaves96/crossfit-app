/** Trend chart (components/records/TrendChart.tsx): estimated 1RM or score over time, with a range. */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { TrendChart } from '@/components/records/TrendChart';
import type { HistoryRow } from '@/utils/personal-records';

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const lift = (id: string, weightKg: number, ago: number): HistoryRow => ({
  id, weightKg, reps: 5, estimated1RM: null, scaling: null, timeSeconds: null,
  rounds: null, repsInFinal: null, note: null, loggedAt: daysAgo(ago),
});

describe('TrendChart', () => {
  it('shows the quiet line with fewer than two results', () => {
    render(<TrendChart scoreType="load" rows={[lift('a', 100, 5)]} />);
    expect(screen.getByTestId('trend-empty')).toBeTruthy();
    expect(screen.queryByTestId('trend-chart')).toBeNull();
  });

  it('draws one point per result', () => {
    render(<TrendChart scoreType="load" rows={[lift('a', 100, 40), lift('b', 110, 5)]} />);
    expect(screen.getByTestId('trend-point-a')).toBeTruthy();
    expect(screen.getByTestId('trend-point-b')).toBeTruthy();
  });

  it('tapping a point shows its score', () => {
    render(<TrendChart scoreType="load" rows={[lift('a', 100, 40), lift('b', 110, 5)]} />);
    fireEvent.press(screen.getByTestId('trend-point-a'));
    expect(screen.getByTestId('trend-readout')).toHaveTextContent(/· 117 kg$/);
  });

  it('changing the range drops older points and keeps the chips', () => {
    render(<TrendChart scoreType="load" rows={[lift('old', 90, 200), lift('a', 100, 40), lift('b', 110, 5)]} />);
    expect(screen.getByTestId('trend-point-old')).toBeTruthy();
    fireEvent.press(screen.getByTestId('trend-range-3M'));
    expect(screen.queryByTestId('trend-point-old')).toBeNull();
    expect(screen.getByTestId('trend-range-All')).toBeTruthy();
  });

  it('keeps the chips when nothing is in range, so the range can be widened', () => {
    render(<TrendChart scoreType="load" rows={[lift('a', 100, 400), lift('b', 110, 380)]} />);
    fireEvent.press(screen.getByTestId('trend-range-3M'));
    expect(screen.getByTestId('trend-empty')).toBeTruthy();
    expect(screen.getByTestId('trend-range-All')).toBeTruthy();
  });

  it('labels the best and worst value on the y side', () => {
    render(<TrendChart scoreType="load" rows={[lift('a', 100, 40), lift('b', 110, 5)]} />);
    expect(screen.getByTestId('trend-y-max')).toHaveTextContent('128 kg');
    expect(screen.getByTestId('trend-y-min')).toHaveTextContent('117 kg');
  });
});
