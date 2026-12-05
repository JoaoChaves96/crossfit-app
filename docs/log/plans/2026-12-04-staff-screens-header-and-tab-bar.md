> **History, not authority.** The plan as written on 2026-12-04. What is true now lives in
> `docs/STATUS.md` and `docs/DECISIONS.md`.

# Staff screens: athlete header and bottom tabs, gym name in every drawer: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** On mobile, owner and coach screens look like the athlete's: same header, same five bottom tabs; every drawer starts with the gym name.

**Architecture:** Three small shared pieces (`MobileHeader`, `MobileTabBar`, a gym-name drawer header) composed by each staff screen. The tab screens and their navigator stay as they are.

**Tech Stack:** Expo / React Native Web, expo-router, jest + testing-library.

**Spec:** `docs/log/specs/2026-12-04-staff-are-athletes-and-unified-nav-design.md` (see "Amendment, 2026-12-04")

## Global Constraints

- Mobile only; desktop (rail on staff screens, top nav for athletes) must not change.
- Tokens from `constants/design.ts`, cleanink primitives, `Text` primitive for all text, no raw hex, no legacy `theme.ts`, hairline-first, one accent per view.
- Bottom tab icons, labels and testIDs (`tab-<key>`) match `app/(tabs)/_layout.tsx`: schedule, my-bookings, training-history, records, profile; keys/labels `nav.schedule`, `nav.tabBookings`, `nav.tabTraining`, `nav.records`, `nav.profile`.
- Header order: NavButton leftmost, then gym name (GymMenu), bell; page title and action below.
- Any new text via `t()` in all 8 files of `frontend/locales/`.
- Existing `activeItem` keys for `NavButton`/`AppSidebar` are unchanged.
- Nothing is committed by implementers; the owner commits.

## Review Focus

- Content never hidden behind the bottom bar; screens that scroll still reach their last item (Task 2, 3, 4).
- Gym name missing or long: header and drawer header truncate, never wrap the layout (Task 1).
- Desktop render of every touched screen has no `MobileTabBar` and no `MobileHeader` (Tasks 2-4).
- A staff user on the gym switcher: gym name follows the current gym (Task 1).

---

### Task 1: Shared pieces: MobileHeader, MobileTabBar, drawer gym-name header

**Files:**
- Create: `frontend/components/MobileHeader.tsx`, `frontend/components/MobileTabBar.tsx`
- Modify: `frontend/components/AppSidebar.tsx` (drawer header), `frontend/components/GymMenu.tsx` only if it cannot take the gym name from the caller
- Test: `frontend/__tests__/MobileChrome.test.tsx`, update `frontend/__tests__/AppSidebar.test.tsx` / `AppSidebar-staff.test.tsx` for the header change

