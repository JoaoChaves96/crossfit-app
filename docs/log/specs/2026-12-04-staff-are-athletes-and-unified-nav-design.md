> **History, not authority.** This is the design as agreed on 2026-12-04. What is true now lives in
> `docs/STATUS.md` and `docs/DECISIONS.md`; the code wins if they disagree.

# Staff are athletes, and one navigation for every role: design

Status: **draft, awaiting owner approval.** Nothing is built.
Closes item 3 of the 2026-12-03 UX backlog.

## Intent

Owners and coaches are also athletes of their own gym: they attend classes and keep a training
history. Today the app treats them as a different kind of user, so the mobile navigation differs by
role (button side, menu contents, tab bar). The owner wants one app: the athlete's five bottom tabs
(Schedule, Bookings, Training, Records, Profile) for every role, with the role's extra destinations
behind the sidebar button.

## Approaches (for "staff become athletes")

- **A. Create rows.** A membership plus a hidden plan row when a gym is created or a coach joins.
  Rejected: a new gym has no plans, plans carry price, expiry and auto-roll, it pollutes the member
  list and counts, and existing staff need a backfill.
- **B. Implicit (chosen by the owner, 2026-12-04).** An active owner or coach of a gym counts as an
  athlete there, with every class type and no plan. No rows, no backfill, a disabled coach loses it
  automatically.

## Finding that shrinks B

Most of B already exists. Booking skips the membership and plan checks for owner and coach
(`book-class.handler.ts`), class programming already admits both, and the history, booking and
results routes already list `['athlete', 'owner', 'coach']`. The one real gap is
`ClassScheduleService.getClassScheduleForAthlete`: the route admits staff, then the service throws
403 because it requires an active membership and plan. So the backend change is one branch.

## Backend

- In `getClassScheduleForAthlete`, if the user is an active owner or coach of `gymId`
  (`GymStaffService`), return the unfiltered schedule (the existing owner read, `planExpiresAt: null`).
  Otherwise unchanged.
- Staff keep the owner/coach privileges they already have; this only adds the athlete view.
- Tenant isolation: the staff check is bound to the route `gymId`. A staff member of gym A asking for
  gym B's schedule still gets 403. Proved with a mutation-checked cross-gym test and a
  disabled-coach test.
- Not changed: member lists and plan counts (staff are not rows), the renewal scheduler, the
  `athlete` role in `RolesGuard`.

## Frontend navigation (proposal, to be confirmed)

- Mobile: every role gets the same five bottom tabs.
- One sidebar button, top-left, on every screen. The athlete's menu is the tab destinations; owners
  and coaches see those plus their role's extras (owner: schedule dashboard, class management,
  members, coaches, announcements, gym settings; coach: assigned classes).
- Fix the outliers found in the audit: `class-management` (button top-right, partial menu) and the
  detail screens that have no menu.
- Desktop keeps its top nav; it only needs the same destination list.
- Built with the `impeccable` skill against `frontend/DESIGN.md`, composing existing cleanink
  primitives, tokens only. New text goes through `t()` in all eight locales.
- Verify at 1280x832 and 390x844, tsc, full jest.

## Goals, non-goals

- Goals: one navigation rule; staff can book, see their schedule and history in their own gym.
- Non-goals: staff appearing in the member list, staff having a plan, a role switcher, changing
  desktop layout, payments.
- Anti-goal: a staff user gaining any access to another gym, or owner/coach powers being lost.

## Open for the builder

- Exact sidebar item order and grouping.
- Whether the sidebar is the existing `OwnerNavDrawer` generalised, or a new shared component.
- Whether `/profile` stays inside the tab group on non-athlete routes.

## Order of work

1. Backend branch plus tests, `docs/DECISIONS.md` entry.
2. Navigation, screen by screen, starting from the shared sidebar.

## Amendment, 2026-12-04 (owner feedback after the first build)

The first build only swapped the hamburger on owner and coach screens, so on mobile they still looked
different from the athlete's: a title-only header and no bottom tabs. Decided with the owner:

- On mobile every owner and coach screen gets the athlete header (hamburger, gym name with its
  switcher, bell), the page title and its action (for example `+`) underneath, and the athlete's five
  bottom tabs. Flow screens that have a back button (create-class, class detail, mark attendance) keep
  their `[hamburger, back]` header and gain the bottom tabs.
- The bottom tabs on those screens have no active tab; pressing one opens that tab screen.
- Every mobile drawer, for every role, starts with the gym name. It replaces the "BoxOps" logo that only
  the owner's drawer had. The desktop rail is unchanged (it keeps the BoxOps logo).
