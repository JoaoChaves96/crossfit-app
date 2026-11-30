import { annotateFeed, FeedScoreRow } from './feed-annotation';

let n = 0;
const row = (o: Partial<FeedScoreRow>): FeedScoreRow => ({
  id: `id-${String(++n).padStart(3, '0')}`,
  movementId: 'm1',
  scoreType: 'load',
  reps: null,
  weightKg: null,
  scaling: null,
  timeSeconds: null,
  rounds: null,
  repsInFinal: null,
  loggedAt: new Date('2026-01-01T10:00:00Z'),
  ...o,
});
const at = (d: number) => new Date(Date.UTC(2026, 0, d));

describe('annotateFeed', () => {
  it('first row of a bucket is a PR with no delta', () => {
    const a = row({ reps: 5, weightKg: 100 });
    expect(annotateFeed([a]).get(a.id)).toEqual({
      isPr: true,
      delta: null,
      deltaUnit: null,
    });
  });

  it('load: buckets per rep count, delta in kg, tie and lighter are not PRs', () => {
    const r5a = row({ reps: 5, weightKg: 100, loggedAt: at(1) });
    const r1 = row({ reps: 1, weightKg: 80, loggedAt: at(2) });
    const r5b = row({ reps: 5, weightKg: 102.5, loggedAt: at(3) });
    const r5tie = row({ reps: 5, weightKg: 102.5, loggedAt: at(4) });
    const r5low = row({ reps: 5, weightKg: 90, loggedAt: at(5) });
    const m = annotateFeed([r5low, r5tie, r5b, r1, r5a]);
    expect(m.get(r1.id)).toEqual({ isPr: true, delta: null, deltaUnit: null });
    expect(m.get(r5b.id)).toEqual({ isPr: true, delta: 2.5, deltaUnit: 'kg' });
    expect(m.get(r5tie.id)!.isPr).toBe(false);
    expect(m.get(r5low.id)).toEqual({
      isPr: false,
      delta: null,
      deltaUnit: null,
    });
  });

  it('time: RX and Scaled are separate buckets, delta is seconds faster', () => {
    const base = { scoreType: 'time' as const };
    const rx1 = row({
      ...base,
      scaling: 'rx',
      timeSeconds: 300,
      loggedAt: at(1),
    });
    const sc1 = row({
      ...base,
      scaling: 'scaled',
      timeSeconds: 400,
      loggedAt: at(2),
    });
    const rx2 = row({
      ...base,
      scaling: 'rx',
      timeSeconds: 280,
      loggedAt: at(3),
    });
    const rx3 = row({
      ...base,
      scaling: 'rx',
      timeSeconds: 290,
      loggedAt: at(4),
    });
    const m = annotateFeed([rx1, sc1, rx2, rx3]);
    expect(m.get(sc1.id)!.isPr).toBe(true);
    expect(m.get(rx2.id)).toEqual({
      isPr: true,
      delta: 20,
      deltaUnit: 'seconds',
    });
    expect(m.get(rx3.id)!.isPr).toBe(false);
  });

  it('rounds_reps: rounds first, then reps; delta unit follows the difference', () => {
    const base = { scoreType: 'rounds_reps' as const, scaling: 'rx' as const };
    const a = row({ ...base, rounds: 10, repsInFinal: 5, loggedAt: at(1) });
    const b = row({ ...base, rounds: 10, repsInFinal: 9, loggedAt: at(2) });
    const c = row({ ...base, rounds: 11, repsInFinal: 0, loggedAt: at(3) });
    const d = row({ ...base, rounds: 11, repsInFinal: 0, loggedAt: at(4) });
    const e = row({ ...base, rounds: 10, repsInFinal: 20, loggedAt: at(5) });
    const m = annotateFeed([a, b, c, d, e]);
    expect(m.get(b.id)).toEqual({ isPr: true, delta: 4, deltaUnit: 'reps' });
    expect(m.get(c.id)).toEqual({ isPr: true, delta: 1, deltaUnit: 'rounds' });
    expect(m.get(d.id)!.isPr).toBe(false);
    expect(m.get(e.id)!.isPr).toBe(false);
  });

  it('equal loggedAt: the lower id is replayed first, so only one is a PR on a tie', () => {
    const same = new Date('2026-02-01T10:00:00Z');
    const first = {
      ...row({ reps: 3, weightKg: 100, loggedAt: same }),
      id: 'a',
    };
    const second = {
      ...row({ reps: 3, weightKg: 100, loggedAt: same }),
      id: 'b',
    };
    const m = annotateFeed([second, first]);
    expect(m.get('a')!.isPr).toBe(true);
    expect(m.get('b')!.isPr).toBe(false);
  });
});
