> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Find a Box, Slice 1 (Search) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A logged-in person can search boxes by name or location text; an owner decides whether the box is listed.

**Architecture:** A `gyms.listed` boolean (default false) is set through the existing update-profile command. A new read-only `GET /api/gyms/search` returns a fixed public projection of `listed AND active` gyms. A new `find-box` screen calls it, reached from the no-gym screen and the profile tab. No geocoding, no map, no external provider (that is slice 2).

**Tech Stack:** NestJS + TypeORM + PostgreSQL (migration, e2e specs), Expo / React Native Web (jest, Playwright), i18next (8 locales).

**Spec:** `docs/log/specs/2026-12-06-find-a-box-design.md`. Decision: "A Box Is Findable Only When Its Owner Lists It" in `docs/DECISIONS.md`.

## Global Constraints

- `gyms.listed`: boolean, NOT NULL, default `false`. Existing gyms must not appear after the migration.
- A gym is returned only when `listed = true AND status = 'active'`.
- `GET /api/gyms/search?q=`: JWT required, no gym guard. `q` trimmed, minimum 2 characters (400 below), case-insensitive substring on `name` or `location`, `%` `_` `\` matched literally. At most 20 results, ordered by `name`.
- Result projection is exactly `{ id, name, description, location, logoUrl }`. Nothing else from the row.
- Card line: "Ask this box to add you with your email." No contact details, no "request to join".
- Every new string in all eight locales with identical `{{placeholders}}` (`docs/dev/TRANSLATIONS.md`); new drafts flagged for native review.
- Swagger decorators on every endpoint and DTO property; a nullable `@ApiProperty` needs an explicit `type:`. Frontend types come from `npm run generate:api-types`, never hand-written.
- Frontend follows `frontend/DESIGN.md`: tokens from `constants/design.ts`, primitives from `components/cleanink/`, all text through `Text`. One accent per view; this screen needs none, results stay quiet.
- Run backend jest and the e2e specs with Node 24 (`export PATH=$HOME/.nvm/versions/node/v24.8.0/bin:$PATH`). Backend e2e owns `crossfit_box_api_e2e`; never point it at the dev DB.
- Commit only on the owner's go-ahead (`CLAUDE.md`). Steps that say "Commit" mean: stage and show the diff, then wait.

## Review Focus

- `q` that is only spaces, or a 10,000-character string: 400, not a slow query (cap at 100 characters, my call).
- Accented text ("Ginasio" vs "Ginásio"): v1 matches case-insensitively only, not accent-insensitively. Known limit, noted in code.
- Owner switches the box off: it disappears from the very next search (no caching layer).
- A searcher who already belongs to a listed box still sees it with the "ask to add you" line. Accepted for v1.
- Fast typing: only the response to the latest query may render (debounce, and ignore out-of-order replies).
- A gym with `description: null` or `logoUrl: null` renders without error.

---

### Task 1: The `listed` setting (backend)

**Files:**
- Create: `backend/src/migrations/1788861600000-ListedGyms.ts`
- Modify: `backend/src/domain/gym/entities/gym.entity.ts`, `backend/src/commands/gym-configuration/dto/update-gym-profile.dto.ts`, `backend/src/commands/gym-configuration/update-gym-profile.command.ts`, `backend/src/commands/gym-configuration/handlers/update-gym-profile.handler.ts`, `backend/src/queries/gym-configuration/dto/gym-profile.dto.ts`, `backend/src/queries/gym-configuration/get-gym-profile.service.ts`, `backend/src/api/gym-configuration/gym-profile.controller.ts`
- Test: `backend/test/gym-configuration.e2e-spec.ts` (extend)

**Interfaces:**
- Produces: `GymEntity.listed: boolean`; `GymProfileDto.listed: boolean`; `UpdateGymProfileDto.listed?: boolean`; `UpdateGymProfileCommand` gains a last constructor parameter `readonly listed?: boolean`.

- [ ] **Step 1: Write the failing tests** in `gym-configuration.e2e-spec.ts`, following that file's existing profile tests: `GET profile returns listed false for a new gym`; `PATCH profile {listed:true} as owner returns listed true and a later GET agrees`; `PATCH profile {listed:"yes"} is 400`; `PATCH profile {listed:true} as a coach is 403`.
- [ ] **Step 2: Run** `npx jest --config test/jest-e2e.json test/gym-configuration.e2e-spec.ts -t listed` (use the repo's e2e jest command from `docs/dev/LOCAL_DEV.md`). Expected: FAIL, `listed` undefined.
- [ ] **Step 3: Implement.** Column `@Column('boolean', { default: false }) listed: boolean` on the entity. Migration `ListedGyms1788861600000`: `ALTER TABLE "gyms" ADD "listed" boolean NOT NULL DEFAULT false`, `down` drops it (same shape as `1788775200000-InvitePlan.ts`). DTO field `@ApiPropertyOptional` + `@IsOptional() @IsBoolean()`. Pass it through the controller into the command, set it in the handler (only when defined) and return it from both the handler result and `GetGymProfileService.getProfile`. Update the PATCH `@ApiOperation` description to mention it.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then the full backend jest and e2e suites (a sibling spec can hide a red); expected all green.
- [ ] **Step 5: Commit** `feat: an owner can list the box in search (off by default)`.

### Task 2: The search endpoint (backend)

**Files:**
- Create: `backend/src/queries/gym-search/search-gyms.service.ts`, `backend/src/queries/gym-search/dto/gym-search-result.dto.ts`, `backend/src/queries/gym-search/dto/search-gyms-query.dto.ts`, `backend/src/api/gym/gym-search.controller.ts`
- Modify: the module that provides `GymController` (register the controller and service)
- Test: `backend/test/gym-search.e2e-spec.ts`

**Interfaces:**
- Consumes: `GymEntity.listed` from Task 1.
- Produces: `GET /api/gyms/search?q=` returning `GymSearchResultDto[]`; `SearchGymsService.search(q: string): Promise<GymSearchResultDto[]>`; `GymSearchResultDto { id: string; name: string; description: string | null; location: string; logoUrl: string | null }`; `SearchGymsQueryDto { q: string }`.

- [ ] **Step 1: Write the failing e2e spec** `gym-search.e2e-spec.ts` with a fixture of five gyms in `crossfit_box_api_e2e`: listed+active "Alpha CrossFit" (location "Lisboa"), listed+active "Beta Box" ("Porto, Lisboa Rd"), unlisted+active, listed+`pending_approval`, listed+`suspended`. Tests:
  - `returns only listed active gyms` (search a string all five share; expect exactly the two).
  - `returns exactly the public projection`: `Object.keys(result[0]).sort()` equals `['description','id','location','logoUrl','name']`.
  - `matches name or location, case-insensitively` (`alpha` and `LISBOA`).
  - `orders by name`.
  - `treats % and _ literally`: `q=%%` returns `[]`; `q=_l` returns only a gym whose text contains `_l`.
  - `400 for q shorter than 2 after trim, for whitespace-only, and for more than 100 characters`.
  - `401 without a token`; `200 for a user with no gym membership` (a plain registered user token).
  - `caps at 20`: seed 21 matching listed gyms, expect length 20.
- [ ] **Step 2: Run** the spec. Expected: FAIL (404 on the route).
- [ ] **Step 3: Implement.** `SearchGymsQueryDto`: `q` with `@Transform` trim, `@IsString() @MinLength(2) @MaxLength(100)`, used via `@Query(new ValidationPipe({ transform: true }))` (an inline `@Query()` type literal validates nothing). Service builds a QueryBuilder on `GymEntity` selecting only the five projection columns, `WHERE listed = true AND status = 'active' AND (name ILIKE :p ESCAPE '\' OR location ILIKE :p ESCAPE '\')`, escaping `\`, `%`, `_` in `q` before wrapping in `%…%`, `ORDER BY name ASC`, `LIMIT 20`. Controller `@Controller('/api/gyms')`, `@UseGuards(JwtAuthGuard)`, `@Get('search')`, with `@ApiOperation`, `@ApiQuery`, `@ApiResponse` 200/400/401. Add a one-line `shortcut:` comment that matching is not accent-insensitive.
- [ ] **Step 4: Run** the spec: PASS. **Mutation proof** (tenant/security rule): remove the `listed` condition, then the `status` condition, then the column projection, each time confirming a named test goes red, then restore. Run the full suites.
- [ ] **Step 5: Verify Swagger** at the local backend's `/api-docs` shows the route and DTOs. Commit `feat: search for listed boxes by name or location`.

### Task 3: The owner's switch (frontend)

**Files:**
- Modify: `frontend/components/gym-settings/ProfileTab.tsx`, all eight `frontend/locales/*.json`, `frontend/types/api.gen.ts` (regenerated)
- Test: `frontend/__tests__/ProfileTab.test.tsx` (extend)

**Interfaces:**
- Consumes: `GymProfileDto.listed`, `UpdateGymProfileDto.listed` (regenerate types first: start a backend from the current source on a free port and run `npx openapi-typescript http://localhost:<port>/api-docs-json -o types/api.gen.ts`; port 3000 may be Grafana and an old server may sit on 3100).
- Produces: locale keys `owner.settings.profile.listed` ("List my box in search") and `owner.settings.profile.listedHelp` ("When on, anyone with an account can find this box by name or location. Off by default.").

- [ ] **Step 1: Write failing tests** in `ProfileTab.test.tsx` (the suite already pins both registers; keep that): `shows the list-in-search switch off when listed is false`; `turning it on and saving PATCHes {listed:true} along with the other fields`; `the switch alone makes the form dirty`.
- [ ] **Step 2: Run** `npx jest __tests__/ProfileTab.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Add `listed` state next to `name`/`description`, include it in `isDirty`, the PATCH body and the post-save sync. Control: the existing `SegmentedToggle` primitive (two options, On/Off, labels from `t()`), with the help text as quiet `meta` text under it. Add both keys to all eight locales (drafts for the seven non-English files, flagged in `docs/dev/TRANSLATIONS.md` for native review).
- [ ] **Step 4: Run** `npx jest __tests__/ProfileTab.test.tsx __tests__/i18n` and `npx tsc --noEmit`. Expected: PASS, clean.
- [ ] **Step 5: Commit** `feat(frontend): owner switch to list the box in search`.

### Task 4: The Find a box screen (frontend)

**Files:**
- Create: `frontend/app/find-box.tsx`, `frontend/screen-styles/find-box.styles.ts`, `frontend/__tests__/find-box.test.tsx`
- Modify: `frontend/app/_layout.tsx` (register `find-box` with `headerShown: false` like `announcements`), `frontend/app/no-gym.tsx` (a quiet button above Log Out), `frontend/app/(tabs)/profile.tsx` (a quiet button), all eight `frontend/locales/*.json`

**Interfaces:**
- Consumes: `GET /api/gyms/search?q=` and its `GymSearchResultDto` (from the regenerated `api.gen.ts`: `components['schemas']['GymSearchResultDto']`).
- Produces: route `/find-box`; locale keys `findBox.cta` ("Find a box"), `findBox.title` ("Find a box"), `findBox.searchPlaceholder` ("Box name or place"), `findBox.hint` ("Type at least 2 letters."), `findBox.empty` ("No boxes found. Boxes only appear here when their owner lists them."), `findBox.askToBeAdded` ("Ask this box to add you with your email."), `findBox.failed` ("We couldn't search right now. Try again.").

- [ ] **Step 1: Write failing tests** in `find-box.test.tsx` (mock `@/utils/api-client` and pin `useResponsiveLayout` in both registers, as `ProfileTab.test.tsx` does): `shows the hint and makes no request under 2 letters`; `searches after the debounce and renders name, location and the ask-to-be-added line`; `a reply for an older query never overwrites a newer one` (resolve the first request after the second); `shows the empty copy for an empty result`; `shows the failed copy when the request rejects`; `renders a gym with null description and null logoUrl`; plus in `no-gym` tests: `the Find a box button navigates to /find-box`.
- [ ] **Step 2: Run** `npx jest __tests__/find-box.test.tsx`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `FindBoxScreen`. Follow `app/announcements.tsx` for the shell (`SafeScreen`, `DesktopNav` / `MobileHeader` as that screen does where a user has a gym; the no-gym user has no tabs, so render the plain screen without nav when there is no gym, as `no-gym.tsx` does). Search field with a 300 ms debounce, trimmed query, requests only at 2+ characters, a request counter so only the latest reply is applied, result cards using `Text`, `Avatar`-style logo fallback to initials if the primitive supports it (else name only). Card shows name, location, description if present, and `findBox.askToBeAdded` as quiet meta text. No crimson on the screen. All strings through `t()`, keys above in all eight locales.
- [ ] **Step 4: Run** `npx jest` (whole frontend suite), `npx tsc --noEmit`. Expected: green, clean. Then a live review at 1280×832 and 390×844 (backend on a free port, web on :8081, seeded data with one gym switched to listed).
- [ ] **Step 5: Commit** `feat(frontend): find a box by name or place`.

### Task 5: Journey, docs, close-out

**Files:**
- Create: `frontend/e2e/journeys/20-find-a-box.spec.ts` (follow the numbering and fixtures of journeys 1–19)
- Modify: `docs/log/LOG.md`, `docs/STATUS.md`, `docs/dev/TRANSLATIONS.md` (flag the new drafts)

- [ ] **Step 1: Write the journey:** the owner turns on "List my box in search" and saves; a user with no gym opens Find a box from the no-gym screen, types part of the box name, sees the box and the ask-to-be-added line; the owner turns it off; the same search finds nothing.
- [ ] **Step 2: Run** the new journey, then the full Playwright suite (Node 24; e2e owns `crossfit_box_e2e`). Expected: all green, 20 journeys.
- [ ] **Step 3: Docs.** One dated, at-most-three-line entry in `docs/log/LOG.md` with commit refs; add a "Find a box" row to the "What exists" table in `docs/STATUS.md`, and a line under "Not built" for the map and nearby view ("slice 2 of the 2026-12-06 design"); `bash scripts/check-doc-links.sh` exits 0.
- [ ] **Step 4: Commit** `docs: find a box slice 1` and wait for the owner's go-ahead before any push.
