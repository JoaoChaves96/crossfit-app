# Per-Gym Timezone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every gym an IANA timezone, resolve each class's authored wall clock into a stored `classes.startsAt timestamptz` at write time, and make every scheduler read that instant instead of inventing its own reading of the naive columns.

**Architecture:** One hand-rolled resolver (`resolveZonedStart`) converts `(day, time, ianaZone)` into an instant, verifying the result by formatting it back — which turns a DST gap into a detectable 400 instead of a silent shift. The three class write paths call it and persist `startsAt`; the two schedulers drop their wall-clock string building and compare instants. A migration adds the column nullable, backfills in SQL via `AT TIME ZONE`, then sets `NOT NULL` so a forgetful write path cannot insert.

**Tech Stack:** NestJS 11 + CQRS, TypeORM (Postgres), `Intl` (Node 24 full ICU — **no new dependency**), Jest, Expo/React Native Web frontend.

**Spec:** `docs/log/specs/2026-08-25-per-gym-timezone-design.md`

## Global Constraints

- **No new dependency.** Zone math is hand-rolled on `Intl`. Do not add `luxon`, `date-fns-tz`, `@js-joda/*`, or `tzdata`.
- **Fallback zone is `Europe/Lisbon`** — the column default, the migration backfill, and the value used when a gym is created without one.
- **`startsAt` is internal.** No class DTO gains it. `CreateClassResponseDto`, `EditClassResponseDto`, and every schedule/booking DTO keep their current shape.
- **`scheduledDate` / `scheduledTime` remain the authored truth.** `startsAt` is derived from them, never the reverse.
- **A nonexistent wall clock is a 400** via `invalidState()` from `src/http/exceptions.ts`. The single exception is `create-recurring-classes`, where an affected occurrence is skipped through the existing skip accounting.
- **Never set `process.env.TZ` inside a spec** — V8 has cached the zone by then and it silently no-ops. The unit suite's zone is pinned to `America/New_York` by `backend/test/jest-tz.setup.ts` (jest `globalSetup`). Keep that pin. Resolver tests pass an explicit `timeZone` argument and assert exact instants, so they are host-TZ independent.
- **Swagger is the API contract.** Every changed endpoint updates its `@Api*` / `@ApiProperty` decorators; the frontend then re-runs `npm run generate:api-types` and imports from `@/types/api.gen` — never a hand-written type.
- **Frontend styling** comes from `frontend/constants/design.ts` tokens and `frontend/components/cleanink/*` primitives only. No raw hex, no `theme.ts` / `AppColors` / `Spacing`.
- **Commands are run from the relevant package root:** backend commands in `backend/`, frontend commands in `frontend/`.
- **`npm run lint` in `backend/` is a repo-wide `eslint --fix`** — it rewrites files. Prefer `npx tsc --noEmit` for a read-only check.

**Correction to the spec (verified empirically, `node` on this machine):** the spec says the two-pass resolver converges on the *first (DST-side)* occurrence of an ambiguous fall-back wall clock. It does not — it converges on the **second (standard-time)** occurrence. `2026-10-25 01:30 Europe/Lisbon` → `2026-10-25T01:30:00.000Z` (UTC+0, not `00:30Z`), and `2026-11-01 01:30 America/New_York` → `2026-11-01T05:30:00.000Z` (EST). The tests below pin the real behaviour. Everything else in the spec holds.

---

## File Structure

**Created:**
- `backend/src/domain/shared/zoned-time.ts` — the resolver and the IANA-zone predicate. Two exports, no dependencies on anything else in the repo.
- `backend/src/domain/shared/zoned-time.spec.ts` — the resolver's unit suite; carries the weight of this change.
- `backend/src/http/validators/is-iana-time-zone.validator.ts` — a `class-validator` decorator so both gym DTOs reject a typo'd zone with a 400.
- `backend/src/migrations/1787997600000-PerGymTimezone.ts` — `gyms.timezone`, `classes.startsAt`, backfill, `SET NOT NULL`.
- `frontend/constants/timezones.ts` — the curated picker list for the settings `SelectField`.

**Modified (backend):**
- `src/domain/gym/entities/gym.entity.ts` — `timezone` column.
- `src/domain/class/entities/class.entity.ts` — `startsAt` column.
- `src/commands/class/handlers/create-class.handler.ts` — resolve `startsAt`; delete `parseScheduledDateTime`.
- `src/commands/class/handlers/create-recurring-classes.handler.ts` — resolve per occurrence; gap occurrences join `skippedPast`… no: they get their own counter (see Task 4); delete the inline `T…Z` past-check.
- `src/commands/class/handlers/edit-class.handler.ts` — inject `GymService`, recompute `startsAt` on a date/time change.
- `src/domain/class/class-lifecycle.scheduler.ts` — read `cls.startsAt`; delete `buildScheduledStart`.
- `src/domain/notification/notification-reminder.scheduler.ts` — one `startsAt BETWEEN` window.
- `src/domain/shared/calendar-day.ts` — delete `toLocalTimestamp` (its only caller is gone).
- `src/domain/shared/calendar-day.spec.ts` — delete the `toLocalTimestamp` describe block.
- `src/commands/gym/{create-gym.command.ts,dto/create-gym.dto.ts,handlers/create-gym.handler.ts}` and `src/api/gym/gym.controller.ts` — optional `timezone` on gym creation.
- `src/commands/gym-configuration/{update-gym-profile.command.ts,dto/update-gym-profile.dto.ts,handlers/update-gym-profile.handler.ts}`, `src/queries/gym-configuration/dto/gym-profile.dto.ts`, `src/queries/gym-configuration/get-gym-profile.service.ts`, `src/api/gym-configuration/gym-profile.controller.ts` — `timezone` in and out, plus the future-class recompute.
- The matching `*.spec.ts` beside each changed handler/scheduler.

**Modified (frontend):**
- `app/gym-setup.tsx` — send the browser-detected zone.
- `app/gym-settings/ProfileTab.tsx` — a `SelectField` for the zone.
- `types/api.gen.ts` — regenerated, not hand-edited.

**Modified (docs):**
- `docs/product/DATA_MODEL.md`, `docs/DECISIONS.md`, `docs/log/archive/PROJECT_STATE-through-2026-11.md`.

**No module wiring changes are needed.** `class.module.ts` already imports `GymModule` (so `GymService` is injectable into `EditClassHandler`), and `gym-configuration.module.ts` already registers `ClassEntity` in `TypeOrmModule.forFeature` (so `@InjectRepository(ClassEntity)` works in `UpdateGymProfileHandler`).

## Execution order warning

Task 2 ends with `classes."startsAt" NOT NULL`. **Between the end of Task 2 and the end of Task 5 the e2e suite will fail** — the write handlers do not set the column yet. That is intentional: the database, not a test, is what enforces the invariant. Do not run `npm run test:e2e` until Task 5, and do not "fix" it by making the column nullable.

---

### Task 1: The zoned-time resolver

**Files:**
- Create: `backend/src/domain/shared/zoned-time.ts`
- Test: `backend/src/domain/shared/zoned-time.spec.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `resolveZonedStart(day: string, time: string, timeZone: string): Date` — `day` is `'YYYY-MM-DD'`, `time` is `'HH:MM'` or `'HH:MM:SS'`. Throws `RangeError` on a malformed argument, an unknown zone, or a wall clock that does not exist in that zone.
  - `isValidTimeZone(value: string): boolean` — true iff `Intl` accepts the value as a `timeZone`.

- [ ] **Step 1: Write the failing test**

Create `backend/src/domain/shared/zoned-time.spec.ts`:

```ts
import { resolveZonedStart, isValidTimeZone } from './zoned-time';

