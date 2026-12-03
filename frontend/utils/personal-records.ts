import type { components } from '@/types/api.gen';
import i18n from '@/i18n';
import { formatDate } from '@/utils/format-date';

export type Movement = components['schemas']['MovementDto'];
export type HistoryRow = components['schemas']['PersonalRecordHistoryRowDto'];
export type FeedItem = components['schemas']['FeedItemDto'];
export type Category = Movement['category'];
type ScoreType = Movement['scoreType'];
type CreateBody = components['schemas']['CreatePersonalRecordDto'];

export const REPS_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const NOTE_MAX_LENGTH = 500;

export const SCALING_LABEL = { rx: 'RX', scaled: 'Scaled' } as const;

export const categoryLabel = (c: Category): string => i18n.t(`records.category.${c}`);
export const CATEGORY_ORDER: Category[] = ['weightlifting', 'girls', 'heroes'];

// ─── Formatting ──────────────────────────────────────────────────────────────

export function formatKg(kg: number): string {
  return `${Number(kg.toFixed(2))} kg`;
}

export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatRoundsReps(rounds: number, repsInFinal: number | null): string {
  const base = i18n.t('records.roundsCount', { count: rounds });
  return repsInFinal ? `${base} + ${repsInFinal}` : base;
}

type Score = Pick<
  FeedItem,
  'weightKg' | 'reps' | 'scaling' | 'timeSeconds' | 'rounds' | 'repsInFinal'
>;

/** The headline figure of a result: "100 kg × 5", "3:50" or "12 rounds + 5"; null when nothing is logged. */
export function formatResult(scoreType: ScoreType, s: Score): string | null {
  if (scoreType === 'load') {
    return s.weightKg === null ? null : `${formatKg(s.weightKg)}${s.reps ? ` × ${s.reps}` : ''}`;
  }
  if (scoreType === 'time') return s.timeSeconds === null ? null : formatTime(s.timeSeconds);
  return s.rounds === null ? null : formatRoundsReps(s.rounds, s.repsInFinal);
}

const DAY_MS = 86_400_000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Monday 00:00 of the week containing `d`. */
function startOfWeek(d: Date): Date {
  const day = startOfDay(d);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}

/** "Today", "Yesterday", "3 days ago", else "12 Nov" (with the year when it is not this one). */
export function relativeDate(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const days = Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / DAY_MS);
  if (days <= 0) return i18n.t('records.relative.today');
  if (days === 1) return i18n.t('records.relative.yesterday');
  if (days < 7) return i18n.t('records.relative.daysAgo', { count: days });
  return formatDate(d, {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }, 'en-GB');
}

/** "+5 kg on your last", "12 s faster"; null when the row has no delta. */
export function deltaText(item: Pick<FeedItem, 'delta' | 'deltaUnit'>): string | null {
  const { delta, deltaUnit } = item;
  if (delta === null || deltaUnit === null) return null;
  const n = Number(delta.toFixed(2));
  switch (deltaUnit) {
    case 'kg':
      return i18n.t('records.delta.kg', { n });
    case 'seconds':
      return i18n.t('records.delta.faster', { time: n < 60 ? `${n} s` : formatTime(n) });
    case 'rounds':
      return i18n.t('records.delta.rounds', { count: n });
    default:
      return i18n.t('records.delta.reps', { count: n });
  }
}

// ─── Feed grouping ───────────────────────────────────────────────────────────

export interface FeedGroup {
  heading: string;
  items: FeedItem[];
}

/** Groups a newest-first feed under "This week", "Last week", then by month name. */
export function groupFeed(items: FeedItem[], now: Date = new Date()): FeedGroup[] {
  const thisWeek = startOfWeek(now).getTime();
  const lastWeek = thisWeek - 7 * DAY_MS;
  const groups: FeedGroup[] = [];
  for (const item of items) {
    const d = new Date(item.loggedAt);
    const t = d.getTime();
    const heading =
      t >= thisWeek
        ? i18n.t('records.feed.thisWeek')
        : t >= lastWeek
          ? i18n.t('records.feed.lastWeek')
          : formatDate(d, {
              month: 'long',
              ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
            }, 'en-GB');
    const last = groups[groups.length - 1];
    if (last && last.heading === heading) last.items.push(item);
    else groups.push({ heading, items: [item] });
  }
  return groups;
}

// ─── Whiteboard ──────────────────────────────────────────────────────────────

