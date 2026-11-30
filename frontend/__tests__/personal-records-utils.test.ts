import {
  buildBenchmarkBody,
  buildLadder,
  buildLiftBody,
  deltaText,
  EMPTY_BENCHMARK,
  formatResult,
  groupFeed,
  parseWorkout,
  relativeDate,
  type FeedItem,
  type HistoryRow,
} from '@/utils/personal-records';

// Wednesday 2026-11-25, noon local time.
const NOW = new Date(2026, 10, 25, 12, 0, 0);
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9, 0, 0).toISOString();

const feedItem = (over: Partial<FeedItem>): FeedItem => ({
  recordId: 'r', movementId: 'm', movementName: 'Back Squat', movementCategory: 'weightlifting',
  scoreType: 'load', weightKg: 100, reps: 5, estimated1RM: 116, scaling: null, timeSeconds: null,
  rounds: null, repsInFinal: null, note: null, loggedAt: at(2026, 11, 25), isPr: false, delta: null, deltaUnit: null,
  ...over,
});

const liftRow = (id: string, reps: number, weightKg: number, loggedAt = at(2026, 11, 20)): HistoryRow => ({
  id, reps, weightKg, estimated1RM: null, scaling: null, timeSeconds: null, rounds: null,
  repsInFinal: null, note: null, loggedAt,
});

describe('groupFeed', () => {
  it('groups newest-first rows under This week, Last week, then month names', () => {
    const items = [
      feedItem({ recordId: 'a', loggedAt: at(2026, 11, 24) }),
      feedItem({ recordId: 'b', loggedAt: at(2026, 11, 22) }),
      feedItem({ recordId: 'c', loggedAt: at(2026, 11, 10) }),
      feedItem({ recordId: 'd', loggedAt: at(2026, 10, 30) }),
      feedItem({ recordId: 'e', loggedAt: at(2025, 12, 2) }),
    ];

    const groups = groupFeed(items, NOW);

    expect(groups.map((g) => [g.heading, g.items.map((i) => i.recordId)])).toEqual([
      ['This week', ['a']],
      ['Last week', ['b']],
      ['November', ['c']],
      ['October', ['d']],
      ['December 2025', ['e']],
    ]);
  });
});

describe('relativeDate', () => {
  it.each([
    [at(2026, 11, 25), 'Today'],
    [at(2026, 11, 24), 'Yesterday'],
    [at(2026, 11, 21), '4 days ago'],
  ])('%s -> %s', (iso, expected) => {
    expect(relativeDate(iso, NOW)).toBe(expected);
  });

  it('uses a short date for older results', () => {
    expect(relativeDate(at(2026, 11, 3), NOW)).toBe('3 Nov');
  });
});

describe('deltaText', () => {
  it.each([
    [{ delta: 5, deltaUnit: 'kg' as const }, '+5 kg on your last'],
    [{ delta: 12, deltaUnit: 'seconds' as const }, '12 s faster'],
    [{ delta: 75, deltaUnit: 'seconds' as const }, '1:15 faster'],
    [{ delta: 1, deltaUnit: 'rounds' as const }, '+1 round on your last'],
    [{ delta: 3, deltaUnit: 'reps' as const }, '+3 reps on your last'],
    [{ delta: null, deltaUnit: null }, null],
  ])('%j', (input, expected) => {
    expect(deltaText(input)).toBe(expected);
  });
});

describe('formatResult', () => {
  it('formats a lift, a time and an AMRAP', () => {
    expect(formatResult('load', feedItem({ weightKg: 100, reps: 5 }))).toBe('100 kg × 5');
    expect(formatResult('time', feedItem({ timeSeconds: 230 }))).toBe('3:50');
    expect(formatResult('rounds_reps', feedItem({ rounds: 12, repsInFinal: 5 }))).toBe('12 rounds + 5');
    expect(formatResult('rounds_reps', feedItem({ rounds: 12, repsInFinal: null }))).toBe('12 rounds');
  });
});

