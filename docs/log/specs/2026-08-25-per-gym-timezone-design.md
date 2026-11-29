# Per-Gym Timezone — Design

**Date:** 2026-08-25
**Status:** Approved design, not yet implemented
**Trello:** `wYpu7bvL`
**Origin:** Filed while fixing the reminder-window timezone bug in Notifications Batch A (`0598c33`)

---

## Problem

`classes.scheduledDate` (`date`) and `classes.scheduledTime` (`time`) are naive: they hold
the wall clock an owner typed and carry no zone. Nothing in the schema says which zone that
wall clock belongs to, so every site that needs a real instant invented an answer. Four
sites, four readings:

| Site | Reading | What its comment claims |
|---|---|---|
| `domain/class/class-lifecycle.scheduler.ts:89` | `T${time}Z` → **UTC** | "Both values are stored in UTC in the database" |
| `commands/class/handlers/create-class.handler.ts:143` | `T${time}` (no `Z`) → **server-local** | local "is what the day and the wall-clock time both mean" |
| `commands/class/handlers/create-recurring-classes.handler.ts:111` | `T${time}:00.000Z` → **UTC** | UTC keeps the past-skip "deterministic regardless of the host machine's timezone" |
| `domain/notification/notification-reminder.scheduler.ts` | `toLocalTimestamp` → **server-local** | (added by `0598c33`) |

Each comment argues confidently for its own reading. That is how the drift survived review:
there was no fact of the matter to check them against.

Two concrete consequences today:

1. **The two past-checks disagree.** Rows 2 and 3 do the same job — reject a class scheduled
   in the past — reached from the single-class and the recurring endpoint. At UTC+1 there is
   a one-hour band where creating a class succeeds while creating the same class as a
   recurring series skips it as past.
2. **Lifecycle transitions fire at the wrong time off UTC.** `booking_closed`,
   `in_progress` and `completed` are all derived from row 1's UTC reading, so at UTC+1 every
   transition is an hour out. Latent only because staging runs UTC.

The reminder bug that prompted this was the same defect in a fourth place, and fixing it in
isolation is what created the current UTC-vs-local split.

## Decisions

Taken 2026-08-25. These are settled; do not re-litigate without a new decision.

1. **A gym's timezone is a product feature, not deployment configuration.** It lives on the
   `Gym` entity, per tenant. The platform's premise is multi-tenant; a single app-wide zone
   would be wrong the day a second zone signs up, and silently.
2. **IANA zone names, not offsets.** An offset cannot express DST, and a gym's schedule must
   survive a DST change without every class shifting an hour.
3. **Detected at registration, editable in settings.** The gym-creation form pre-fills from
   the browser's resolved zone and the owner can override; the gym-settings profile tab can
   change it later.
4. **The fallback zone is `Europe/Lisbon`** — for the migration backfill and for any gym
   created without one (seeds, direct API callers). Chosen over `UTC` so existing dev and
   staging data becomes *correct*, not merely *defined*.
5. **Resolve at write time into a stored `startsAt timestamptz`** (approach A below).
6. **Hand-rolled zone math on `Intl`**, no new dependency. Node 24 ships full ICU.
7. **A nonexistent wall clock is a 400**, not a silent shift. The one exception is a
   recurring series, where a single affected occurrence is skipped rather than failing the
   whole request — see Write paths.
8. **`startsAt` is internal.** No class DTO changes. The `Gym` DTOs do change, because a
   timezone is owner-facing configuration.

### Approaches considered

**A — resolve at write time into `startsAt timestamptz` (chosen).** All read sites become
ordinary instant comparisons; no scheduler does zone math. Cost: a backfill migration, and
every write path must maintain the column.

**B — one shared read-time resolver.** `resolveClassStart(day, time, tz)` called by all four
sites; the reminder scheduler groups candidates by distinct gym zone and issues one window
per zone. Smaller schema change, nothing to keep in sync. Rejected because the start instant
is never queryable or sortable in SQL, and because it leaves the trap open: a fifth site can
still reason its way to a fifth reading.

**C — resolve in SQL** via `(scheduledDate + scheduledTime) AT TIME ZONE gyms.timezone`.
Postgres owns DST, nothing is stored twice. Rejected because the logic lives in query strings
rather than testable domain code, and the JS-side past-checks still need their own resolver —
so there would be two implementations regardless.

A was chosen primarily because it makes the wrong thing hard to write. After it lands, a
comparison against a bare `scheduledDate` is visibly a mistake rather than a plausible
reading. That — not the arithmetic — is the actual failure mode this design addresses.

## Data model

`gyms` gains:

```
timezone varchar NOT NULL DEFAULT 'Europe/Lisbon'
```

An IANA zone name. The migration backfills every existing row to `Europe/Lisbon`.

`classes` gains:

```
startsAt timestamptz NOT NULL
```

The resolved instant the class begins. The migration adds it **nullable**, backfills, then
`SET NOT NULL` in the same migration — so a write path that forgets the column cannot insert
at all. The database enforces the invariant rather than a test hoping to catch it.

The backfill resolves existing rows in SQL from `(scheduledDate, scheduledTime,
gyms.timezone)` via `AT TIME ZONE`, letting Postgres own the DST rules for historical rows.
This avoids a TypeScript data migration.

`scheduledDate` and `scheduledTime` keep their current meaning and remain what the API
returns: **the wall clock the owner authored is the truth; the instant is derived from it.**
That direction of derivation decides the recompute rule below.

