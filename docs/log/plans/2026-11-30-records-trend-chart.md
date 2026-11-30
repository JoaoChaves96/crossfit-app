> **History, not authority.** This is the plan as written on 2026-11-30. For what is true now read `docs/STATUS.md`.

# Records Trend Chart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A line chart of an athlete's results over time on the workout page, for lifts (estimated 1RM) and benchmarks (score).

**Architecture:** A pure function `trendPoints` in `utils/personal-records.ts` turns the history rows already loaded by `record-detail.tsx` into ordered points; a thin `TrendChart` component draws them with `react-native-svg`. Frontend only: no backend, Swagger or generated-type change.

**Tech Stack:** Expo 54 / React Native Web, `react-native-svg` (new), jest + `@testing-library/react-native`.

**Spec:** `docs/log/specs/2026-11-30-records-trend-chart-design.md`

## Global Constraints

- Tokens from `@/constants/design` only, never raw hex; all text through the `Text` primitive from `@/components/cleanink` (Named-Face Rule). Labels are RN `Text`, not SVG `<Text>`.
- Range chips use `SegmentedToggle` (not `FilterChips`: its active chip is crimson, which would break the One Accent Rule).
- PR point is the single crimson mark (`Accent.base`); line and other points are `Ink.strong`. RX = solid dot, scaled = hollow (surface fill, ink stroke).
- Y labels are the best and worst value in range only (no tick algorithm).
- **Maths guard (the user's condition):** `trendPoints` plus helpers must stay about 60 lines or fewer, with no tick logic. If it grows past that, stop and tell the user so a library can be considered.
- Do not commit: show the diff and wait for the user's go-ahead (repo rule). Do not touch the backend.

## Review Focus

- Only one row logged: no chart, the "log a couple more" line, no crash.
- Rows with null score fields (a lift with no weight, a time with no `timeSeconds`) are skipped, not plotted as 0.
- All rows fall outside the chosen range: the same quiet line, and the chips stay so the athlete can widen it.
- History arrives newest first: points must be ordered oldest to newest.
- Two results on the same day: both plot, no division by zero when all points share one date or one value.
- Time flips (faster plots higher); rounds+reps with a null `repsInFinal` still orders correctly.

## File Structure

- Modify `frontend/utils/personal-records.ts`: add `TrendRange`, `TREND_RANGES`, `TrendPoint`, `trendPoints`.
- Create `frontend/components/records/TrendChart.tsx` and `TrendChart.styles.ts`.
- Modify `frontend/app/record-detail.tsx`: mount the chart.
- Tests: `frontend/__tests__/personal-records-utils.test.ts` (extend), `frontend/__tests__/TrendChart.test.tsx` (new), `frontend/__tests__/record-detail.test.tsx` (extend).

---

### Task 1: `trendPoints` (pure)

**Files:**
- Modify: `frontend/utils/personal-records.ts`
- Test: `frontend/__tests__/personal-records-utils.test.ts`

**Interfaces:**
- Consumes: `HistoryRow`, `ScoreType` (module-private alias, already in file), `epley1RM`, `bestLift`, `bestBenchmark`, `formatKg`, `formatResult`.
- Produces:
  - `export type TrendRange = '3M' | '6M' | '1Y' | 'All'` and `export const TREND_RANGES: TrendRange[]` (that order).
  - `export interface TrendPoint { id: string; at: number; value: number; label: string; scaling: 'rx' | 'scaled' | null; isPr: boolean }` where `at` is epoch ms, `value` is higher-is-better and for positioning only, `label` is the human figure.
  - `export function trendPoints(scoreType: ScoreType, rows: HistoryRow[], range: TrendRange, now?: Date): TrendPoint[]` (ascending by `at`).

- [ ] **Step 1: Write failing tests** in `personal-records-utils.test.ts`, using the existing `liftRow` helper and `at()`/`NOW`, plus a small local `timeRow(id, seconds, scaling, loggedAt)` and `amrapRow(id, rounds, repsInFinal, loggedAt)`:
  - `trendPoints orders newest-first rows oldest to newest`
  - `lift value is the estimated 1RM` (one row 100 kg x 5 gives `value` about 116.67 and label `'117 kg'`)
  - `skips rows with a null score` (lift with `weightKg: null`, time with `timeSeconds: null`)
  - `range 3M drops older rows; All keeps them` (rows 2026-11-20, 2026-07-01 against `NOW`)
  - `time flips: faster is a higher value` (180 s above 240 s; labels `'3:00'`, `'4:00'`)
  - `rounds+reps orders by rounds then reps` (12+5 above 12 above 11+20; `repsInFinal: null` allowed)
  - `isPr marks exactly one point: bestLift for lifts, bestBenchmark for benchmarks` (an RX 4:00 beats a scaled 3:00 as PR)
  - `scaling is carried through` for a benchmark row
  - `returns [] for no rows`

- [ ] **Step 2: Run** `cd frontend && npx jest __tests__/personal-records-utils.test.ts -t trendPoints`. Expected: FAIL, `trendPoints` not exported.

- [ ] **Step 3: Implement** the types and `trendPoints` in `personal-records.ts`, below `bestBenchmark`. Approach: filter rows to those with a usable score for the `scoreType` and `loggedAt >= cutoff` (cutoff = `now` minus 3/6/12 months via `setMonth`, none for All); sort ascending; `value` = `epley1RM(weightKg, reps)` for `load`, `-timeSeconds` for `time`, `rounds * 1000 + (repsInFinal ?? 0)` otherwise; `label` = `formatKg(Math.round(value))` for lifts, else `formatResult`; `isPr` = `row.id === (lift ? bestLift : bestBenchmark)(scoreType, inRangeRows)?.id`. Keep within the 60-line guard.

- [ ] **Step 4: Run** the same command. Expected: PASS. Also run `npx tsc --noEmit` (clean).

---

### Task 2: `TrendChart` component

**Files:**
- Modify: `frontend/package.json` (via the install command below)
- Create: `frontend/components/records/TrendChart.tsx`, `frontend/components/records/TrendChart.styles.ts`
- Test: `frontend/__tests__/TrendChart.test.tsx`

**Interfaces:**
- Consumes: `trendPoints`, `TREND_RANGES`, `TrendRange`, `TrendPoint`, `HistoryRow`, `Movement` from `@/utils/personal-records`; `SegmentedToggle`, `Text` from `@/components/cleanink`; `TABULAR` from `./figures`.
- Produces: `export function TrendChart({ scoreType, rows }: { scoreType: Movement['scoreType']; rows: HistoryRow[] })`. It owns the range state (default `'All'`) and the selected-point state.

- [ ] **Step 1: Install** `cd frontend && npx expo install react-native-svg`. Confirm it landed in `package.json` and the lockfile.

- [ ] **Step 2: Write failing tests** in `TrendChart.test.tsx` (build rows like `record-detail.test.tsx` does; mock nothing about svg first and see if it renders; add a `jest.setup` mock only if it does not):
  - `shows the quiet line with fewer than two results` (testID `trend-empty`, no `trend-chart`)
  - `draws one point per result` (testIDs `trend-point-<id>`)
  - `tapping a point shows its date and score` (testID `trend-readout` contains the label)
  - `changing the range drops older points and keeps the chips` (press `trend-range-3M`)
  - `shows best and worst labels on the y side` (`trend-y-max`, `trend-y-min` with the formatted figures)

- [ ] **Step 3: Run** `npx jest __tests__/TrendChart.test.tsx`. Expected: FAIL, module not found.

- [ ] **Step 4: Implement `TrendChart`.** Layout: range `SegmentedToggle` (testIDPrefix `trend-range`; hidden when `rows.length < 2`), then a readout line (`trend-readout`, `Text size="meta"`, empty until a point is tapped), then the chart box: `onLayout` for width, fixed height about 160, y labels as a left `Text` column (max at top, min at bottom), first and last date as x labels below. Inside, `Svg` with hairline `Line.hairline` baseline, one `Polyline` in `Ink.strong`, and per point a `Circle` (RX or `null` scaling: solid `Ink.strong`; scaled: fill `Ground.surface`, stroke `Ink.strong`; PR: `Accent.base` and a larger radius) with `testID` `trend-point-<id>` and an `onPress` that sets the selection, plus an invisible larger circle as the touch target. Scale: x linear on `at` and y linear on `value` across the in-range min and max; when max equals min (one date or one value) centre that axis. The fewer-than-two state renders `Text` "Log a couple more results to see your trend." (`trend-empty`). Styles in `TrendChart.styles.ts` from tokens.

- [ ] **Step 5: Run** the test file. Expected: PASS. Then `npx tsc --noEmit` clean.

---

### Task 3: Mount on the workout page, verify, document

**Files:**
- Modify: `frontend/app/record-detail.tsx`
- Test: `frontend/__tests__/record-detail.test.tsx`
- Modify (docs): `docs/log/LOG.md`, `docs/STATUS.md`

**Interfaces:**
- Consumes: `TrendChart({ scoreType, rows })`.

- [ ] **Step 1: Write failing tests** in `record-detail.test.tsx`: `lift page shows the trend chart above the ladder` (two lift rows, `trend-chart` present) and `benchmark page shows the trend chart` (two benchmark rows, present in the results column).

- [ ] **Step 2: Run** `npx jest __tests__/record-detail.test.tsx`. Expected: the two new tests FAIL.

- [ ] **Step 3: Mount it.** Lift page: between `record-best` and `LiftLadder`. Benchmark: inside `results`, between the head row and the form or button, so it sits with "Your results" on both desktop and mobile. Pass `movement.scoreType` and `history`.

- [ ] **Step 4: Run** the full suite `cd frontend && npx jest` (the whole suite, not one file) and `npx tsc --noEmit`. Expected: all green, tsc clean.

- [ ] **Step 5: Live check** per `docs/dev/LOCAL_DEV.md`: seed two or three results on a lift and on Fran, screenshot the workout page at desktop 1280x832 and mobile 390x844. Check: the line and the PR point render; scaled dots are hollow; tapping a point shows the readout; the chips change the range; no horizontal scroll on mobile. **One Accent check:** the benchmark page already has a crimson "Log a result" button; if the crimson PR point makes two accents in one view, switch the PR point to `Ink.strong` with a larger radius and a thin ring, and say so in the report.

- [ ] **Step 6: Docs.** Add a dated entry to `docs/log/LOG.md` (three lines at most, no commit hash until committed). In `docs/STATUS.md` add the trend chart to the Personal records row and remove it from the "beyond v1" list. Run `bash scripts/check-doc-links.sh` (exit 0).

- [ ] **Step 7: Show the diff and stop.** Do not commit; wait for the user's go-ahead.