describe('parseWorkout', () => {
  it('sets rep ladders apart and splits a trailing load off each line', () => {
    const w = parseWorkout('21-15-9 for time\nThrusters 43/30 kg\nPull-ups');

    expect(w).toEqual({
      ladder: ['21', '15', '9'],
      format: 'for time',
      lines: [{ text: 'Thrusters', load: '43/30 kg' }, { text: 'Pull-ups', load: null }],
    });
  });

  it('keeps a plain format on one line and does not treat distances as loads', () => {
    const w = parseWorkout('3 rounds for time\nRun 400 m\n21 Kettlebell swings 24/16 kg');

    expect(w?.ladder).toBeNull();
    expect(w?.format).toBe('3 rounds for time');
    expect(w?.lines).toEqual([
      { text: 'Run 400 m', load: null },
      { text: '21 Kettlebell swings', load: '24/16 kg' },
    ]);
  });

  it('returns null for a missing description', () => {
    expect(parseWorkout(null)).toBeNull();
    expect(parseWorkout('  \n ')).toBeNull();
  });
});

describe('buildLadder', () => {
  it('shows the heaviest logged weight per rep count and Epley estimates for the rest', () => {
    const rungs = buildLadder([liftRow('a', 5, 90), liftRow('b', 5, 100), liftRow('c', 1, 120)]);

    expect(rungs).toHaveLength(10);
    expect(rungs[4].logged?.weightKg).toBe(100);
    expect(rungs[4].estimate).toBeNull();
    expect(rungs[0].logged?.weightKg).toBe(120);
    // best 1RM = max(120, 100 * (1 + 5/30) = 116.7) = 120 -> 3RM = 120 / 1.1 = 109
    expect(rungs[2].estimate).toBe(109);
  });

  it('has no estimates before anything is logged', () => {
    expect(buildLadder([]).every((r) => r.logged === null && r.estimate === null)).toBe(true);
  });
});

describe('buildLiftBody', () => {
  it('builds a body without movementId', () => {
    expect(buildLiftBody(5, '102,5', ' felt good ')).toEqual({ body: { reps: 5, weightKg: 102.5, note: 'felt good' } });
  });

  it.each([
    [0, '100', 'Reps must be between 1 and 10.'],
    [11, '100', 'Reps must be between 1 and 10.'],
    [5, '', 'Enter a weight in kg greater than 0.'],
    [5, '0', 'Enter a weight in kg greater than 0.'],
  ])('rejects reps=%s weight=%s', (reps, weight, error) => {
    expect(buildLiftBody(reps, weight, '')).toEqual({ error });
  });

  it('rejects a note over 500 characters', () => {
    expect(buildLiftBody(5, '100', 'x'.repeat(501))).toEqual({ error: 'Note must be 500 characters or fewer.' });
  });
});

describe('buildBenchmarkBody', () => {
  it('converts mm:ss to timeSeconds', () => {
    expect(buildBenchmarkBody('time', { ...EMPTY_BENCHMARK, minutes: '3', seconds: '50' })).toEqual({
      body: { scaling: 'rx', timeSeconds: 230 },
    });
  });

  it('rejects seconds above 59 and an empty time', () => {
    expect(buildBenchmarkBody('time', { ...EMPTY_BENCHMARK, minutes: '3', seconds: '60' })).toHaveProperty('error');
    expect(buildBenchmarkBody('time', EMPTY_BENCHMARK)).toEqual({ error: 'Enter a time greater than 0.' });
  });

  it('builds rounds + reps in the final round, with scaling and note', () => {
    expect(
      buildBenchmarkBody('rounds_reps', { ...EMPTY_BENCHMARK, scaling: 'scaled', rounds: '12', repsInFinal: '5', note: 'banded' }),
    ).toEqual({ body: { scaling: 'scaled', rounds: 12, repsInFinal: 5, note: 'banded' } });
  });

  it('requires rounds', () => {
    expect(buildBenchmarkBody('rounds_reps', EMPTY_BENCHMARK)).toEqual({ error: 'Enter the number of complete rounds.' });
  });
});