describe('zoned-time', () => {
  /**
   * The unit run is pinned to America/New_York by test/jest-tz.setup.ts. Assert
   * that before anything else: if the pin ever silently stops applying, the
   * host-independence of every case below becomes an untested assumption
   * rather than a fact.
   */
  it('runs under the pinned non-UTC host zone', () => {
    expect(new Date('2026-07-15T12:00:00.000Z').getTimezoneOffset()).toBe(240);
  });

  describe('isValidTimeZone', () => {
    it('accepts real IANA zones', () => {
      expect(isValidTimeZone('Europe/Lisbon')).toBe(true);
      expect(isValidTimeZone('UTC')).toBe(true);
      expect(isValidTimeZone('Australia/Adelaide')).toBe(true);
    });

    it('rejects a typo, an offset, and an empty string', () => {
      expect(isValidTimeZone('Europe/Lisboa')).toBe(false);
      expect(isValidTimeZone('+01:00')).toBe(false);
      expect(isValidTimeZone('')).toBe(false);
    });
  });

  describe('resolveZonedStart', () => {
    it('resolves a summer wall clock in Europe/Lisbon at UTC+1', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-07-15T08:30:00.000Z');
    });

    // Same zone, same wall clock, a different instant: proof the offset really
    // varies rather than being read once and cached.
    it('resolves a winter wall clock in Europe/Lisbon at UTC+0', () => {
      expect(
        resolveZonedStart('2026-01-15', '09:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-01-15T09:30:00.000Z');
    });

    it('accepts an HH:MM:SS time', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30:45', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-07-15T08:30:45.000Z');
    });

    it('throws for a wall clock inside the spring-forward gap', () => {
      // Lisbon jumps 01:00 -> 02:00 local on 2026-03-29; 01:30 never happens.
      expect(() =>
        resolveZonedStart('2026-03-29', '01:30', 'Europe/Lisbon'),
      ).toThrow(RangeError);
      expect(() =>
        resolveZonedStart('2026-03-29', '01:30', 'Europe/Lisbon'),
      ).toThrow(/does not exist/i);
    });

    it('resolves the wall clock immediately after a spring-forward gap', () => {
      // 02:30 local on the transition day is valid and is already at UTC+1.
      expect(
        resolveZonedStart('2026-03-29', '02:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-03-29T01:30:00.000Z');
    });

    /**
     * The case that needs the SECOND offset pass. The naive-UTC guess
     * (03:30Z) falls in EST, so a single pass lands on 08:30Z, whose local
     * reading is 04:30 — the verification then rejects a perfectly valid wall
     * clock. Deleting the second pass must break this test.
     */
    it('resolves a wall clock just after the US spring-forward via the second pass', () => {
      expect(
        resolveZonedStart('2026-03-08', '03:30', 'America/New_York').toISOString(),
      ).toBe('2026-03-08T07:30:00.000Z');
    });

    /**
     * An ambiguous fall-back wall clock happens twice. The two-pass converges
     * on the SECOND (standard-time) occurrence, and that choice is pinned here
     * as an exact instant — asserting merely "does not throw" would let the
     * answer drift by an hour unnoticed.
     */
    it('resolves an ambiguous fall-back hour to the standard-time occurrence', () => {
      expect(
        resolveZonedStart('2026-10-25', '01:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-10-25T01:30:00.000Z');
      expect(
        resolveZonedStart('2026-11-01', '01:30', 'America/New_York').toISOString(),
      ).toBe('2026-11-01T05:30:00.000Z');
    });

    it('resolves in a zone with no DST', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'America/Sao_Paulo').toISOString(),
      ).toBe('2026-07-15T12:30:00.000Z');
    });

    it('resolves in UTC itself', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'UTC').toISOString(),
      ).toBe('2026-07-15T09:30:00.000Z');
    });

    // Catches minute-level arithmetic: a whole-hour-only implementation passes
    // every case above and fails both of these.
    it('resolves a half-hour-offset zone', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'Asia/Kolkata').toISOString(),
      ).toBe('2026-07-15T04:00:00.000Z');
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'Australia/Adelaide').toISOString(),
      ).toBe('2026-07-15T00:00:00.000Z');
    });

    it('throws for an unknown zone', () => {
      expect(() =>
        resolveZonedStart('2026-07-15', '09:30', 'Europe/Lisboa'),
      ).toThrow(RangeError);
    });

    it('throws for a malformed day or time', () => {
      expect(() =>
        resolveZonedStart('15-07-2026', '09:30', 'Europe/Lisbon'),
      ).toThrow(RangeError);
      expect(() =>
        resolveZonedStart('2026-07-15', '9:30', 'Europe/Lisbon'),
      ).toThrow(RangeError);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npx jest src/domain/shared/zoned-time.spec.ts`
Expected: FAIL — `Cannot find module './zoned-time'`.

- [ ] **Step 3: Write the implementation**

Create `backend/src/domain/shared/zoned-time.ts`:

```ts
/**
 * Resolving an authored wall clock into a real instant.
 *
 * `classes.scheduledDate` and `classes.scheduledTime` hold the wall clock a gym
 * owner typed and carry no zone. Before this module existed, four separate call
 * sites each invented a zone for them — two read UTC, two read server-local —
 * and each carried a comment confidently arguing for its own reading. The zone
 * is the gym's (`gyms.timezone`), and this is the only place that conversion
 * happens.
 */

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const WALL_CLOCK_TIME = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Whether `Intl` recognises `value` as an IANA zone name.
 *
 * Used to reject a typo'd zone at the API boundary: an unvalidated
 * `Europe/Lisboa` would poison every subsequent resolve for that gym, and the
 * failure would surface far from the request that caused it.
 */
export function isValidTimeZone(value: string): boolean {
  if (!value) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * The offset `timeZone` was at `instant`, in milliseconds, positive east of UTC.
 *
 * Derived by formatting the instant into the zone and reading the resulting wall
 * clock back as if it were UTC: the difference between that and the real instant
 * IS the offset. This is the only primitive available — `Intl` exposes zone
 * rules through formatting and nothing else.
 */
function offsetMillisAt(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);

  const field: Record<string, string> = {};
  for (const part of parts) {
    field[part.type] = part.value;
  }

  // `hour12: false` still renders midnight as '24' in some ICU versions.
  const hour = field.hour === '24' ? 0 : Number(field.hour);

  const wallAsUtc = Date.UTC(
    Number(field.year),
    Number(field.month) - 1,
    Number(field.day),
    hour,
    Number(field.minute),
    Number(field.second),
  );

  return wallAsUtc - instant.getTime();
}

/**
 * The instant at which the wall clock `day` `time` occurs in `timeZone`.
 *
 * @param day  a bare 'YYYY-MM-DD' calendar day
 * @param time 'HH:MM' or 'HH:MM:SS'
 * @param timeZone an IANA zone name, e.g. 'Europe/Lisbon'
 *
 * @throws RangeError on a malformed day or time, an unknown zone, or a wall
 *   clock that does not exist in that zone (the hour skipped by spring-forward).
 *   A DST gap is a real authoring mistake, and shifting it silently would put a
 *   class an hour away from where the owner put it.
 */
export function resolveZonedStart(
  day: string,
  time: string,
  timeZone: string,
): Date {
  const dayMatch = CALENDAR_DAY.exec(day);
  if (!dayMatch) {
    throw new RangeError(
      `Cannot resolve start: "${day}" is not a YYYY-MM-DD calendar day.`,
    );
  }

  const timeMatch = WALL_CLOCK_TIME.exec(time);
  if (!timeMatch) {
    throw new RangeError(
      `Cannot resolve start: "${time}" is not an HH:MM or HH:MM:SS time.`,
    );
  }

  if (!isValidTimeZone(timeZone)) {
    throw new RangeError(
      `Cannot resolve start: "${timeZone}" is not a known IANA time zone.`,
    );
  }

  // The requested wall clock, read as if it were UTC. Not an answer — a ruler
  // to measure offsets against and to compare the final candidate to.
  const wallAsUtc = Date.UTC(
    Number(dayMatch[1]),
    Number(dayMatch[2]) - 1,
    Number(dayMatch[3]),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
    Number(timeMatch[3] ?? '0'),
  );

  // First pass: subtract the offset in force near the wall clock.
  let candidate = new Date(
    wallAsUtc - offsetMillisAt(new Date(wallAsUtc), timeZone),
  );

  // Second pass: re-measure the offset AT the candidate and correct. Required
  // whenever the first guess landed on the far side of a transition — e.g.
  // 03:30 on a US spring-forward day guesses into EST and needs EDT.
  candidate = new Date(wallAsUtc - offsetMillisAt(candidate, timeZone));

  // Verify by round-trip: format the candidate back into the zone and check it
  // reads as the requested wall clock. This is the load-bearing step — it turns
  // the DST gap from silent arithmetic into a detectable condition, and doubles
  // as a self-check on the offset math for every other case.
  if (candidate.getTime() + offsetMillisAt(candidate, timeZone) !== wallAsUtc) {
    throw new RangeError(
      `${day} ${time} does not exist in ${timeZone} (clocks skip forward).`,
    );
  }

  return candidate;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && npx jest src/domain/shared/zoned-time.spec.ts`
Expected: PASS, all tests.

- [ ] **Step 5: Mutation-prove the second offset pass**

Temporarily delete this line from `resolveZonedStart`:

```ts
  candidate = new Date(wallAsUtc - offsetMillisAt(candidate, timeZone));
```

Run: `cd backend && npx jest src/domain/shared/zoned-time.spec.ts`
Expected: FAIL on `resolves a wall clock just after the US spring-forward via the second pass`. If it passes, the test is not pinning the second pass — fix the test, not the implementation. Restore the line and re-run to green.

- [ ] **Step 6: Mutation-prove the round-trip verification**

Temporarily replace the verification block with `// removed`.

Run: `cd backend && npx jest src/domain/shared/zoned-time.spec.ts`
Expected: FAIL on `throws for a wall clock inside the spring-forward gap`. Restore the block and re-run to green.

- [ ] **Step 7: Typecheck and commit**

```bash
cd backend && npx tsc --noEmit
git add src/domain/shared/zoned-time.ts src/domain/shared/zoned-time.spec.ts
git commit -m "feat(backend): add the zoned-start resolver"
```

---

### Task 2: Schema — `gyms.timezone` and `classes.startsAt`

**Files:**
- Modify: `backend/src/domain/gym/entities/gym.entity.ts`
- Modify: `backend/src/domain/class/entities/class.entity.ts`
- Create: `backend/src/migrations/1787997600000-PerGymTimezone.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `GymEntity.timezone: string` (never null; defaults to `'Europe/Lisbon'`) and `ClassEntity.startsAt: Date` (never null after this migration).

- [ ] **Step 1: Add the `timezone` column to `GymEntity`**

In `backend/src/domain/gym/entities/gym.entity.ts`, insert after the `location` column:

```ts
  /**
   * The gym's IANA time zone, e.g. 'Europe/Lisbon'. The zone every
   * `scheduledDate` + `scheduledTime` a gym owner authors is interpreted in —
   * see domain/shared/zoned-time.ts. An IANA name rather than an offset so a
   * gym's schedule survives a DST change without every class shifting an hour.
   */
  @Column('varchar', { default: 'Europe/Lisbon' })
  timezone: string;
```

- [ ] **Step 2: Add the `startsAt` column to `ClassEntity`**

In `backend/src/domain/class/entities/class.entity.ts`, insert after `scheduledTime`:

```ts
  /**
   * The instant this class begins, resolved from `scheduledDate` +
   * `scheduledTime` in the gym's timezone at write time.
   *
   * The naive columns above remain the authored truth; this is derived from
   * them and is what every scheduler compares against. NOT NULL on purpose: a
   * write path that forgets to set it cannot insert, so the invariant is held
   * by the database rather than by a test hoping to catch the omission.
   */
  @Column('timestamptz')
  startsAt: Date;
```

- [ ] **Step 3: Write the migration**

Create `backend/src/migrations/1787997600000-PerGymTimezone.ts`:

```ts
import { MigrationInterface, QueryRunner } from "typeorm";

export class PerGymTimezone1787997600000 implements MigrationInterface {
    name = 'PerGymTimezone1787997600000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // NOT NULL with a DEFAULT backfills every existing row in one statement.
        // 'Europe/Lisbon' rather than 'UTC' so existing dev and staging data
        // becomes correct, not merely defined.
        await queryRunner.query(`ALTER TABLE "gyms" ADD "timezone" character varying NOT NULL DEFAULT 'Europe/Lisbon'`);

        // Added nullable, backfilled, then constrained — all in this one
        // migration, so no deploy window exists in which a write path can
        // insert a class without a resolved start.
        await queryRunner.query(`ALTER TABLE "classes" ADD "startsAt" TIMESTAMP WITH TIME ZONE`);

        // Postgres owns the historical DST rules, which avoids a TypeScript
        // data migration. `AT TIME ZONE <zone>` applied to a naive timestamp
        // reads it AS a wall clock in that zone and yields the instant.
        await queryRunner.query(`
            UPDATE "classes" c
            SET "startsAt" = (
                (c."scheduledDate"::text || ' ' || c."scheduledTime"::text)::timestamp
                AT TIME ZONE g."timezone"
            )
            FROM "gyms" g
            WHERE g."id" = c."gymId"
        `);

        await queryRunner.query(`ALTER TABLE "classes" ALTER COLUMN "startsAt" SET NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "classes" DROP COLUMN "startsAt"`);
        await queryRunner.query(`ALTER TABLE "gyms" DROP COLUMN "timezone"`);
    }

}
```

- [ ] **Step 4: Run the migration against the dev database**

Run: `cd backend && npm run migration:run`
Expected: `PerGymTimezone1787997600000 has been executed successfully.`

If the backfill fails because a `classes` row has a `gymId` with no matching gym, stop and report it — that is a pre-existing referential problem, not something this plan should paper over with a `LEFT JOIN`.

- [ ] **Step 5: Verify the backfill landed real instants**

Run:

```bash
docker exec crossfit_postgres psql -U postgres -d crossfit_box_dev -c \
  'SELECT "scheduledDate", "scheduledTime", "startsAt" FROM classes ORDER BY "scheduledDate" DESC LIMIT 5;'
```

Expected: every row has a non-null `startsAt`, and for a summer date the `startsAt` UTC time is one hour behind `scheduledTime` (Lisbon is UTC+1 in summer, UTC+0 in winter). A row where `startsAt` equals `scheduledTime` on a July date means the backfill read the column as UTC — stop and fix the migration.

- [ ] **Step 6: Verify the entities match the schema**

Run: `cd backend && npm run schema:check`
Expected: no drift reported. If it reports a pending change on `timezone` or `startsAt`, the entity decorator and the migration DDL disagree — reconcile them before continuing.

- [ ] **Step 7: Revert-and-rerun the migration**

```bash
cd backend && npm run migration:revert && npm run migration:run
```

Expected: both succeed, and Step 5's query is green again afterwards. A `down()` that has never been run is a `down()` that does not work.

- [ ] **Step 8: Commit**

```bash
cd backend
git add src/domain/gym/entities/gym.entity.ts src/domain/class/entities/class.entity.ts src/migrations/1787997600000-PerGymTimezone.ts
git commit -m "feat(backend): add gyms.timezone and classes.startsAt"
```

---

### Task 3: `create-class` resolves `startsAt`

**Files:**
- Modify: `backend/src/commands/class/handlers/create-class.handler.ts`
- Test: `backend/src/commands/class/handlers/create-class.handler.spec.ts`

**Interfaces:**
- Consumes: `resolveZonedStart(day, time, timeZone)` from Task 1; `ClassEntity.startsAt` and `GymEntity.timezone` from Task 2.
- Produces: nothing new. `CreateClassResponseDto` is unchanged.

The handler already loads `gym` via `this.gymService.getGymById(command.gymId)` for the active-status precondition, so `gym.timezone` is free here — no new injection.

- [ ] **Step 1: Write the failing tests**

Append inside the top-level `describe('CreateClassHandler', ...)` in `backend/src/commands/class/handlers/create-class.handler.spec.ts`. The existing `beforeEach` mocks `GymService.getGymById`; these tests set its return value to include a `timezone`, so check how the suite's existing happy-path test arranges its mocks and mirror that arrangement (owner true, class type / coach / space all valid).

```ts
  describe('startsAt resolution', () => {
    /**
     * Arranges every precondition to pass, with the gym in `timezone`.
     * Mirrors the suite's existing happy-path arrangement.
     */
    function arrangeAll(timezone: string): void {
      (gymStaffService.isGymOwner as jest.Mock).mockResolvedValue(true);
      (gymService.getGymById as jest.Mock).mockResolvedValue({
        id: mockGymId,
        status: 'active',
        timezone,
      });
      (classTypeService.getClassTypeById as jest.Mock).mockResolvedValue({
        id: mockClassTypeId,
        gymId: mockGymId,
      });
      (gymStaffService.getGymStaffByUserAndGym as jest.Mock).mockResolvedValue({
        role: 'coach',
        status: 'active',
      });
      (spaceService.getSpaceById as jest.Mock).mockResolvedValue({
        id: mockSpaceId,
        gymId: mockGymId,
        baseCapacity: 20,
      });
      (classRepository.save as jest.Mock).mockImplementation(
        (entity: ClassEntity) => Promise.resolve(entity),
      );
    }

    it('resolves startsAt in the gym timezone, not the host timezone', async () => {
      arrangeAll('Europe/Lisbon');

      await handler.execute(
        new CreateClassCommand(
          mockUserId,
          mockGymId,
          mockClassTypeId,
          mockCoachUserId,
          mockSpaceId,
          '2099-07-15',
          '09:30',
          20,
          60,
        ),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      // Lisbon is UTC+1 in July. The host zone is America/New_York, so a
      // server-local reading would give 13:30Z and a UTC reading 09:30Z.
      expect(saved.startsAt.toISOString()).toBe('2099-07-15T08:30:00.000Z');
    });

    it('rejects a wall clock inside the spring-forward gap with a 400', async () => {
      arrangeAll('Europe/Lisbon');

      await expect(
        handler.execute(
          new CreateClassCommand(
            mockUserId,
            mockGymId,
            mockClassTypeId,
            mockCoachUserId,
            mockSpaceId,
            '2099-03-29',
            '01:30',
            20,
            60,
          ),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a gym whose stored timezone is not a real IANA zone', async () => {
      arrangeAll('Europe/Lisboa');

      await expect(
        handler.execute(
          new CreateClassCommand(
            mockUserId,
            mockGymId,
            mockClassTypeId,
            mockCoachUserId,
            mockSpaceId,
            '2099-07-15',
            '09:30',
            20,
            60,
          ),
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
```

**Note on `CreateClassCommand`'s argument order:** read `backend/src/commands/class/create-class.command.ts` and pass the arguments it actually declares. The order above is the expected one; if it differs, follow the command, and follow how the suite's existing tests construct it.

**Note on `2099-03-29`:** confirm that day is the last Sunday of March 2099 by checking `resolveZonedStart('2099-03-29', '01:30', 'Europe/Lisbon')` throws in a scratch node REPL. If it does not, use a nearer year the future-check still accepts — the point is a real gap date, not that specific one.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx jest src/commands/class/handlers/create-class.handler.spec.ts`
Expected: FAIL — `saved.startsAt` is `undefined`, and the two rejection tests resolve instead of throwing.

- [ ] **Step 3: Implement**

In `backend/src/commands/class/handlers/create-class.handler.ts`:

Replace the `calendar-day` import block with:

```ts
import {
  toCalendarDay,
  toPersistedCalendarDay,
} from '../../../domain/shared/calendar-day';
import { resolveZonedStart } from '../../../domain/shared/zoned-time';
```

Replace precondition 6 (the `parseScheduledDateTime` + `<= now` block) with:

```ts
    // Precondition 6: the class must start in the future. The instant is
    // resolved in the GYM's zone — the wall clock the owner typed means what it
    // means there, not on whatever machine happens to be running this process.
    const now = new Date();
    let startsAt: Date;
    try {
      startsAt = resolveZonedStart(
        command.scheduledDate,
        command.scheduledTime,
        gym.timezone,
      );
    } catch (error) {
      throw invalidState(
        error instanceof Error ? error.message : 'Invalid scheduled date/time',
      );
    }
    if (startsAt <= now) {
      throw invalidState('Scheduled date/time must be in the future');
    }
```

Set the column alongside the naive ones:

```ts
    classEntity.scheduledDate = toPersistedCalendarDay(command.scheduledDate);
    classEntity.scheduledTime = command.scheduledTime;
    classEntity.startsAt = startsAt;
```

Delete the entire `parseScheduledDateTime` method and its doc comment — the server-local reading it argued for is exactly the bug.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npx jest src/commands/class/handlers/create-class.handler.spec.ts`
Expected: PASS. Pre-existing tests in the file may fail because their `getGymById` mock returns a gym with no `timezone`, which now throws a 400 — add `timezone: 'Europe/Lisbon'` to those mocks. Do **not** default a missing zone inside the handler: the column is `NOT NULL`, so an absent zone is a broken test fixture, not a runtime case.

- [ ] **Step 5: Commit**

```bash
cd backend
git add src/commands/class/handlers/create-class.handler.ts src/commands/class/handlers/create-class.handler.spec.ts
git commit -m "feat(backend): resolve startsAt in create-class"
```

---

### Task 4: `create-recurring-classes` resolves `startsAt` per occurrence

**Files:**
- Modify: `backend/src/commands/class/handlers/create-recurring-classes.handler.ts`
- Modify: `backend/src/commands/class/dto/create-recurring-classes-response.dto.ts`
- Test: `backend/src/commands/class/handlers/create-recurring-classes.handler.spec.ts`

**Interfaces:**
- Consumes: `resolveZonedStart` (Task 1), `ClassEntity.startsAt`, `GymEntity.timezone` (Task 2).
- Produces: `CreateRecurringClassesResponseDto` gains `skippedInvalidTime: number` — the count of occurrences dropped because their wall clock does not exist in the gym's zone.

This handler also already loads `gym`, so no new injection.

- [ ] **Step 1: Add the response field**

In `backend/src/commands/class/dto/create-recurring-classes-response.dto.ts`, add alongside the existing `skippedPast` / `skippedDuplicate` properties, matching their `@ApiProperty` style exactly:

```ts
  @ApiProperty({
    example: 0,
    description:
      'Occurrences skipped because that wall-clock time does not exist in the gym timezone (the hour skipped by a daylight-saving change).',
  })
  skippedInvalidTime: number;
```

A skipped occurrence is reported rather than silently dropped: rejecting a whole six-month series over one DST-gap day is hostile, but so is not saying it happened.

- [ ] **Step 2: Write the failing tests**

Append to `backend/src/commands/class/handlers/create-recurring-classes.handler.spec.ts` inside the top-level describe. Mirror the arrangement the suite's existing happy-path test uses (it must mock `gymService.getGymById`, `classRepository.findMatchingOccurrences`, and the `dataSource.transaction` callback).

```ts
  describe('startsAt resolution', () => {
    it('resolves each occurrence startsAt in the gym timezone', async () => {
      // Arrange every precondition to pass with timezone 'Europe/Lisbon',
      // following this suite's existing happy-path arrangement, then request a
      // one-week Wednesday series in July at 09:30.
      const result = await handler.execute(/* ...as the suite builds it... */);

      expect(result.created).toBeGreaterThan(0);
      for (const saved of savedClasses) {
        // Lisbon is UTC+1 in July: 09:30 local is 08:30Z. Under the pinned
        // America/New_York host a server-local reading would be 13:30Z.
        expect(saved.startsAt.toISOString().slice(11)).toBe('08:30:00.000Z');
      }
    });

    it('skips a DST-gap occurrence and reports it instead of failing the series', async () => {
      // A series covering 2099-03-29 (Lisbon spring-forward) at 01:30. Every
      // other occurrence must still be created.
      const result = await handler.execute(/* ...series spanning the gap day... */);

      expect(result.skippedInvalidTime).toBe(1);
      expect(result.created).toBeGreaterThan(0);
      expect(result.seriesId).not.toBeNull();
    });

    it('uses the same past-check as single-class creation', async () => {
      // The single-class handler compares the gym-zone instant to now; so must
      // this one. A series whose only occurrence is 30 minutes ago in the gym
      // zone creates nothing and reports it as past.
      const result = await handler.execute(/* ...one occurrence, 30m ago... */);

      expect(result.created).toBe(0);
      expect(result.skippedPast).toBe(1);
      expect(result.seriesId).toBeNull();
    });
  });
```

**These three tests must be filled in against the suite's real arrangement helpers before running them** — read the file's existing tests and reuse whatever fixture builder and `savedClasses` capture they already have (the handler saves through `dataSource.transaction`, so the capture goes on the mocked `manager.save`). If the suite has no such capture, add one; do not invent a second mocking style beside the existing one.

The third test is the whole point of the task: today this handler reads `T${time}Z` as UTC while `create-class` reads it as server-local, so at UTC+1 there is a one-hour band where a class is creatable singly but skipped as past as a series.

- [ ] **Step 3: Run tests to verify they fail**

Run: `cd backend && npx jest src/commands/class/handlers/create-recurring-classes.handler.spec.ts`
Expected: FAIL — `skippedInvalidTime` is `undefined` and `startsAt` is unset.

- [ ] **Step 4: Implement**

In `backend/src/commands/class/handlers/create-recurring-classes.handler.ts`:

Add the import:

```ts
import { resolveZonedStart } from '../../../domain/shared/zoned-time';
```

Replace the expand-and-filter block (the comment about stepping day-by-day in UTC, plus the `futureDates` filter) with:

```ts
    // Expand the rule, then resolve each occurrence in the gym's zone. Both the
    // past-check and the gap-check happen here, so this handler and
    // create-class now agree on what "in the past" means — they used to
    // disagree by the server's UTC offset.
    const allDates = expandOccurrences({
      startDate: dto.startDate,
      endDate: dto.endDate,
      weekdays: dto.weekdays,
    });

    const now = new Date();
    let skippedPast = 0;
    let skippedInvalidTime = 0;
    const startsAtByDate = new Map<string, Date>();

    for (const date of allDates) {
      let startsAt: Date;
      try {
        startsAt = resolveZonedStart(date, dto.scheduledTime, gym.timezone);
      } catch {
        // One occurrence landing in a daylight-saving gap must not reject a
        // whole series — it is reported through skippedInvalidTime, the same
        // treatment past dates already get.
        skippedInvalidTime++;
        continue;
      }
      if (startsAt.getTime() <= now.getTime()) {
        skippedPast++;
        continue;
      }
      startsAtByDate.set(date, startsAt);
    }

    const futureDates = [...startsAtByDate.keys()];
```

Change both early return and final return to carry the new counter:

```ts
    if (finalDates.length === 0) {
      return {
        seriesId: null,
        created: 0,
        skippedPast,
        skippedDuplicate,
        skippedInvalidTime,
      };
    }
```

```ts
    return {
      seriesId,
      created: classes.length,
      skippedPast,
      skippedDuplicate,
      skippedInvalidTime,
    };
```

Set the column inside the `finalDates.map`, next to the naive assignments:

```ts
      c.scheduledDate = toPersistedCalendarDay(date);
      c.scheduledTime = dto.scheduledTime;
      // Non-null by construction: only dates that resolved are in this list.
      c.startsAt = startsAtByDate.get(date) as Date;
```

An invalid `gym.timezone` still throws out of the loop's `catch` as a skip rather than a 400 here. That is acceptable: a broken zone makes every occurrence skip, so the caller gets `created: 0` with `skippedInvalidTime` equal to the occurrence count — a loud, self-describing result. The gym-facing DTO validation in Tasks 8 and 9 is what prevents the bad zone existing.

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd backend && npx jest src/commands/class/handlers/create-recurring-classes.handler.spec.ts`
Expected: PASS. Existing tests asserting the full response object need `skippedInvalidTime: 0` added; existing tests whose `getGymById` mock lacks `timezone` need `timezone: 'Europe/Lisbon'`.

- [ ] **Step 6: Regenerate nothing yet, commit**

```bash
cd backend
git add src/commands/class/handlers/create-recurring-classes.handler.ts src/commands/class/handlers/create-recurring-classes.handler.spec.ts src/commands/class/dto/create-recurring-classes-response.dto.ts
git commit -m "feat(backend): resolve startsAt per recurring occurrence"
```

---

### Task 5: `edit-class` recomputes `startsAt`

**Files:**
- Modify: `backend/src/commands/class/handlers/edit-class.handler.ts`
- Test: `backend/src/commands/class/handlers/edit-class.handler.spec.ts`

**Interfaces:**
- Consumes: `resolveZonedStart` (Task 1), `GymService.getGymById` (existing), `ClassEntity.startsAt` (Task 2).
- Produces: nothing new. `EditClassResponseDto` is unchanged.

Unlike the two create handlers, this one does **not** inject `GymService` — it must be added, along with the provider in its spec's testing module. `class.module.ts` already imports `GymModule`, so no wiring change is needed.

This is the one staleness path `NOT NULL` cannot close: a reschedule that updates the naive columns and leaves `startsAt` behind inserts nothing, so the database never notices. Only a test catches it.

- [ ] **Step 1: Write the failing tests**

In `backend/src/commands/class/handlers/edit-class.handler.spec.ts`:

Add the import and provider. Import:

```ts
import { GymService } from '../../../domain/gym/gym.service';
```

Add to the `providers` array in `beforeEach`:

```ts
        {
          provide: GymService,
          useValue: {
            getGymById: jest
              .fn()
              .mockResolvedValue({ id: mockGymId, timezone: 'Europe/Lisbon' }),
          },
        },
```

Give `buildPublishedClass()` a `startsAt` consistent with its existing `'2026-06-01'` / `'09:00'` (Lisbon is UTC+1 in June):

```ts
      startsAt: new Date('2026-06-01T08:00:00.000Z'),
```

Then append these tests inside the top-level describe:

```ts
  describe('startsAt recomputation', () => {
    it('recomputes startsAt when the date changes', async () => {
      const cls = buildPublishedClass();
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (classRepository.save as jest.Mock).mockImplementation(
        (entity: ClassEntity) => Promise.resolve(buildSavedResponse(entity)),
      );
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await handler.execute(
        new EditClassCommand(mockGymId, mockClassId, {
          scheduledDate: '2026-12-01',
        } as any),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      // December in Lisbon is UTC+0, so the same 09:00 wall clock is 09:00Z —
      // a different offset from the June original, which is the point.
      expect(saved.startsAt.toISOString()).toBe('2026-12-01T09:00:00.000Z');
    });

    it('recomputes startsAt when the time changes', async () => {
      const cls = buildPublishedClass();
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (classRepository.save as jest.Mock).mockImplementation(
        (entity: ClassEntity) => Promise.resolve(buildSavedResponse(entity)),
      );
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await handler.execute(
        new EditClassCommand(mockGymId, mockClassId, {
          scheduledTime: '18:15',
        } as any),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      expect(saved.startsAt.toISOString()).toBe('2026-06-01T17:15:00.000Z');
    });

    it('leaves startsAt untouched when neither date nor time changes', async () => {
      const cls = buildPublishedClass();
      const original = cls.startsAt;
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (classRepository.save as jest.Mock).mockImplementation(
        (entity: ClassEntity) => Promise.resolve(buildSavedResponse(entity)),
      );
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await handler.execute(
        new EditClassCommand(mockGymId, mockClassId, { capacity: 25 } as any),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      expect(saved.startsAt).toBe(original);
    });

    it('rejects a reschedule into a daylight-saving gap with a 400', async () => {
      const cls = buildPublishedClass();
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await expect(
        handler.execute(
          new EditClassCommand(mockGymId, mockClassId, {
            scheduledDate: '2026-03-29',
            scheduledTime: '01:30',
          } as any),
        ),
      ).rejects.toThrow(BadRequestException);

      expect(classRepository.save).not.toHaveBeenCalled();
    });
  });
```

**`EditClassCommand`'s constructor shape:** read `backend/src/commands/class/edit-class.command.ts` and construct it the way this suite's existing tests do — the `(gymId, classId, patch)` form above is a placeholder for whatever it actually declares.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx jest src/commands/class/handlers/edit-class.handler.spec.ts`
Expected: FAIL — first on the unresolvable `GymService` dependency if the provider was not added, then on `startsAt` never being recomputed.

- [ ] **Step 3: Implement**

In `backend/src/commands/class/handlers/edit-class.handler.ts`:

Add the imports:

```ts
import { GymService } from '../../../domain/gym/gym.service';
import { resolveZonedStart } from '../../../domain/shared/zoned-time';
```

Add the injection to the constructor (before `eventEmitter`, which is not `@Inject`-decorated):

```ts
    @Inject(GymService) private readonly gymService: GymService,
```

Immediately after the `rescheduled` / `relocated` computation and before `cls.lastModifiedAt = new Date();`, insert:

```ts
    if (rescheduled) {
      // The naive columns are the authored truth, so the derived instant is
      // recomputed from them whenever they move. NOT NULL cannot catch a stale
      // startsAt on an UPDATE — this is the only thing that does.
      const gym = await this.gymService.getGymById(command.gymId);
      if (!gym) {
        throw notFound(`Gym ${command.gymId} not found`);
      }
      try {
        cls.startsAt = resolveZonedStart(
          toCalendarDay(cls.scheduledDate),
          cls.scheduledTime,
          gym.timezone,
        );
      } catch (error) {
        throw invalidState(
          error instanceof Error ? error.message : 'Invalid scheduled date/time',
        );
      }

      // The old start time was already reminded about; the new one has not been.
      cls.reminderSentAt = null;
    }
```

Delete the now-duplicated standalone `if (rescheduled) { cls.reminderSentAt = null; }` block so the reset happens exactly once.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npx jest src/commands/class/handlers/edit-class.handler.spec.ts`
Expected: PASS.

- [ ] **Step 5: Run the whole backend unit suite**

Run: `cd backend && npx jest`
Expected: green. Any red suite is a fixture missing `timezone` on a mocked gym or `startsAt` on a mocked class — fix the fixture.

- [ ] **Step 6: Run the e2e suite**

Run: `cd backend && npm run test:e2e`
Expected: green. This is the first point since Task 2 at which e2e can pass, because all three write paths now set `startsAt`. If a suite fails with `null value in column "startsAt" violates not-null constraint`, a fourth write path exists that this plan did not find — report it rather than relaxing the constraint.

- [ ] **Step 7: Commit**

```bash
cd backend
git add src/commands/class/handlers/edit-class.handler.ts src/commands/class/handlers/edit-class.handler.spec.ts
git commit -m "feat(backend): recompute startsAt on a class reschedule"
```

---

### Task 6: `class-lifecycle.scheduler` reads `startsAt`

**Files:**
- Modify: `backend/src/domain/class/class-lifecycle.scheduler.ts`
- Test: `backend/src/domain/class/class-lifecycle.scheduler.spec.ts`

**Interfaces:**
- Consumes: `ClassEntity.startsAt` (Task 2).
- Produces: nothing. `BOOKING_CLOSE_MINUTES_BEFORE_START` keeps its current value and meaning.

- [ ] **Step 1: Write the failing test**

Append to `backend/src/domain/class/class-lifecycle.scheduler.spec.ts`, following the arrangement its existing tests use for `classRepository.getClassesByStates` and `saveMany`:

```ts
  describe('reads the resolved start instant', () => {
    it('transitions on startsAt and ignores the naive columns entirely', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-07-15T08:29:00.000Z'));

      // scheduledDate/Time say 09:30 and startsAt says 08:30Z, i.e. the gym is
      // at UTC+1. A UTC reading of the naive columns would put the start an
      // hour later and close booking an hour late; a server-local reading (the
      // pinned host is America/New_York, UTC-4) would put it four hours later.
      const cls = {
        id: 'class-1',
        state: 'published' as const,
        scheduledDate: '2026-07-15' as unknown as Date,
        scheduledTime: '09:30',
        startsAt: new Date('2026-07-15T08:30:00.000Z'),
        duration: 60,
      } as ClassEntity;

      (classRepository.getClassesByStates as jest.Mock).mockResolvedValue([cls]);
      (classRepository.saveMany as jest.Mock).mockResolvedValue([]);

      await scheduler.advanceClassStates();

      // 08:29Z is inside the 5-minute pre-start window, so booking closes now.
      expect(cls.state).toBe('booking_closed');

      jest.useRealTimers();
    });

    it('completes a class duration minutes after startsAt', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-07-15T09:31:00.000Z'));

      const cls = {
        id: 'class-2',
        state: 'in_progress' as const,
        scheduledDate: '2026-07-15' as unknown as Date,
        scheduledTime: '09:30',
        startsAt: new Date('2026-07-15T08:30:00.000Z'),
        duration: 60,
      } as ClassEntity;

      (classRepository.getClassesByStates as jest.Mock).mockResolvedValue([cls]);
      (classRepository.saveMany as jest.Mock).mockResolvedValue([]);

      await scheduler.advanceClassStates();

      expect(cls.state).toBe('completed');

      jest.useRealTimers();
    });
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx jest src/domain/class/class-lifecycle.scheduler.spec.ts`
Expected: FAIL — the scheduler reads the naive columns as UTC, so at `08:29Z` it thinks the class starts at `09:30Z` and leaves the state at `published`.

- [ ] **Step 3: Implement**

In `backend/src/domain/class/class-lifecycle.scheduler.ts`:

Delete the `toCalendarDay` import (it has no other use in this file) and the whole `buildScheduledStart` method, including its "Both values are stored in UTC in the database" comment — that claim was one of the four conflicting readings.

Replace the loop's first statement:

```ts
    for (const cls of candidates) {
      // The instant is resolved at write time in the gym's zone
      // (domain/shared/zoned-time.ts). This scheduler does no zone math.
      const scheduledStart = cls.startsAt;
```

Everything below it — `bookingCloseTime`, the three transitions, `completionTime` — is unchanged.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npx jest src/domain/class/class-lifecycle.scheduler.spec.ts`
Expected: PASS. Existing tests in the file that build a class with only `scheduledDate` / `scheduledTime` need a `startsAt` consistent with them; a UTC-equivalent value (`T${time}Z`) keeps their intent while making the dependency explicit.

- [ ] **Step 5: Commit**

```bash
cd backend
git add src/domain/class/class-lifecycle.scheduler.ts src/domain/class/class-lifecycle.scheduler.spec.ts
git commit -m "refactor(backend): drive class lifecycle transitions off startsAt"
```

---

### Task 7: `notification-reminder.scheduler` uses one instant window

**Files:**
- Modify: `backend/src/domain/notification/notification-reminder.scheduler.ts`
- Modify: `backend/src/domain/shared/calendar-day.ts`
- Test: `backend/src/domain/notification/notification-reminder.scheduler.spec.ts`
- Test: `backend/src/domain/shared/calendar-day.spec.ts`

**Interfaces:**
- Consumes: `ClassEntity.startsAt` (Task 2).
- Produces: `toLocalTimestamp` is **removed** from `domain/shared/calendar-day.ts`. `toCalendarDay` and `toPersistedCalendarDay` stay.

Because `startsAt` is absolute, one global query is now correct across gyms in different zones — the clearest payoff of resolving at write time.

- [ ] **Step 1: Write the failing tests**

In `backend/src/domain/notification/notification-reminder.scheduler.spec.ts`, add to `classInWindow` a `startsAt` and append:

```ts
  describe('window', () => {
    it('binds a plain instant window on startsAt and builds no wall-clock string', async () => {
      stubQuery([]);

      await scheduler.sendReminders();

      const windowClause = clauses.find((c) => c.includes('startsAt'));
      expect(windowClause).toBeDefined();
      expect(windowClause).toContain('BETWEEN');
      // No clause may add the naive columns together any more: that expression
      // is a wall clock with no zone, and comparing it to an instant is the bug
      // this whole change removes.
      expect(clauses.some((c) => c.includes('scheduledDate'))).toBe(false);
      expect(clauses.some((c) => c.includes('scheduledTime'))).toBe(false);
      // Real Dates, not formatted strings.
      expect(params.start).toBeInstanceOf(Date);
      expect(params.end).toBeInstanceOf(Date);
      expect(
        (params.end as Date).getTime() - (params.start as Date).getTime(),
      ).toBe(30 * 60 * 1000);
    });

    /**
     * The originating regression, off UTC. Under the pinned America/New_York
     * host the old code displaced the window by the server's offset, so it
     * selected classes that had already started and skipped the ones about to.
     * Both bounds now being instants makes the host zone irrelevant.
     */
    it('reminds a class 25 minutes out and not one 39 minutes past', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-07-15T12:00:00.000Z'));

      const soon = new Date('2026-07-15T12:25:00.000Z');
      const past = new Date('2026-07-15T11:21:00.000Z');

      stubQuery([]);
      await scheduler.sendReminders();

      const start = params.start as Date;
      const end = params.end as Date;
      expect(soon >= start && soon <= end).toBe(true);
      expect(past >= start && past <= end).toBe(false);

      jest.useRealTimers();
    });
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx jest src/domain/notification/notification-reminder.scheduler.spec.ts`
Expected: FAIL — no clause mentions `startsAt`, `params.start` is a string, and the `scheduledDate` clause is still present.

- [ ] **Step 3: Implement the scheduler change**

In `backend/src/domain/notification/notification-reminder.scheduler.ts`:

Delete the `toLocalTimestamp` import. Replace the `.andWhere(...)` window clause with:

```ts
      .andWhere('class."startsAt" BETWEEN :start AND :end', {
        // Both bounds are instants compared against an instant column, so this
        // single global query is correct for gyms in different zones. The zone
        // was already applied at write time (domain/shared/zoned-time.ts).
        start: now,
        end: reminderWindowEnd,
      })
```

- [ ] **Step 4: Remove `toLocalTimestamp`**

In `backend/src/domain/shared/calendar-day.ts`, delete the `toLocalTimestamp` function and its whole doc comment — this scheduler was its only caller, and approach A removed the class of comparison it existed for.

In `backend/src/domain/shared/calendar-day.spec.ts`, delete `toLocalTimestamp` from the import list and delete the entire `describe('toLocalTimestamp', ...)` block.

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd backend && npx jest src/domain/notification src/domain/shared`
Expected: PASS. Any other reference to `toLocalTimestamp` is a compile error — confirm with `cd backend && npx tsc --noEmit`.

- [ ] **Step 6: Commit**

```bash
cd backend
git add src/domain/notification/notification-reminder.scheduler.ts src/domain/notification/notification-reminder.scheduler.spec.ts src/domain/shared/calendar-day.ts src/domain/shared/calendar-day.spec.ts
git commit -m "refactor(backend): select reminders on one startsAt window"
```

---

### Task 8: Gym creation accepts a timezone

**Files:**
- Create: `backend/src/http/validators/is-iana-time-zone.validator.ts`
- Modify: `backend/src/commands/gym/dto/create-gym.dto.ts`
- Modify: `backend/src/commands/gym/create-gym.command.ts`
- Modify: `backend/src/commands/gym/handlers/create-gym.handler.ts`
- Modify: `backend/src/api/gym/gym.controller.ts`
- Test: `backend/src/commands/gym/handlers/create-gym.handler.spec.ts`
- Test: `backend/src/http/validators/is-iana-time-zone.validator.spec.ts`

**Interfaces:**
- Consumes: `isValidTimeZone` (Task 1), `GymEntity.timezone` (Task 2).
- Produces:
  - `@IsIanaTimeZone()` — a `class-validator` property decorator, used by both gym DTOs.
  - `CreateGymCommand` gains a fifth constructor parameter `readonly timezone: string | undefined`.
  - `CreateGymDto.timezone?: string`.

- [ ] **Step 1: Write the failing validator test**

Create `backend/src/http/validators/is-iana-time-zone.validator.spec.ts`:

```ts
import { validate } from 'class-validator';
import { IsIanaTimeZone } from './is-iana-time-zone.validator';

class Subject {
  @IsIanaTimeZone()
  timezone: string;
}

describe('IsIanaTimeZone', () => {
  it('accepts a real IANA zone', async () => {
    const subject = new Subject();
    subject.timezone = 'Europe/Lisbon';
    expect(await validate(subject)).toHaveLength(0);
  });

  it('rejects a typo, an offset, and a non-string', async () => {
    for (const value of ['Europe/Lisboa', '+01:00', 42 as unknown as string]) {
      const subject = new Subject();
      subject.timezone = value;
      const errors = await validate(subject);
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints?.isIanaTimeZone).toMatch(/IANA/i);
    }
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd backend && npx jest src/http/validators`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the validator**

Create `backend/src/http/validators/is-iana-time-zone.validator.ts`:

```ts
import { registerDecorator, ValidationOptions } from 'class-validator';
import { isValidTimeZone } from '../../domain/shared/zoned-time';

/**
 * Rejects anything `Intl` does not recognise as an IANA zone name.
 *
 * Validated at the boundary rather than trusted: a single typo'd zone stored on
 * a gym poisons every class-start resolution for that gym, and the failure
 * surfaces on some later class creation rather than on the request that caused
 * it.
 */
export function IsIanaTimeZone(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return function (object: object, propertyName: string | symbol): void {
    registerDecorator({
      name: 'isIanaTimeZone',
      target: object.constructor,
      propertyName: propertyName as string,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isValidTimeZone(value);
        },
        defaultMessage(): string {
          return '$property must be a valid IANA time zone name, e.g. Europe/Lisbon';
        },
      },
    });
  };
}
```

- [ ] **Step 4: Run it to verify it passes**

Run: `cd backend && npx jest src/http/validators`
Expected: PASS.

- [ ] **Step 5: Write the failing handler test**

Append to `backend/src/commands/gym/handlers/create-gym.handler.spec.ts`, following its existing arrangement (it already builds a `CreateGymCommand` at line 19 and mocks the gym and gym-staff repositories, `UserService`, and `AuthService`):

```ts
  it('stores the supplied timezone', async () => {
    // ...arrange as the suite's happy-path test does, with a command carrying
    // 'Europe/Lisbon' as its fifth argument...
    const saved = (gymRepository.save as jest.Mock).mock.calls[0][0];
    expect(saved.timezone).toBe('Europe/Lisbon');
  });

  it('falls back to Europe/Lisbon when no timezone is supplied', async () => {
    // ...same arrangement, command's timezone argument undefined...
    const saved = (gymRepository.save as jest.Mock).mock.calls[0][0];
    expect(saved.timezone).toBe('Europe/Lisbon');
  });
```

Fill both in against the suite's real mock variable names before running. The fallback exists for seeds and direct API callers, which is why it is asserted rather than left to the column default — a code path that relies on a DDL default is a code path nothing tests.

- [ ] **Step 6: Run it to verify it fails**

Run: `cd backend && npx jest src/commands/gym/handlers/create-gym.handler.spec.ts`
Expected: FAIL — `saved.timezone` is `undefined`, and `CreateGymCommand` takes four arguments.

- [ ] **Step 7: Implement**

`backend/src/commands/gym/create-gym.command.ts` — add the parameter:

```ts
export class CreateGymCommand implements ICommand {
  constructor(
    readonly userId: string,
    readonly name: string,
    readonly location: string,
    readonly description: string | undefined,
    readonly timezone: string | undefined,
  ) {}
}
```

`backend/src/commands/gym/dto/create-gym.dto.ts` — add the property and the import:

```ts
import { IsIanaTimeZone } from '../../../http/validators/is-iana-time-zone.validator';
```

```ts
  @ApiProperty({
    example: 'Europe/Lisbon',
    description:
      'IANA time zone the gym schedules in. The registration screen sends the ' +
      "browser's detected zone; omitted defaults to Europe/Lisbon.",
    required: false,
  })
  @IsOptional()
  @IsIanaTimeZone()
  timezone?: string;
```

`backend/src/commands/gym/handlers/create-gym.handler.ts` — set the column beside `location`:

```ts
    gym.location = command.location;
    // Every class this gym schedules is resolved in this zone. Europe/Lisbon
    // rather than UTC so a gym created without one (a seed, a direct API
    // caller) gets a zone that is plausibly right rather than merely defined.
    gym.timezone = command.timezone ?? 'Europe/Lisbon';
```

`backend/src/api/gym/gym.controller.ts` — pass it through:

```ts
    const command = new CreateGymCommand(
      userId,
      createGymDto.name,
      createGymDto.location,
      createGymDto.description,
      createGymDto.timezone,
    );
```

- [ ] **Step 8: Run tests to verify they pass**

Run: `cd backend && npx jest src/commands/gym src/http/validators && npx tsc --noEmit`
Expected: PASS and clean. Any other construction site of `CreateGymCommand` is a compile error; pass `undefined` there.

- [ ] **Step 9: Commit**

```bash
cd backend
git add src/http/validators src/commands/gym src/api/gym/gym.controller.ts
git commit -m "feat(backend): accept a gym timezone at registration"
```

---

### Task 9: Gym profile reads and updates the timezone

**Files:**
- Modify: `backend/src/commands/gym-configuration/dto/update-gym-profile.dto.ts`
- Modify: `backend/src/commands/gym-configuration/update-gym-profile.command.ts`
- Modify: `backend/src/commands/gym-configuration/handlers/update-gym-profile.handler.ts`
- Modify: `backend/src/queries/gym-configuration/dto/gym-profile.dto.ts`
- Modify: `backend/src/queries/gym-configuration/get-gym-profile.service.ts`
- Modify: `backend/src/api/gym-configuration/gym-profile.controller.ts`
- Test: `backend/src/commands/gym-configuration/handlers/update-gym-profile.handler.spec.ts`

**Interfaces:**
- Consumes: `resolveZonedStart` (Task 1), `IsIanaTimeZone` (Task 8), `GymEntity.timezone` and `ClassEntity.startsAt` (Task 2).
- Produces: `GymProfileDto.timezone: string`; `UpdateGymProfileCommand` gains a fifth parameter `readonly timezone?: string`.

Changing a gym's zone **recomputes `startsAt` for that gym's future classes.** This follows from the naive columns being the authored truth: an owner correcting a mis-detected zone means "my 09:30 classes were always 09:30 here", not "shift them all by an hour". Past classes are left alone — rewriting history serves nobody.

`gym-configuration.module.ts` already lists `ClassEntity` in `TypeOrmModule.forFeature`, so `@InjectRepository(ClassEntity)` works here with no wiring change.

- [ ] **Step 1: Write the failing tests**

Create or extend `backend/src/commands/gym-configuration/handlers/update-gym-profile.handler.spec.ts`. If the file does not exist, build it in this shape:

```ts
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateGymProfileHandler } from './update-gym-profile.handler';
import { UpdateGymProfileCommand } from '../update-gym-profile.command';
import { GymService } from '../../../domain/gym/gym.service';
import { GymEntity } from '../../../domain/gym/entities/gym.entity';
import { ClassEntity } from '../../../domain/class/entities/class.entity';

describe('UpdateGymProfileHandler', () => {
  let handler: UpdateGymProfileHandler;
  let gymService: { getGymById: jest.Mock; saveGym: jest.Mock };
  let classRepo: { find: jest.Mock; save: jest.Mock };

  const mockGymId = 'gym-123';

  function buildGym(timezone = 'Europe/Lisbon'): GymEntity {
    return {
      id: mockGymId,
      name: 'Box',
      description: null,
      location: 'Lisbon',
      logoUrl: null,
      ownerUserId: 'owner-1',
      status: 'active',
      timezone,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      lastModifiedAt: new Date('2026-01-01T00:00:00.000Z'),
    } as GymEntity;
  }

  beforeEach(async () => {
    gymService = {
      getGymById: jest.fn(),
      saveGym: jest.fn((gym: GymEntity) => Promise.resolve(gym)),
    };
    classRepo = { find: jest.fn().mockResolvedValue([]), save: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateGymProfileHandler,
        { provide: GymService, useValue: gymService },
        { provide: getRepositoryToken(ClassEntity), useValue: classRepo },
      ],
    }).compile();

    handler = module.get(UpdateGymProfileHandler);
  });

  it('returns the timezone in the profile', async () => {
    gymService.getGymById.mockResolvedValue(buildGym());

    const result = await handler.execute(
      new UpdateGymProfileCommand(mockGymId, 'New Name'),
    );

    expect(result.timezone).toBe('Europe/Lisbon');
  });

  it('recomputes startsAt for future classes when the timezone changes', async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));
    const future = {
      id: 'class-1',
      scheduledDate: '2026-07-15' as unknown as Date,
      scheduledTime: '09:30',
      startsAt: new Date('2026-07-15T08:30:00.000Z'),
      reminderSentAt: new Date('2026-07-15T08:00:00.000Z'),
    } as ClassEntity;
    classRepo.find.mockResolvedValue([future]);

    await handler.execute(
      new UpdateGymProfileCommand(
        mockGymId,
        undefined,
        undefined,
        undefined,
        'America/New_York',
      ),
    );

    // The wall clock is unchanged — 09:30 still means 09:30, now in New York
    // (UTC-4 in July) instead of Lisbon (UTC+1).
    expect(future.startsAt.toISOString()).toBe('2026-07-15T13:30:00.000Z');
    // The instant moved, so the reminder that already went out was for a start
    // time that no longer exists.
    expect(future.reminderSentAt).toBeNull();
    expect(classRepo.save).toHaveBeenCalledWith([future]);
  });

  it('does not touch classes when the timezone is unchanged', async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));

    await handler.execute(
      new UpdateGymProfileCommand(
        mockGymId,
        undefined,
        undefined,
        undefined,
        'Europe/Lisbon',
      ),
    );

    expect(classRepo.find).not.toHaveBeenCalled();
    expect(classRepo.save).not.toHaveBeenCalled();
  });

  it('leaves a class whose wall clock does not exist in the new zone alone', async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));
    const original = new Date('2026-03-08T06:30:00.000Z');
    const gapClass = {
      id: 'class-gap',
      // 02:30 does not exist in America/New_York on 2026-03-08.
      scheduledDate: '2026-03-08' as unknown as Date,
      scheduledTime: '02:30',
      startsAt: original,
      reminderSentAt: null,
    } as ClassEntity;
    classRepo.find.mockResolvedValue([gapClass]);

    await handler.execute(
      new UpdateGymProfileCommand(
        mockGymId,
        undefined,
        undefined,
        undefined,
        'America/New_York',
      ),
    );

    // The zone change still succeeds; this one class keeps its old instant
    // rather than the request failing for every other class in the gym.
    expect(gapClass.startsAt).toBe(original);
    expect(gymService.saveGym).toHaveBeenCalled();
  });

  it('404s an unknown gym', async () => {
    gymService.getGymById.mockResolvedValue(null);

    await expect(
      handler.execute(new UpdateGymProfileCommand('nope', 'X')),
    ).rejects.toThrow(NotFoundException);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npx jest src/commands/gym-configuration/handlers/update-gym-profile.handler.spec.ts`
Expected: FAIL — the handler takes no `ClassEntity` repository and `UpdateGymProfileCommand` has four parameters.

- [ ] **Step 3: Implement the DTOs and command**

`backend/src/commands/gym-configuration/update-gym-profile.command.ts`:

```ts
export class UpdateGymProfileCommand implements ICommand {
  constructor(
    readonly gymId: string,
    readonly name?: string,
    readonly description?: string,
    readonly location?: string,
    readonly timezone?: string,
  ) {}
}
```

`backend/src/commands/gym-configuration/dto/update-gym-profile.dto.ts` — add the import and property:

```ts
import { IsIanaTimeZone } from '../../../http/validators/is-iana-time-zone.validator';
```

```ts
  @ApiPropertyOptional({
    example: 'Europe/Lisbon',
    description:
      'IANA time zone the gym schedules in. Changing it recomputes the start ' +
      'instant of the gym’s future classes; the authored wall-clock times ' +
      'are left as they are.',
  })
  @IsOptional()
  @IsIanaTimeZone()
  timezone?: string;
```

`backend/src/queries/gym-configuration/dto/gym-profile.dto.ts` — add after `location`:

```ts
  @ApiProperty({
    example: 'Europe/Lisbon',
    description: 'IANA time zone the gym schedules in',
  })
  timezone: string;
```

`backend/src/queries/gym-configuration/get-gym-profile.service.ts` — include `timezone` in the returned object, matching the field order of `GymProfileDto`.

- [ ] **Step 4: Implement the handler**

Rewrite `backend/src/commands/gym-configuration/handlers/update-gym-profile.handler.ts`:

```ts
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { UpdateGymProfileCommand } from '../update-gym-profile.command';
import { GymService } from '../../../domain/gym/gym.service';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { GymProfileDto } from '../../../queries/gym-configuration/dto/gym-profile.dto';
import { toCalendarDay } from '../../../domain/shared/calendar-day';
import { resolveZonedStart } from '../../../domain/shared/zoned-time';

@CommandHandler(UpdateGymProfileCommand)
export class UpdateGymProfileHandler
  implements ICommandHandler<UpdateGymProfileCommand>
{
  private readonly logger = new Logger(UpdateGymProfileHandler.name);

  constructor(
    @Inject(GymService) private readonly gymService: GymService,
    @InjectRepository(ClassEntity)
    private readonly classRepo: Repository<ClassEntity>,
  ) {}

  async execute(command: UpdateGymProfileCommand): Promise<GymProfileDto> {
    const gym = await this.gymService.getGymById(command.gymId);

    if (!gym) {
      throw new NotFoundException(`Gym with id ${command.gymId} not found`);
    }

    if (command.name !== undefined) {
      gym.name = command.name;
    }

    if (command.description !== undefined) {
      gym.description = command.description;
    }

    if (command.location !== undefined) {
      gym.location = command.location;
    }

    const zoneChanged =
      command.timezone !== undefined && command.timezone !== gym.timezone;

    if (command.timezone !== undefined) {
      gym.timezone = command.timezone;
    }

    const saved = await this.gymService.saveGym(gym);

    if (zoneChanged) {
      await this.recomputeFutureClassStarts(saved.id, saved.timezone);
    }

    return {
      id: saved.id,
      name: saved.name,
      description: saved.description,
      location: saved.location,
      timezone: saved.timezone,
      status: saved.status,
      createdAt: saved.createdAt,
    };
  }

  /**
   * Re-derives `startsAt` for the gym's future classes after a zone change.
   *
   * The naive `scheduledDate` + `scheduledTime` are the authored truth, so an
   * owner correcting a mis-detected zone means "my 09:30 classes were always
   * 09:30 HERE" — the wall clock stays put and the instant moves. Past classes
   * are left untouched: rewriting history serves nobody, and their attendance
   * and results are already settled against the old instant.
   */
  private async recomputeFutureClassStarts(
    gymId: string,
    timezone: string,
  ): Promise<void> {
    const future = await this.classRepo.find({
      where: { gymId, startsAt: MoreThan(new Date()), deletedAt: IsNull() },
    });

    const changed: ClassEntity[] = [];

    for (const cls of future) {
      let resolved: Date;
      try {
        resolved = resolveZonedStart(
          toCalendarDay(cls.scheduledDate),
          cls.scheduledTime,
          timezone,
        );
      } catch {
        // That wall clock does not exist in the new zone (a daylight-saving
        // gap). Keep the old instant and log it: failing the whole zone change
        // over one class would leave the gym unable to fix a wrong zone at all.
        this.logger.warn(
          `[UpdateGymProfile] class ${cls.id} keeps its previous startsAt: ` +
            `${toCalendarDay(cls.scheduledDate)} ${cls.scheduledTime} does not ` +
            `exist in ${timezone}`,
        );
        continue;
      }

      if (resolved.getTime() !== cls.startsAt.getTime()) {
        cls.startsAt = resolved;
        // The instant moved, so any reminder already sent was for a start time
        // that no longer exists.
        cls.reminderSentAt = null;
        changed.push(cls);
      }
    }

    if (changed.length > 0) {
      await this.classRepo.save(changed);
      this.logger.log(
        `[UpdateGymProfile] recomputed startsAt for ${changed.length} future class(es) in gym ${gymId}`,
      );
    }
  }
}
```

- [ ] **Step 5: Update the controller**

In `backend/src/api/gym-configuration/gym-profile.controller.ts`, pass the field through and update the two Swagger descriptions that enumerate the editable fields:

```ts
    const command = new UpdateGymProfileCommand(
      gymId,
      updateGymProfileDto.name,
      updateGymProfileDto.description,
      updateGymProfileDto.location,
      updateGymProfileDto.timezone,
    );
```

`@ApiOperation` on `updateProfile`: `'Updates editable gym profile fields (name, description, location, timezone). Changing the timezone recomputes the start instant of the gym’s future classes. Returns the updated profile. Gym owners only.'`

`@ApiOperation` on `getProfile`: add `timezone` to the list of returned fields.

- [ ] **Step 6: Run tests to verify they pass**

Run: `cd backend && npx jest src/commands/gym-configuration src/queries/gym-configuration && npx tsc --noEmit`
Expected: PASS and clean. Existing tests asserting a whole `GymProfileDto` need `timezone` added.

- [ ] **Step 7: Verify the Swagger schema live**

```bash
cd backend && npm run start:dev
```

Open http://localhost:3000/api-docs and confirm: `GymProfileDto` shows a required `timezone`, `UpdateGymProfileDto` shows an optional `timezone`, and `CreateGymDto` shows an optional `timezone` with the `Europe/Lisbon` example. Stop the server afterwards.

- [ ] **Step 8: Run the full backend suites**

```bash
cd backend && npx jest && npm run test:e2e
```

Expected: both green.

- [ ] **Step 9: Commit**

```bash
cd backend
git add src/commands/gym-configuration src/queries/gym-configuration src/api/gym-configuration/gym-profile.controller.ts
git commit -m "feat(backend): surface and edit the gym timezone"
```

---

### Task 10: Frontend — detect on registration, edit in settings

**Files:**
- Create: `frontend/constants/timezones.ts`
- Modify: `frontend/app/gym-setup.tsx`
- Modify: `frontend/app/gym-settings/ProfileTab.tsx`
- Regenerate: `frontend/types/api.gen.ts`
- Test: `frontend/app/gym-settings/__tests__/ProfileTab.test.tsx` (create)

**Interfaces:**
- Consumes: `components['schemas']['GymProfileDto'].timezone` and `UpdateGymProfileDto.timezone` from the regenerated types (Task 9's Swagger).
- Produces: `COMMON_TIME_ZONES: SelectItem[]` from `frontend/constants/timezones.ts`.

- [ ] **Step 1: Regenerate the API types**

With the backend running (`cd backend && npm run start:dev`):

```bash
cd frontend && npm run generate:api-types
```

Then confirm the field landed:

```bash
cd frontend && grep -n "timezone" types/api.gen.ts | head
```

Expected: `timezone` appears on `GymProfileDto`, `UpdateGymProfileDto`, and `CreateGymDto`. If it does not, the backend Swagger decorators are wrong — go back to Tasks 8/9 rather than hand-editing `api.gen.ts`.

- [ ] **Step 2: Create the picker list**

Create `frontend/constants/timezones.ts`:

```ts
import type { SelectItem } from '@/components/cleanink/SelectField';

/**
 * The zones offered in the gym-settings picker.
 *
 * A curated list rather than the full IANA set: `Intl.supportedValuesOf` is not
 * dependable across Hermes versions, and 400-odd rows is a worse picker than 30
 * plausible ones. A gym whose stored zone is outside this list is still handled
 * — ProfileTab prepends the current value so it is always selectable.
 */
export const COMMON_TIME_ZONES: SelectItem[] = [
  { id: 'Europe/Lisbon', label: 'Lisbon (Europe/Lisbon)' },
  { id: 'Europe/London', label: 'London (Europe/London)' },
  { id: 'Europe/Madrid', label: 'Madrid (Europe/Madrid)' },
  { id: 'Europe/Paris', label: 'Paris (Europe/Paris)' },
  { id: 'Europe/Berlin', label: 'Berlin (Europe/Berlin)' },
  { id: 'Europe/Amsterdam', label: 'Amsterdam (Europe/Amsterdam)' },
  { id: 'Europe/Zurich', label: 'Zurich (Europe/Zurich)' },
  { id: 'Europe/Rome', label: 'Rome (Europe/Rome)' },
  { id: 'Europe/Warsaw', label: 'Warsaw (Europe/Warsaw)' },
  { id: 'Europe/Athens', label: 'Athens (Europe/Athens)' },
  { id: 'Europe/Dublin', label: 'Dublin (Europe/Dublin)' },
  { id: 'Atlantic/Azores', label: 'Azores (Atlantic/Azores)' },
  { id: 'Atlantic/Madeira', label: 'Madeira (Atlantic/Madeira)' },
  { id: 'America/New_York', label: 'New York (America/New_York)' },
  { id: 'America/Chicago', label: 'Chicago (America/Chicago)' },
  { id: 'America/Denver', label: 'Denver (America/Denver)' },
  { id: 'America/Los_Angeles', label: 'Los Angeles (America/Los_Angeles)' },
  { id: 'America/Toronto', label: 'Toronto (America/Toronto)' },
  { id: 'America/Sao_Paulo', label: 'São Paulo (America/Sao_Paulo)' },
  { id: 'America/Mexico_City', label: 'Mexico City (America/Mexico_City)' },
  { id: 'America/Bogota', label: 'Bogotá (America/Bogota)' },
  { id: 'America/Buenos_Aires', label: 'Buenos Aires (America/Buenos_Aires)' },
  { id: 'Africa/Luanda', label: 'Luanda (Africa/Luanda)' },
  { id: 'Africa/Johannesburg', label: 'Johannesburg (Africa/Johannesburg)' },
  { id: 'Africa/Lagos', label: 'Lagos (Africa/Lagos)' },
  { id: 'Africa/Cairo', label: 'Cairo (Africa/Cairo)' },
  { id: 'Asia/Dubai', label: 'Dubai (Asia/Dubai)' },
  { id: 'Asia/Kolkata', label: 'Kolkata (Asia/Kolkata)' },
  { id: 'Asia/Singapore', label: 'Singapore (Asia/Singapore)' },
  { id: 'Asia/Tokyo', label: 'Tokyo (Asia/Tokyo)' },
  { id: 'Australia/Sydney', label: 'Sydney (Australia/Sydney)' },
  { id: 'Australia/Adelaide', label: 'Adelaide (Australia/Adelaide)' },
  { id: 'Pacific/Auckland', label: 'Auckland (Pacific/Auckland)' },
  { id: 'UTC', label: 'UTC' },
];

/**
 * The zone this device is in, or 'Europe/Lisbon' if the runtime will not say.
 * Used to pre-fill gym registration.
 */
export function detectTimeZone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Lisbon'
    );
  } catch {
    return 'Europe/Lisbon';
  }
}
```

- [ ] **Step 3: Send the detected zone from gym registration**

In `frontend/app/gym-setup.tsx`, import the helper:

```ts
import { detectTimeZone } from '@/constants/timezones';
```

and add the field to the create-gym body in `handleSubmit`:

```ts
        {
          name: wizardState.basics.name.trim(),
          location: wizardState.basics.location.trim(),
          description: wizardState.basics.description.trim(),
          // The gym almost always schedules in the zone its owner is sitting in.
          // Wrong for an owner registering while travelling, which is why the
          // settings tab can change it.
          timezone: detectTimeZone(),
        },
```

No new wizard step and no new input: the wizard is already four steps and the detected value is right in nearly every case.

- [ ] **Step 4: Write the failing ProfileTab test**

Create `frontend/app/gym-settings/__tests__/ProfileTab.test.tsx`. Follow the mocking conventions of a neighbouring suite — `frontend/app/gym-settings/__tests__/SpacesTab.test.tsx` is the closest shape (same `createApiClient` mock, same `@testing-library/react-native` render) — and pin the responsive register, because jsdom reports 750px and an unpinned suite silently tests the mobile layout only.

```tsx
  it('renders the gym timezone and saves a change', async () => {
    // Arrange: mock GET /api/gyms/:id/profile to return
    // { ..., timezone: 'Europe/Lisbon' }; render; open the Time Zone select;
    // choose 'America/New_York'; press Save Changes.
    // Assert: the PATCH body contains timezone: 'America/New_York'.
  });

  it('offers a stored zone that is outside the curated list', async () => {
    // Arrange: profile timezone 'Indian/Mauritius' (not in COMMON_TIME_ZONES).
    // Assert: the select's trigger shows it, and it is present as an option —
    // otherwise opening the picker would silently discard the gym's real zone.
  });
```

Fill both in against the neighbouring suite's helpers before running.

- [ ] **Step 5: Run it to verify it fails**

Run: `cd frontend && npx jest app/gym-settings/__tests__/ProfileTab.test.tsx`
Expected: FAIL — there is no timezone control.

- [ ] **Step 6: Implement the ProfileTab field**

In `frontend/app/gym-settings/ProfileTab.tsx`:

Add to the imports:

```ts
import { Text, Button, StatusChip, SelectField } from '@/components/cleanink';
import { COMMON_TIME_ZONES } from '@/constants/timezones';
```

Add state beside `location`:

```ts
  const [timezone, setTimezone] = useState('');
```

Include it in `isDirty`:

```ts
  const isDirty =
    profile !== null &&
    (name !== profile.name ||
      description !== resolveDescription(profile.description) ||
      location !== profile.location ||
      timezone !== profile.timezone);
```

Set it in both `fetchProfile` and `handleSave` wherever `setLocation` is called, and add it to the PATCH body and to `handleSave`'s dependency array:

```ts
      const body: UpdateGymProfileDto = { name, description, location, timezone };
```

Offer the stored zone even when it is outside the curated list:

```ts
  /**
   * The picker rows. A gym whose stored zone is not in the curated list still
   * has to be able to see and keep it, so the current value is prepended when
   * missing — otherwise opening the picker would offer no row matching the
   * gym's actual zone.
   */
  const timezoneItems = useMemo(() => {
    if (!timezone || COMMON_TIME_ZONES.some((item) => item.id === timezone)) {
      return COMMON_TIME_ZONES;
    }
    return [{ id: timezone, label: timezone }, ...COMMON_TIME_ZONES];
  }, [timezone]);
```

(add `useMemo` to the `react` import) and render the field directly after the Location `fieldGroup`:

```tsx
        <SelectField
          label="Time Zone"
          items={timezoneItems}
          selectedId={timezone}
          onSelect={setTimezone}
          fetchState={{ status: 'success', data: timezoneItems }}
          testID="gym-timezone-select"
        />
```

`SelectField` renders its own label, so it replaces the `Text` + `TextInput` pair rather than sitting inside a `fieldGroup`. The desktop variant is a floating menu that overlays later rows, so this field must be stacked above the rows below it — follow the `zIndex` pattern the other screens using `SelectField` already apply.

Keep the One Accent Rule intact: **Save Changes** stays the single `primary` on this tab, and the select's selection reads through weight and a check glyph, never crimson.

- [ ] **Step 7: Run tests and typecheck**

```bash
cd frontend && npx jest && npx tsc --noEmit
```

Expected: both green.

- [ ] **Step 8: Live-verify at both registers**

With backend and frontend running, log in as a gym owner and open Gym Settings → Profile. Screenshot-review at desktop **1280×832** and mobile **390×844**:

- the Time Zone select shows the gym's current zone
- the desktop menu overlays the rows beneath it rather than being clipped
- the mobile bottom sheet opens over a dimmed backdrop
- changing the zone enables Save Changes, and after saving the value persists across a reload
- exactly one crimson element is visible per view

Then verify the recompute end to end: note a future class's time in the schedule, change the gym's zone by several hours, and confirm the class's **wall-clock time is unchanged** in the UI while the lifecycle/reminder behaviour follows the new zone. Confirm the instant actually moved:

```bash
docker exec crossfit_postgres psql -U postgres -d crossfit_box_dev -c \
  'SELECT "scheduledDate", "scheduledTime", "startsAt" FROM classes ORDER BY "startsAt" DESC LIMIT 5;'
```

- [ ] **Step 9: Commit**

```bash
cd /Users/joao.chaves/Documents/crossfit-app
git add frontend/constants/timezones.ts frontend/app/gym-setup.tsx frontend/app/gym-settings/ProfileTab.tsx frontend/app/gym-settings/__tests__/ProfileTab.test.tsx frontend/types/api.gen.ts
git commit -m "feat(frontend): detect and edit the gym timezone"
```

---

### Task 11: Documentation and board

**Files:**
- Modify: `docs/product/DATA_MODEL.md`
- Modify: `docs/DECISIONS.md`
- Modify: `docs/log/archive/PROJECT_STATE-through-2026-11.md`

**Interfaces:**
- Consumes: everything above.
- Produces: nothing in code.

Per CLAUDE.md, Tier 1 docs are updated for a new invariant and a resolved ambiguity — which this is — and never for implementation detail.

- [ ] **Step 1: Update `docs/product/DATA_MODEL.md`**

In the `Gym` entity section, add `timezone` (varchar, NOT NULL, IANA name, default `Europe/Lisbon`) with the invariant: **every `scheduledDate` + `scheduledTime` in the gym is interpreted in this zone.**

In the `Class` entity section, add `startsAt` (timestamptz, NOT NULL) with the invariant: **derived from `scheduledDate` + `scheduledTime` in the gym's timezone at write time; the naive columns are the authored truth and `startsAt` is never the source.** Note that changing a gym's timezone recomputes it for future classes only.

Match the surrounding formatting exactly; do not restructure the document.

- [ ] **Step 2: Update `docs/DECISIONS.md`**

Add one decision entry dated 2026-08-25, in the file's existing format, recording: a gym's timezone is a per-tenant product field, not deployment configuration; IANA names, not offsets; detected at registration and editable in settings; the fallback is `Europe/Lisbon`; the wall clock is resolved into a stored instant at write time; a nonexistent wall clock is a 400, except in a recurring series where the affected occurrence is skipped and reported; an ambiguous fall-back wall clock resolves to the standard-time occurrence.

Link the design spec `docs/log/specs/2026-08-25-per-gym-timezone-design.md` for the rejected alternatives rather than restating them.

- [ ] **Step 3: Update `docs/log/archive/PROJECT_STATE-through-2026-11.md`**

Record the per-gym timezone work as shipped, with the commit range. Note the two filed follow-ups that this plan deliberately did **not** do:

1. Expose `startsAt` on the class DTOs and remove the frontend's `timeZone: 'UTC'` formatting workarounds in `(tabs)/schedule.tsx` and `members.tsx`.
2. `membership-renewal.scheduler.ts` still carries the same server-local assumption in a comment; it reads no class time and no gym zone, so it is a separate question.

- [ ] **Step 4: Final verification**

```bash
cd backend && npx tsc --noEmit && npx jest && npm run test:e2e && npm run schema:check
cd ../frontend && npx tsc --noEmit && npx jest
```

Expected: all green. Report the actual pass counts.

- [ ] **Step 5: Commit**

```bash
cd /Users/joao.chaves/Documents/crossfit-app
git add docs/product/DATA_MODEL.md docs/DECISIONS.md docs/log/archive/PROJECT_STATE-through-2026-11.md
git commit -m "docs: record the per-gym timezone decision and data model"
```

- [ ] **Step 6: Move the Trello card**

Move card `wYpu7bvL` from 📋 Backlog to 🔍 To Verify with a comment listing the commits from Tasks 1–11 and what was verified live (the settings picker at both registers, the future-class recompute against SQL). Do not mark it ✅ Verified — that happens on a separate live pass.

---

## Self-Review

**Spec coverage:**

| Spec section | Task |
|---|---|
| `gyms.timezone` column, IANA, `Europe/Lisbon` default | 2 |
| `classes.startsAt timestamptz NOT NULL`, nullable→backfill→NOT NULL in one migration | 2 |
| SQL backfill via `AT TIME ZONE` | 2 (Step 3) |
| `resolveZonedStart` 4-step algorithm | 1 |
| `toLocalTimestamp` deleted | 7 |
| Write path `create-class` | 3 |
| Write path `create-recurring-classes`, DST-gap occurrence skipped + reported | 4 |
| Write path `edit-class` (+ `GymService` injection) | 5 |
| Both past-checks unified | 3 + 4 |
| `invalidState()` → 400 on gap | 3, 5 |
| Read path `class-lifecycle.scheduler` | 6 |
| Read path `notification-reminder.scheduler`, one global window | 7 |
| `create-gym.dto` optional timezone | 8 |
| `update-gym-profile` command/DTO/handler/controller + `GymProfileDto` | 9 |
| IANA validation → 400 on both DTOs | 8 (validator), 9 (applied) |
| Swagger decorators + `generate:api-types` | 9 (Step 7), 10 (Step 1) |
| Recompute future classes on zone change | 9 |
| Resolver unit tests (summer/winter, gap, ambiguous, no-DST, UTC, half-hour) | 1 |
| `globalSetup` TZ pin asserted | 1 (Step 1, first test) |
| Mutation proof: second offset pass | 1 (Step 5) |
| Mutation proof: existence verification | 1 (Step 6) |
| Originating reminder regression test | 7 |
| `schema:check` | 2 (Step 6), 11 (Step 4) |
| e2e run | 5, 9, 11 |
| Frontend detect + settings picker | 10 |
| Out of scope: class DTO `startsAt`, frontend UTC workarounds, membership-renewal | 11 (Step 3, recorded as follow-ups) |
| `DATA_MODEL.md` + `DECISIONS.md` entries | 11 |

No spec requirement is unassigned. One spec claim was corrected against measured behaviour (ambiguous wall clock resolves to the standard-time, not the DST-side, occurrence) and is called out under Global Constraints.

**Type consistency:** `resolveZonedStart(day, time, timeZone): Date` and `isValidTimeZone(value): boolean` are used with those exact names and signatures in Tasks 3, 4, 5, 8, 9. `GymEntity.timezone: string` and `ClassEntity.startsAt: Date` are used consistently. `CreateGymCommand` gains its fifth parameter in Task 8 and is constructed with five arguments in the same task. `UpdateGymProfileCommand` gains its fifth parameter in Task 9 and every construction in that task's tests and controller passes five. `skippedInvalidTime` is spelled identically in the DTO, both returns, and the tests. `COMMON_TIME_ZONES` / `detectTimeZone` are defined in Task 10 Step 2 and used in Steps 3 and 6.

**Known soft spots, called out rather than papered over:** Tasks 4, 8, and 10 contain test bodies that must be completed against the existing suites' own fixture helpers, because inventing a second mocking style beside an established one is worse than a short instruction to follow the first. Each such block says explicitly what to assert and why. Two dates (`2099-03-29`, `2026-03-29`) carry a verification note because a DST transition date is a fact about the tzdata, not something to assume.