export interface WorkoutLine {
  text: string;
  /** Trailing load token such as "43/30 kg", when the line ends in one. */
  load: string | null;
}

export interface Workout {
  /** Rep ladder numbers when the format is like "21-15-9 for time". */
  ladder: string[] | null;
  /** The format line, minus the ladder numbers when there are any. */
  format: string;
  lines: WorkoutLine[];
}

const LOAD_TOKEN = /^(.*\S)\s+(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?\s?(?:kg|lb|cm))$/i;
const LADDER = /^(\d+(?:-\d+)+)\s*(.*)$/;

/** Line 1 of the stored text is the format; every following line is one movement. Null when there is no text. */
export function parseWorkout(description: string | null): Workout | null {
  const raw = (description ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '');
  if (raw.length === 0) return null;
  const [first, ...rest] = raw;
  const ladder = LADDER.exec(first);
  return {
    ladder: ladder ? ladder[1].split('-') : null,
    format: ladder ? ladder[2] : first,
    lines: rest.map((text) => {
      const m = LOAD_TOKEN.exec(text);
      return m ? { text: m[1], load: m[2] } : { text, load: null };
    }),
  };
}

// ─── Lift ladder ─────────────────────────────────────────────────────────────

/** Epley one-rep max; a single is its own max. */
export const epley1RM = (kg: number, reps: number): number => (reps === 1 ? kg : kg * (1 + reps / 30));

/** The row that implies the highest one-rep max. */
export function bestLift(rows: HistoryRow[]): HistoryRow | null {
  let best: HistoryRow | null = null;
  for (const r of rows) {
    if (r.weightKg === null || r.reps === null) continue;
    if (best === null || epley1RM(r.weightKg, r.reps) > epley1RM(best.weightKg!, best.reps!)) best = r;
  }
  return best;
}

export interface Rung {
  reps: number;
  /** Your heaviest logged weight at this rep count. */
  logged: HistoryRow | null;
  /** Epley estimate from your best, shown only for an unlogged rep count. */
  estimate: number | null;
}

export function buildLadder(rows: HistoryRow[]): Rung[] {
  const best = bestLift(rows);
  const max = best ? epley1RM(best.weightKg!, best.reps!) : null;
  return REPS_OPTIONS.map((reps) => {
    let logged: HistoryRow | null = null;
    for (const r of rows) {
      if (r.reps === reps && r.weightKg !== null && (logged === null || r.weightKg > logged.weightKg!)) logged = r;
    }
    const estimate = logged || max === null ? null : Math.round(reps === 1 ? max : max / (1 + reps / 30));
    return { reps, logged, estimate };
  });
}

/** Best benchmark row: RX beats Scaled, then lowest time or most rounds then reps. */
export function bestBenchmark(scoreType: ScoreType, rows: HistoryRow[]): HistoryRow | null {
  const key = (r: HistoryRow): number[] => {
    const rx = r.scaling === 'rx' ? 1 : 0;
    return scoreType === 'time'
      ? [rx, -(r.timeSeconds ?? Infinity)]
      : [rx, r.rounds ?? -1, r.repsInFinal ?? 0];
  };
  let best: HistoryRow | null = null;
  for (const r of rows) {
    if (best === null) { best = r; continue; }
    const a = key(r);
    const b = key(best);
    const i = a.findIndex((v, idx) => v !== b[idx]);
    if (i !== -1 && a[i] > b[i]) best = r;
  }
  return best;
}

// ─── Trend chart ─────────────────────────────────────────────────────────────

export type TrendRange = '3M' | '6M' | '1Y' | 'All';
export const TREND_RANGES: TrendRange[] = ['3M', '6M', '1Y', 'All'];
const RANGE_MONTHS: Record<TrendRange, number | null> = { '3M': 3, '6M': 6, '1Y': 12, All: null };

export interface TrendPoint {
  id: string;
  /** Epoch ms. */
  at: number;
  /** Higher is better; for positioning only. */
  value: number;
  /** The human figure: "117 kg", "3:45", "12 rounds + 5". */
  label: string;
  scaling: HistoryRow['scaling'];
  isPr: boolean;
}