`DATA_MODEL.md` and `DECISIONS.md` both need entries — a new field with an invariant, and a
resolved ambiguity.

## The resolver

New `backend/src/domain/shared/zoned-time.ts`, one export:

```ts
resolveZonedStart(day: string, time: string, timeZone: string): Date
```

Algorithm:

1. Guess the instant by reading the wall clock as if it were UTC.
2. Ask `Intl` what offset `timeZone` had **at that guess**, and subtract it.
3. Re-derive the offset at the resulting candidate and correct once. This second pass is what
   makes a class scheduled near a DST boundary land correctly.
4. **Verify**: format the candidate back into `timeZone` and compare to the requested wall
   clock. On mismatch, the wall clock does not exist in that zone — throw.

Step 4 is the load-bearing part. It converts the DST gap from silent arithmetic into a
detectable condition, and doubles as a self-check on the offset math generally.

For an **ambiguous** wall clock — the hour that repeats on fall-back — the two-pass converges
on the first (DST-side) occurrence. This is a choice, not an accident, and is pinned by a test
asserting the exact resulting instant rather than merely that it does not throw.

`toLocalTimestamp`, added by `0598c33`, is **deleted**: approach A removes its only caller.

## Write paths

Exactly three sites set the naive columns, all in `commands/class/handlers/`:

| Handler | Line | Change |
|---|---|---|
| `create-class` | 118 | Resolve `startsAt`; delete `parseScheduledDateTime` |
| `create-recurring-classes` | 168 | Resolve `startsAt` per occurrence; delete the inline `T…Z` past-check |
| `edit-class` | 114 | Resolve `startsAt` on a date/time change |

Each stops doing its own zone math. Both past-checks become one comparison of the resolved
`startsAt` against `now`, which is what fixes the single-vs-recurring disagreement.

A `resolveZonedStart` throw surfaces through `invalidState()` (`http/exceptions.ts`, already
a `BadRequestException`) as a 400 naming the gap.

`create-recurring-classes` is the exception: one occurrence in a series can fall in a DST gap
while the rest are fine. Rejecting a whole series over one occurrence is hostile, so gap
occurrences are **skipped** and reported through the handler's existing skip accounting — the
same treatment past dates already get.

## Read paths

`class-lifecycle.scheduler.ts` loses `buildScheduledStart` and reads `cls.startsAt`: booking
closes at `startsAt − BOOKING_CLOSE_MINUTES_BEFORE_START`, completion at `startsAt +
duration`. The "stored in UTC" comment goes with it.

`notification-reminder.scheduler.ts` reverts to a single ordinary window,
`startsAt BETWEEN now AND now + 30m`, building no wall-clock strings. This is the clearest
argument for approach A: because `startsAt` is absolute, **one global query is correct across
gyms in different zones**, which approach B would have had to fan out per zone.

Not touched: `class-schedule.service.ts` and `class.repository.ts` order by
`scheduledDate, scheduledTime`, which is still correct within a gym.
`membership-renewal.scheduler.ts` carries a similar server-local assumption but reads no class
times and no gym zone — a separate question, out of scope.

## Gym-facing surfaces

- `commands/gym/dto/create-gym.dto.ts` gains an optional `timezone`. The registration screen
  sends `Intl.DateTimeFormat().resolvedOptions().timeZone`. Absent → `Europe/Lisbon`.
- `update-gym-profile` (command, DTO, handler, controller) gains `timezone`, surfaced as a
  `SelectField` on the gym-settings profile tab.
- Both **validate that the value is a real IANA zone** by attempting to construct an
  `Intl.DateTimeFormat` with it, rejecting unknown values with a 400. Without this, a single
  typo'd zone poisons every resolve for that gym.
- `@ApiProperty` decorators updated and `npm run generate:api-types` re-run, per the Swagger
  and generated-types workflows.

**Changing a gym's timezone recomputes `startsAt` for that gym's future classes.** This
follows from the naive columns being the authored truth: an owner correcting a mis-detected
zone means "my 09:30 classes were always 09:30 here", not "shift them all by an hour". Past
classes are left untouched — rewriting history serves nobody.

## Testing

The resolver carries the weight. Unit tests cover:

- a summer and a winter date in `Europe/Lisbon`, proving the offset actually varies
- the spring-forward gap throwing
- the fall-back ambiguous hour resolving to a pinned exact instant
- a zone with no DST
- `UTC` itself
- a half-hour-offset zone, catching minute-level arithmetic

The suite's timezone is pinned through `globalSetup` — **never `process.env.TZ` inside a
spec, which silently no-ops** — and asserts the offset it believes it has before testing
anything else.

Also: the three write handlers, both schedulers, an `edit-class` test asserting a reschedule
recomputes `startsAt` (the one staleness path `NOT NULL` cannot close), an e2e run, and
`npm run schema:check` for the migration.

Mutation proofs on the two things most likely to be quietly wrong: deleting the resolver's
second offset pass, and dropping the step-4 existence verification. Each must fail a test.

The originating regression gets a direct test: with the suite pinned off-UTC, a class 25
minutes out is reminded and one 39 minutes in the past is not.

## Out of scope

Deliberately excluded:

- **Exposing `startsAt` on class DTOs** and cleaning up the frontend's UTC-pinned formatting
  workarounds (`(tabs)/schedule.tsx`, `members.tsx`). Filed as a follow-up.
- The `membership-renewal.scheduler.ts` sweep boundary.
- Any per-athlete or per-viewer timezone. The gym's zone is the schedule's zone.