**Interfaces:**
- Consumes: `NavButton({ activeItem?: string })`, `GymMenu({ gymName: string, nameStyle? })`, `NotificationBell`, `useGym()` (find how the current gym's name is exposed; `GET /api/me/gyms` feeds it) , `useRouter`.
- Produces: `MobileHeader({ activeItem?: string, right?: React.ReactNode })` rendering `[NavButton, GymMenu(current gym name), flex spacer, NotificationBell, right]` in one row, `testID="mobile-header"`. `MobileTabBar()` rendering the five tabs (icon + label via `IconSymbol` like the layout) as a bottom bar with the layout's surface, hairline top border and safe-area bottom inset, no active tab, `testID="mobile-tab-bar"`, each item `testID="tab-<key>"`, press -> `router.push('/(tabs)/<key>')`. Both render nothing on desktop (`useResponsiveLayout().isDesktop`).

- [ ] **Step 1: Failing tests** in `MobileChrome.test.tsx` (mobile register pinned, jsdom is 750px): `'MobileHeader renders NavButton before the gym name and the bell'`, `'MobileHeader shows the current gym name'`, `'MobileHeader renders nothing on desktop'`, `'MobileTabBar renders the five tabs with the layout testIDs and labels'`, `'pressing a tab pushes /(tabs)/<key>'` (hoisted push mock), `'MobileTabBar renders nothing on desktop'`; update the AppSidebar tests: `'the mobile drawer starts with the gym name for athlete, coach and owner'`, `'the owner drawer no longer shows the BoxOps logo; the desktop rail still does'`.
- [ ] **Step 2: Run** `cd frontend && npx jest MobileChrome AppSidebar` — Expected FAIL.
- [ ] **Step 3: Implement** `MobileHeader` and `MobileTabBar` as specified (long gym names truncate with `numberOfLines={1}`); in `AppSidebar` replace the mobile drawer's logo header with the current gym name (`Text`, strong weight, one line, truncated) for every role; the desktop `DesktopNav` rail keeps its BoxOps logo.
- [ ] **Step 4: Run** `npx jest MobileChrome AppSidebar nav-consistency` and `npx tsc --noEmit` — Expected PASS, clean (fix nav-consistency expectations that referenced the removed owner logo in the drawer; do not weaken).

### Task 2: Staff screens, batch 1: schedule-dashboard, class-management, members, coaches

**Files:**
- Modify: `frontend/app/schedule-dashboard.tsx`, `frontend/app/class-management/index.tsx`, `frontend/app/members.tsx`, `frontend/app/coaches.tsx` (and their screen-styles if needed)
- Test: extend `frontend/__tests__/nav-consistency.test.tsx`; update the four screens' existing tests

**Interfaces:**
- Consumes: `MobileHeader({ activeItem, right })`, `MobileTabBar()` from Task 1; the existing `activeItem` keys (`schedule-dashboard`, `class-management`, `members`, `coaches`).
- Produces: no new exports.

- [ ] **Step 1: Failing tests** in `nav-consistency.test.tsx`: for each of the four screens on mobile `'<screen> renders MobileHeader above its title'`, `'<screen> renders MobileTabBar'`, and on desktop `'<screen> renders neither'`.
- [ ] **Step 2: Run** `cd frontend && npx jest nav-consistency` — Expected FAIL.
- [ ] **Step 3: Implement** per screen on mobile: replace the current header row with `MobileHeader` (pass the screen's existing top-right action, such as the `+`, as `right` only if it was in the same row; otherwise keep it beside the title), keep the page title and subtitle below it, end the screen with `MobileTabBar` outside the scroll area so it stays pinned and the content scrolls above it. Desktop layout untouched.
- [ ] **Step 4: Run** the four screens' own tests, `npx jest nav-consistency` and `npx tsc --noEmit` — Expected PASS, clean. Update existing tests without weakening assertions.

### Task 3: Staff screens, batch 2: invites, announcements, gym-settings, coach-classes

Same as Task 2 for `frontend/app/invites.tsx`, `announcements.tsx`, `gym-settings/index.tsx`, `coach-classes.tsx` with `activeItem` keys `invites`, `announcements`, `settings`, `coach-classes`.

**Files:** the four screens above (and screen-styles if needed); tests as in Task 2.

**Interfaces:**
- Consumes: `MobileHeader`, `MobileTabBar` from Task 1.
- Produces: none.

- [ ] **Step 1: Failing tests** in `nav-consistency.test.tsx` as in Task 2 for these four screens.
- [ ] **Step 2: Run** `cd frontend && npx jest nav-consistency` — Expected FAIL.
- [ ] **Step 3: Implement** as in Task 2 Step 3.
- [ ] **Step 4: Run** the screens' own tests, `npx jest nav-consistency`, `npx tsc --noEmit` — Expected PASS, clean.

### Task 4: Flow screens keep their back header and gain the tabs: create-class, coach-class-details, coach-mark-attendance

**Files:**
- Modify: `frontend/app/create-class.tsx`, `frontend/app/coach-class-details.tsx`, `frontend/app/coach-mark-attendance.tsx` (and screen-styles if needed)
- Test: extend `frontend/__tests__/nav-consistency.test.tsx` and the screens' own tests

**Interfaces:**
- Consumes: `MobileTabBar()` from Task 1. Keep the existing `[NavButton, back]` header.
- Produces: none.

- [ ] **Step 1: Failing tests:** `'<screen> renders MobileTabBar on mobile and not on desktop'`, plus `'the existing [NavButton, back] header is unchanged'` (keep the render-order test green).
- [ ] **Step 2: Run** `cd frontend && npx jest nav-consistency` — Expected FAIL.
- [ ] **Step 3: Implement:** add `MobileTabBar` pinned at the bottom of each screen outside the scroll area; make sure primary buttons at the bottom of a form (create-class's submit) are not covered and the content scrolls above the bar.
- [ ] **Step 4: Run** the full `npx jest` and `npx tsc --noEmit` — Expected all green. Then live review at 390x844 and 1280x832 as owner, coach and athlete (controller does this).
