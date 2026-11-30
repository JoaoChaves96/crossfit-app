> **History, not authority.** This is the design as agreed on 2026-11-30. For what is true now read `docs/STATUS.md`.

# Records trend chart (short design)

## Intent
An athlete looks at their evolution over months or a quarter, for example their squat getting
stronger. Today the workout page (`frontend/app/record-detail.tsx`) shows only a list of rows.

## Goals
- A line chart of the athlete's results over time on the workout page, for lifts and benchmarks.
- Frontend only. The page already loads every row from `/movements/:id/history`; no backend or Swagger change.

## Non-goals
- A single rep-count view for lifts (estimated 1RM only, for now), compare-movements, export, a coach view.
- Axis tick algorithms, zoom, pan, animation.

## Behaviour
- **Lift:** one line of estimated 1RM (existing `epley1RM`) by date, above the ladder.
- **Benchmark:** score by date. "Up" always means better: time flips, rounds+reps does not. RX points are solid, scaled points are hollow.
- **Range chips:** 3M / 6M / 1Y / All, default All. Uses `SegmentedToggle` or `FilterChips` from `components/cleanink/`.
- The PR point is the single crimson mark (One Accent Rule); the line and other points are ink. Best-so-far is the PR.
- Tap or hover a point to see its date and score (via `formatResult`).
- Fewer than two results in range shows one quiet meta line, not an empty chart.
- Y labels are the best and worst value in range only, formatted with the existing formatters. This avoids a tick-picking algorithm entirely.

## Approaches considered
- **A. `react-native-svg` plus a hand-drawn component (chosen).** One Expo-supported dependency, ~150 lines, full control of tokens and the RX/scaled markers. Works on web and native.
- **B. A chart library** (victory-native, gifted-charts). Large, Skia-heavy, awkward to style to hairlines and weak on web.
- **C. Plain Views.** Cannot draw the line or dots cleanly.
- **Guard (the user's condition):** if the scale and flip maths grows past roughly 60 lines or needs tick logic, stop and switch to an existing library rather than push on.

## Parts
- `utils/personal-records.ts`: a pure `trendPoints(movement.scoreType, rows, range, now)` returning ordered `{date, value, row, isPr}`, with the flip for time. Unit tested: ordering, flip, range cut, PR, under-two points.
- `components/records/TrendChart.tsx` (+ `.styles.ts`): thin SVG renderer on tokens from `constants/design.ts`, all text through the `Text` primitive.
- `record-detail.tsx`: mount the chart in the lift page and in the benchmark layout.

## Left to the builder
- Chart height, padding and label placement; the mobile (390) and desktop (1280) layouts.
- How rounds+reps becomes one sortable number (for position only; labels use the real formatter).
- Verification: tsc clean, jest green, live screenshots at 1280x832 and 390x844.
