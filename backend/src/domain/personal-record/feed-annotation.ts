export type FeedScoreType = 'load' | 'time' | 'rounds_reps';
export type FeedDeltaUnit = 'kg' | 'seconds' | 'rounds' | 'reps';

export interface FeedScoreRow {
  id: string;
  movementId: string;
  scoreType: FeedScoreType;
  reps: number | null;
  weightKg: number | null;
  scaling: 'rx' | 'scaled' | null;
  timeSeconds: number | null;
  rounds: number | null;
  repsInFinal: number | null;
  loggedAt: Date;
}

export interface FeedAnnotation {
  isPr: boolean;
  delta: number | null;
  deltaUnit: FeedDeltaUnit | null;
}

/**
 * Annotates every row with isPr / delta in a single chronological pass.
 *
 * Comparable bucket: (movement, reps) for lifts, (movement, scaling) for
 * benchmarks, so RX and Scaled never compete. Rows are replayed oldest first
 * (loggedAt, then id). A row is a PR when it is strictly better than the best
 * earlier row of its bucket (a tie is not a PR); the first row of a bucket is
 * a PR with no delta. delta is the improvement over the previous best:
 * kg heavier, seconds faster, or rounds (else reps) more. Non-PRs get null.
 */
export function annotateFeed(
  rows: FeedScoreRow[],
): Map<string, FeedAnnotation> {
  const ordered = [...rows].sort(
    (a, b) =>
      a.loggedAt.getTime() - b.loggedAt.getTime() || a.id.localeCompare(b.id),
  );
  const bestByBucket = new Map<string, FeedScoreRow>();
  const result = new Map<string, FeedAnnotation>();

  for (const row of ordered) {
    const bucket =
      row.scoreType === 'load'
        ? `${row.movementId}|${row.reps}`
        : `${row.movementId}|${row.scaling}`;
    const best = bestByBucket.get(bucket);
    if (!best) {
      bestByBucket.set(bucket, row);
      result.set(row.id, { isPr: true, delta: null, deltaUnit: null });
      continue;
    }
    const improvement = improvementOver(best, row);
    if (improvement) {
      bestByBucket.set(bucket, row);
      result.set(row.id, { isPr: true, ...improvement });
    } else {
      result.set(row.id, { isPr: false, delta: null, deltaUnit: null });
    }
  }
  return result;
}

/** How much `row` beats `best` by, or null when it is not strictly better. */
function improvementOver(
  best: FeedScoreRow,
  row: FeedScoreRow,
): Pick<FeedAnnotation, 'delta' | 'deltaUnit'> | null {
  if (row.scoreType === 'load') {
    const diff =
      Math.round(((row.weightKg ?? 0) - (best.weightKg ?? 0)) * 100) / 100;
    return diff > 0 ? { delta: diff, deltaUnit: 'kg' } : null;
  }
  if (row.scoreType === 'time') {
    const diff = (best.timeSeconds ?? 0) - (row.timeSeconds ?? 0);
    return diff > 0 ? { delta: diff, deltaUnit: 'seconds' } : null;
  }
  const roundsDiff = (row.rounds ?? 0) - (best.rounds ?? 0);
  if (roundsDiff !== 0) {
    return roundsDiff > 0 ? { delta: roundsDiff, deltaUnit: 'rounds' } : null;
  }
  const repsDiff = (row.repsInFinal ?? 0) - (best.repsInFinal ?? 0);
  return repsDiff > 0 ? { delta: repsDiff, deltaUnit: 'reps' } : null;
}
