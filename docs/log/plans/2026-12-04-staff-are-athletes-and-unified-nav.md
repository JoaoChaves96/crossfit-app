> **History, not authority.** The plan as written on 2026-12-04. What is true now lives in
> `docs/STATUS.md` and `docs/DECISIONS.md`.

# Staff are athletes, and one navigation for every role: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Active owners and coaches see and use the athlete schedule of their own gym, and every role gets the athlete's five mobile tabs with one sidebar button holding the role's extras.

**Architecture:** Backend: one branch in `ClassScheduleService.getClassScheduleForAthlete` (implicit athlete, no rows). Frontend: one shared role-aware sidebar replaces the per-role sidebar wiring, mounted by one shared header button on every screen.

**Tech Stack:** NestJS, TypeORM, Jest; Expo / React Native Web, expo-router, jest + testing-library.

**Spec:** `docs/log/specs/2026-12-04-staff-are-athletes-and-unified-nav-design.md`

## Global Constraints

- Every query bound to `gymId`; the staff check uses the route `gymId` (never the JWT's).
- No new membership or plan rows; member lists and plan counts unchanged.
- Frontend: tokens from `constants/design.ts`, cleanink primitives, all text through `Text`, one accent per view, no raw hex, no legacy `theme.ts`.
- Every new string in all 8 files in `frontend/locales/` (parity test).
- Swagger text for the schedule route updated if its wording changes.
- Verify at 1280x832 and 390x844. Commit only on the owner's go-ahead.

## Review Focus

- Staff of gym A requests gym B's schedule: 403 (Task 1).
- Disabled coach requests their gym's athlete schedule: 403 (Task 1).
- Owner who is also a plain athlete in a second gym keeps the plan filter there (Task 1).
- Staff schedule shows `planExpiresAt: null`, so no "plan covers through" note (Task 1, Task 3).
- Desktop width keeps its top nav untouched (Task 3).

---

### Task 1: Staff see the athlete schedule

**Files:**
- Modify: `backend/src/queries/class/class-schedule.service.ts` (`getClassScheduleForAthlete`, ~L55)
- Test: `backend/src/queries/class/class-schedule.service.spec.ts`
- Test: backend e2e for the schedule route (find with `grep -rl "classes" backend/test`), cross-gym case

**Interfaces:**
- Consumes: `GymStaffService.isGymOwner(userId, gymId)`, `GymStaffService.isCoach(userId, gymId)` (both already injected as `gymStaffService`); `getClassScheduleForOwner(gymId)`.
- Produces: `getClassScheduleForAthlete(gymId, userId)` unchanged signature; for staff returns the owner read (`planExpiresAt: null`).

- [ ] **Step 1: Failing unit tests** in the spec: `'returns the unfiltered schedule for an active owner with no membership'`, `'... for an active coach with no membership'` (both assert no `ForbiddenException`, `planExpiresAt === null`, all non-archived classes returned), `'still throws 403 for a non-staff user without a membership'`, `'a user who is staff and also an athlete of another gym keeps the plan filter in that other gym'` (staff checks mocked false for that gymId).
- [ ] **Step 2: Run** `cd backend && npx jest class-schedule.service -t staff` — Expected: FAIL (403 thrown).
- [ ] **Step 3: Implement** at the top of `getClassScheduleForAthlete`: if `isGymOwner || isCoach` for `(athleteUserId, gymId)`, `return this.getClassScheduleForOwner(gymId)`; else fall through unchanged. Update the Swagger description on the controller route only if now inaccurate.
- [ ] **Step 4: e2e** (fixture shape: the two-gym member from `project_two_gym_dev_fixture` pattern): coach of gym A gets 200 on gym A, 403 on gym B; disabled coach gets 403. Run the e2e suite for that file; Expected PASS.
- [ ] **Step 5: Mutation proof:** temporarily drop the `gymId` from the staff check (or make it always true) and confirm the cross-gym e2e fails; restore. Run the FULL backend jest suite; Expected green.
- [ ] **Step 6: Live check** against local backend (:3100, `scripts/dev-token.sh <owner email>`): owner token gets 200 from `GET /api/gyms/:gymId/classes`; then confirm staff can book a class, see it in my-bookings, and log a result. Report anything that 403s (the spec only read guards for those routes).
- [ ] **Step 7: Docs and commit (on go-ahead):** append the decision to `docs/DECISIONS.md` with its index row ("Active owners and coaches are implicit athletes of their gym; no membership rows"); LOG entry. Commit `feat(backend): owners and coaches see the athlete schedule of their own gym`.

### Task 2: One role-aware sidebar and one header button

**Files:**
- Create: `frontend/components/AppSidebar.tsx` (menu content) and `frontend/components/NavButton.tsx` (top-left trigger that opens `OwnerNavDrawer`'s drawer shell with `AppSidebar` inside)
- Modify: `frontend/components/OwnerSidebar.tsx`, `CoachSidebar.tsx` (items kept as data; widgets removed once unused), `ClassManagementSidebar.tsx`
- Test: `frontend/__tests__/AppSidebar.test.tsx`

**Interfaces:**
- Consumes: `OWNER_NAV_ITEMS` / `COACH_NAV_ITEMS` (existing item shapes), the current gym role from `useGym`.
- Produces: `AppSidebar({ role: 'athlete'|'coach'|'owner', activeItem?: string, onNavigate(href): void })`. Athlete: the five tab destinations. Coach: those plus coach extras. Owner: those plus owner extras (schedule dashboard, class management, members, coaches, announcements, gym settings). `NavButton({ activeItem?: string })` reads role itself.

- [ ] **Step 1: Failing tests** `'athlete sees only the five tab destinations'`, `'coach sees the five plus assigned classes'`, `'owner sees the five plus every owner destination'`, `'marks activeItem'`, `'navigating calls onNavigate with the item href'`.
- [ ] **Step 2: Run** `cd frontend && npx jest AppSidebar` — Expected FAIL.
- [ ] **Step 3: Implement** `AppSidebar` from existing item data and cleanink primitives, following `OwnerSidebar`'s shape; `NavButton` using the existing hamburger icon and `OwnerNavDrawer`. Dedupe items (a destination appears once).
- [ ] **Step 4: Run** `npx jest AppSidebar` and `npx tsc --noEmit` — Expected PASS, clean.
- [ ] **Step 5: Commit (on go-ahead)** `feat(frontend): one role-aware sidebar and nav button`.

### Task 3: Same bottom tabs for every role, sidebar on every screen

**Files:**
- Modify: `frontend/app/(tabs)/_layout.tsx`, `components/DesktopTopNav.tsx`, `components/GymMenu.tsx` (as needed to share the destination list), screens listed below
- Modify (swap in `NavButton`, button top-left): `app/schedule-dashboard.tsx`, `app/class-management/index.tsx` (move from top-right, back stays reachable), `app/coach-classes.tsx`, `app/coach-class-details.tsx`, `app/coach-mark-attendance.tsx`, `app/create-class.tsx`, `app/members.tsx`, `app/coaches.tsx`, `app/invites.tsx`, `app/announcements.tsx`, `app/gym-settings/index.tsx`, and the `(tabs)` screens' headers
- Modify: `app/index.tsx` only if a role's landing needs to change (default: leave)
- Test: update the existing tests of each touched screen; add `frontend/__tests__/nav-consistency.test.tsx`

**Interfaces:**
- Consumes: `NavButton`, `AppSidebar` from Task 2.
- Produces: no new exports.

- [ ] **Step 1: Failing test** `nav-consistency.test.tsx`, mobile register pinned (jsdom is 750px): `'owner, coach and athlete render the same five bottom tabs'`, and for each screen above `'renders NavButton'`. Include `'desktop keeps the top nav and renders no bottom tabs'`.
- [ ] **Step 2: Run** `npx jest nav-consistency` — Expected FAIL.
- [ ] **Step 3: Implement** the tab bar for all roles, swap the per-screen sidebar wiring for `NavButton`, delete now-unused wiring (`OwnerNavDrawer` usage inside screens, partial `ClassManagementSidebar`). Staff schedule must show no plan-cutoff note (`planExpiresAt: null` already hides it).
- [ ] **Step 4: New strings:** any label added gets a key in `locales/en.json` and the same key in the other seven files; `npx jest locales.parity` Expected PASS.
- [ ] **Step 5: Full gate:** `npx tsc --noEmit`, `npx jest` (full) Expected green.
- [ ] **Step 6: Live review** at 390x844 and 1280x832 as owner, coach and athlete (`password123`): same tabs, button in the same place, owner extras present, nothing athlete-only 403s for staff. Fix findings before committing.
- [ ] **Step 7: Docs and commit (on go-ahead):** LOG entry, one-line STATUS edit (nav and staff-as-athlete), tick PRE_PROD only if an item closes, update memory `project_ux_bugs_backlog_2026_12_03.md` (all three items done). `bash scripts/check-doc-links.sh` exits 0. Commit `feat(frontend): same bottom tabs and sidebar button for every role`.

---

Self-review: spec coverage: backend branch (T1), tenant tests (T1), sidebar rule (T2), tab/outlier fixes (T3), docs and decision (T1, T3). Names consistent across tasks (`AppSidebar`, `NavButton`).