/** One point per scored result in the range, oldest first. */
export function trendPoints(scoreType: ScoreType, rows: HistoryRow[], range: TrendRange, now: Date = new Date()): TrendPoint[] {
  const months = RANGE_MONTHS[range];
  const cutoff = months === null ? -Infinity : new Date(now.getFullYear(), now.getMonth() - months, now.getDate()).getTime();
  const valueOf = (r: HistoryRow): number | null => {
    if (scoreType === 'load') return r.weightKg === null || r.reps === null ? null : epley1RM(r.weightKg, r.reps);
    if (scoreType === 'time') return r.timeSeconds === null ? null : -r.timeSeconds;
    return r.rounds === null ? null : r.rounds * 1000 + (r.repsInFinal ?? 0);
  };
  const scored = rows
    .filter((r) => valueOf(r) !== null && new Date(r.loggedAt).getTime() >= cutoff)
    .sort((a, b) => new Date(a.loggedAt).getTime() - new Date(b.loggedAt).getTime());
  const pr = (scoreType === 'load' ? bestLift(scored) : bestBenchmark(scoreType, scored))?.id;
  return scored.map((r) => {
    const value = valueOf(r)!;
    return {
      id: r.id,
      at: new Date(r.loggedAt).getTime(),
      value,
      label: (scoreType === 'load' ? formatKg(Math.round(value)) : formatResult(scoreType, r))!,
      scaling: r.scaling,
      isPr: r.id === pr,
    };
  });
}

// ─── Forms ───────────────────────────────────────────────────────────────────

export interface BenchmarkValues {
  scaling: 'rx' | 'scaled';
  minutes: string;
  seconds: string;
  rounds: string;
  repsInFinal: string;
  note: string;
}

export const EMPTY_BENCHMARK: BenchmarkValues = {
  scaling: 'rx', minutes: '', seconds: '', rounds: '', repsInFinal: '', note: '',
};

export function benchmarkFromRow(scoreType: ScoreType, row: HistoryRow): BenchmarkValues {
  const t = row.timeSeconds;
  return {
    scaling: row.scaling ?? 'rx',
    minutes: scoreType === 'time' && t !== null ? String(Math.floor(t / 60)) : '',
    seconds: scoreType === 'time' && t !== null ? String(t % 60) : '',
    rounds: row.rounds?.toString() ?? '',
    repsInFinal: row.repsInFinal?.toString() ?? '',
    note: row.note ?? '',
  };
}

export type BodyResult = { body: Omit<CreateBody, 'movementId'> } | { error: string };

const isWhole = (s: string) => /^\d+$/.test(s.trim());

function noteField(raw: string): { note?: string } | { error: string } {
  const note = raw.trim();
  if (note.length > NOTE_MAX_LENGTH) return { error: i18n.t('records.validation.noteTooLong', { max: NOTE_MAX_LENGTH }) };
  return note === '' ? {} : { note };
}

/** Request body (without movementId) for one rung of the ladder, or the first validation message. */
export function buildLiftBody(reps: number, weight: string, rawNote: string): BodyResult {
  if (!Number.isInteger(reps) || reps < 1 || reps > 10) return { error: i18n.t('records.validation.repsRange') };
  const kg = Number(weight.replace(',', '.'));
  if (weight.trim() === '' || !Number.isFinite(kg) || kg <= 0) {
    return { error: i18n.t('records.validation.weight') };
  }
  const note = noteField(rawNote);
  if ('error' in note) return note;
  return { body: { reps, weightKg: kg, ...note } };
}

/** Request body (without movementId) for a time or rounds+reps result, or the first validation message. */
export function buildBenchmarkBody(scoreType: ScoreType, v: BenchmarkValues): BodyResult {
  const note = noteField(v.note);
  if ('error' in note) return note;

  if (scoreType === 'time') {
    const mins = v.minutes.trim() === '' ? '0' : v.minutes;
    const secs = v.seconds.trim() === '' ? '0' : v.seconds;
    if (!isWhole(mins) || !isWhole(secs) || Number(secs) > 59) {
      return { error: i18n.t('records.validation.timeFormat') };
    }
    const timeSeconds = Number(mins) * 60 + Number(secs);
    if (timeSeconds < 1) return { error: i18n.t('records.validation.timeZero') };
    return { body: { scaling: v.scaling, timeSeconds, ...note } };
  }

  if (!isWhole(v.rounds)) return { error: i18n.t('records.validation.rounds') };
  if (v.repsInFinal.trim() !== '' && !isWhole(v.repsInFinal)) {
    return { error: i18n.t('records.validation.repsFinal') };
  }
  return {
    body: {
      scaling: v.scaling,
      rounds: Number(v.rounds),
      ...(v.repsInFinal.trim() === '' ? {} : { repsInFinal: Number(v.repsInFinal) }),
      ...note,
    },
  };
}
