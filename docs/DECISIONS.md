# Decisions

Every binding decision for this project, in one place. Where a decision conflicts with an earlier
document or an assumption, **the decision wins**. Entries below are verbatim from the two logs this
file replaces (the old product decision log, and the old infrastructure, auth and security
log), grouped by area, with entries from the first log before those from the second
within each area. An entry is marked *superseded* only when its own text says so. New decisions are
appended to the end of their area and added to the index.

| Decision | Area | Date | Status |
|---|---|---|---|
| Class Recurrence | Product and domain | - | superseded by "A Recurring Series Can Be Cancelled Or Edited From A Class Onward" |
| Waitlist Promotion | Product and domain | - | active |
| Absence Does Not Promote | Product and domain | - | active |
| Booking Close Lead Time | Product and domain | - | active |
| Result Logging Window | Product and domain | - | active |
| Programming Authorship | Product and domain | - | active |
| Owners May Transition Any Class | Product and domain | - | active |
| Programming Content Shape | Product and domain | - | active |
| Gym Registration Approval | Product and domain | - | active |
| Owner Gym Context After Creation | Product and domain | - | active |
| One Gym Per Owner | Product and domain | - | active |
| Minimum Gym Configuration | Product and domain | - | active |
| Owners as Coaches | Product and domain | - | active |
| Membership Plan Expiry | Product and domain | - | active |
| Membership Renewal Is Per-Member Auto-Roll (Opt-Out) | Product and domain | - | active |
| Class Visibility Is Bounded by Plan Expiry | Product and domain | - | active |
| An Auto-Roll Plan Is Judged By Its Derived Expiry | Product and domain | - | active |
| Membership Expiry Dates Render In UTC | Product and domain | - | active |
| An Owner May Assign A Plan To A Suspended Member | Product and domain | - | active |
| Coach Invites Require Acceptance | Product and domain | - | active |
| Gym Context Is Switchable | Product and domain | - | active |
| Gym Suspension Is A Read-Only Freeze | Product and domain | - | active |
| Suspension Is An Operator Action, Not An In-App Command | Product and domain | 2026-12-01 | active |
| A Gym's Timezone Is A Per-Tenant Field | Product and domain | - | active |
| Booking State | Product and domain | - | active |
| Cancel Booking | Product and domain | - | active |
| Alerts | Product and domain | - | active |
| Next Feature Phase: Minimal Gym Owner | Product and domain | 2026-04-21 | superseded |
| The Product Is Named BoxOps, Never CrossFit Box | Product and domain | 2026-08-22 | active |
| The Renewal Scheduler Stays Server-Local | Product and domain | 2026-11-28 | active |
| Personal Records Belong To The Athlete, Not To A Gym | Product and domain | 2026-11-30 | active |
| A Profile Photo Belongs To The User And Lives In Public R2 | Product and domain | 2026-12-02 | active |
| Announcements Are Notification-Only, Owner-Sent, And Cannot Be Retracted | Product and domain | 2026-12-02 | active |
| Language Is A Per-Person Setting, Not A Per-Gym One | Product and domain | 2026-12-03 | active |
| Gym- And User-Authored Text Is Never Translated | Product and domain | 2026-12-03 | active |
| A Null Locale Means Unchosen, And The Client Syncs The Device Language Once | Product and domain | 2026-12-03 | active |
| A Recurring Series Can Be Cancelled Or Edited From A Class Onward | Product and domain | 2026-12-03 | active |
| Active Staff Are Implicit Athletes Of Their Own Gym | Product and domain | 2026-12-04 | active |
| Every Role Gets The Athlete's Five Tabs; Role Extras Live In One Sidebar | Product and domain | 2026-12-04 | active |
| One Schedule For Every Role; Class Management Opens From A Class | Product and domain | 2026-12-04 | active |
| Athletes See Who Is Booked In A Class They Can See | Product and domain | 2026-12-04 | active |
| A Recurring Series May Span Up To 1 Year | Product and domain | 2026-12-05 | active |
| A Plan Chosen At Invite Time Starts On Acceptance, Owner Only | Product and domain | 2026-12-06 | active |
| A Box Is Findable Only When Its Owner Lists It | Product and domain | 2026-12-07 | active |
| A Listed Box's Pin Comes From Mapbox Permanent Geocoding And Exists Only While It Is Listed | Product and domain | 2026-12-07 | active |
| A Box's Avatar Belongs To The Box, Is Set By Its Owner, And Lives In Public R2 | Product and domain | 2026-12-08 | active |
| Payment Tracking Is Manual, Owner-Only And Append-Only, With Void | Product and domain | 2026-12-09 | active |
| Marking A Member Paid Turns Their Auto-Renew Off | Product and domain | 2026-12-09 | active |
| New Plan Assignments Default To Auto-Renew Off | Product and domain | 2026-12-09 | active |
| BoxOps Is Paid By The Box, Not By The Box's Members | Product and domain | 2026-12-09 | active |
| Auth Model | Auth and security | - | active |
| Security Audit Results | Auth and security | 2026-04-21 | active |
| Reset Tokens Are Stored Hashed, Unlike Invite Tokens | Auth and security | 2026-08-22 | active |
| A Password Reset Revokes No Existing Sessions | Auth and security | 2026-08-22 | active |
| A Wrong Current Password Is 400, Not 401 | Auth and security | 2026-08-23 | active |
| The "Your Password Was Changed" Email Carries No Link | Auth and security | 2026-08-23 | active |
| An Account Is Unusable Until Its Email Is Verified | Auth and security | 2026-12-05 | active |
| Google Sign-In Merges By Verified Email; Linking An Unverified Account Clears Its Password | Auth and security | 2026-12-05 | active |
| API Docs Are Private In Production | Auth and security | 2026-11-28 | active |
| Schema Changes Travel With A Migration | Infrastructure and staging | - | active |
| Staging Provisioning: Fly `fra`, not `mad` | Infrastructure and staging | 2026-08-21 | active |
| Staging Database Is `boxops_staging` | Infrastructure and staging | 2026-08-21 | active |
| Neon Add-Ons Are Declined | Infrastructure and staging | 2026-08-21 | active |
| Staging TLS Is Encrypted But Not Yet Authenticated | Infrastructure and staging | 2026-08-21 | superseded |
| `api.boxops.dev` Is Unproxied | Infrastructure and staging | 2026-08-21 | active |
| No Exported Asset May Sit Under a `node_modules` Path | Infrastructure and staging | 2026-08-21 | active |
| Post-Deploy Verification Is a Read-Only Smoke Test, Not the Full Journey Suite | Infrastructure and staging | 2026-08-21 | active |
| Resend Is The Email Provider | Infrastructure and staging | 2026-08-21 | active |
| Invite Delivery Reports Status Synchronously, With No Send Log | Infrastructure and staging | 2026-08-21 | active |
| Impeccable Is the Design Source of Truth (Pencil Retired) | Frontend and design | - | active |
| On Mobile Every Staff Screen Names Itself In The Header; The Drawer's Gym Name Is The Switcher | Frontend and design | 2026-12-07 | active |

# Area: Product and domain

## Class Recurrence

MVP supports single-session classes only.
There is no concept of recurring series or bulk edits.

## Waitlist Promotion

Waitlist promotion is automatic and immediate.
No confirmation or acceptance window is required.

## Absence Does Not Promote

Marking an athlete **absent does not promote** a waitlisted athlete. Promotion
happens only when a booking is **cancelled**.

Rationale: attendance can only be marked once the class is `in_progress` or
`completed`, so promoting on absence added an athlete to a session that was
already underway or finished. They were not at the gym, were never notified
(that path never emitted `waitlist.promoted`), and could not log a result
anyway — LogResult requires a `present = true` attendance record they did not
have. The promotion produced a booking for a class the athlete never attended
and gave them nothing in return.

Rules:

- `CancelBooking` remains the only promotion path, and is guarded on class
  state = `published` — the booking window, where a freed spot is still usable.
- `MarkAttendance` performs no booking mutations at all.
- No-show consequences (strikes, fees, flags) are **not** in MVP scope. Removing
  the promotion does not record a no-show; it only stops falsely filling the seat.
- The waitlist therefore resolves **only during the booking window**. `CancelBooking`
  is the sole promotion path and rejects any class past `published`, so once a class
  reaches `booking_closed` no seat can be freed and no promotion can occur — the
  waitlist is inert from that point on, including for the whole of `in_progress`.
  That dead window is the booking-close lead time, **5 minutes** (see "Booking Close
  Lead Time").
  This is accepted: a seat freed after booking has closed is one no athlete could
  plan around. A waitlisted athlete who is not promoted before the window shuts
  simply does not get in, and their booking stays `waitlisted`.
- Consequently, extending cancellation into `booking_closed` and expiring
  never-promoted `waitlisted` bookings are both **out of scope** here. The first is
  a late-cancellation policy question (it needs a cutoff MVP has not defined), the
  second is record hygiene with no user-visible effect.

## Booking Close Lead Time

Booking closes **5 minutes** before a class starts. `published → booking_closed` is
automatic, driven by the every-minute lifecycle scheduler.

Rationale: this lead time is exactly how long the waitlist is inert. Cancellation is
the only promotion path and it rejects any class past `published`, so a seat freed
inside this window can never be reassigned. It was previously 30 minutes, which meant
a booked athlete dropping out in the last half hour left their seat unusable while a
waitlisted athlete was available. Five minutes shrinks that dead window to the point
where a freed seat genuinely could not have been filled anyway.

Rules:

- The value is a single constant in `class-lifecycle.scheduler.ts`. It is **not**
  gym-configurable in MVP; every gym gets the same lead time. "Configured freeze
  time" in `USER_JOURNEYS.md` describes the mechanism, not a per-gym setting.
- It is unrelated to the class-reminder lead time (also 30 minutes, in
  `notification-reminder.scheduler.ts`), which stays as it is. The two constants
  coincided only by accident.

## Result Logging Window

Athletes can create and edit results for completed classes
until the class is archived.

## Programming Authorship

Gym owners may create and edit class programming, not only the assigned coach.

This resolves a conflict between two Tier 1 documents:

- `MVP_SCREENS.md` lists "Edit programming" among the Class Management actions,
  which is an owner screen.
- `DATA_MODEL.md` assigns programming to the Coach role ("Coaches decide whether
  to attach programming").

`MVP_SCREENS.md` is correct for MVP: the owner is accountable for the schedule and
must be able to fill a gap when no coach has programmed a class. `DATA_MODEL.md`
describes the expected division of labour, not an authorization boundary.

Rules:

- An owner may edit programming for any class in their own gym.
- A coach may edit programming only for a class they are assigned to (unchanged).
- The existing lifecycle lock still applies to both: programming is editable only
  while the class is `published` or `booking_closed`.

The owner's programming surface is the Class Management screen, per
`MVP_SCREENS.md`. Create/Edit Class remains scoped to class metadata and does not
carry programming fields.

## Owners May Transition Any Class

A manual class lifecycle transition may be performed by the **assigned coach or
any active owner of the gym** — not the assigned coach alone.

This extends "Programming Authorship" from programming to the lifecycle itself,
for the same reason: the owner is accountable for the schedule, and a class whose
coach never advanced it would otherwise be stuck out of the owner's reach. The
owner's Class Management screen already presents the lifecycle control, so the
alternative was to take a shipped affordance away.

Rules:

- An owner may transition any class in their own gym.
- A coach may transition only a class they are assigned to (unchanged), and must
  still hold an active `coach` staff row.
- The owner check is **not** gated on coach staffing: an owner holds an `owner`
  gym_staff row and never a `coach` one (see "Owners as Coaches").
- The state machine is unchanged and still unidirectional — this decision governs
  *who* may advance a class, never *where* it may advance to.

## Programming Content Shape

Programming is a single `content` text field. There is no separate structured
"notes" field in MVP; WOD, instructions and notes all live in `content`.

## Gym Registration Approval

New gyms are created with `status = 'active'`. Platform-admin approval is
deferred to Phase 2.

This resolves the first blocking question in `MVP_SCREENS.md` ("Gym Registration
Approval — manual or auto-approval?") and takes the auto-approval branch that
`COMMAND_MODEL.md` → RegisterGym already permits ("Implementation may
auto-approve for MVP simplicity").

Rationale: every gym-configuration command rejects a non-active gym, and no
approval endpoint or platform-admin surface exists. Creating gyms as
`pending_approval` therefore left them permanently unconfigurable — a new owner
could register a gym and then do nothing with it.

Rules:

- `POST /api/gyms` creates the gym `active` and its creator as `owner`.
- The `pending_approval` and `suspended` states remain in the model; nothing
  transitions into them in MVP.
- Approving/suspending gyms (`ApproveGymRegistration`) and the Pending Gym
  Registrations screen are Phase 2.

## Owner Gym Context After Creation

`POST /api/gyms` returns a re-signed `accessToken` alongside the new gym.

JWT claims (`gymId`, `role`) are resolved at sign time. A user who registers and
then creates a gym still holds a token claiming `gymId: null`, which
`GymOwnershipGuard` rejects — so the setup wizard could create a gym but not
configure it. Returning a refreshed token makes the transition atomic from the
client's point of view; it must store the new token in place of the old one.

There is deliberately no general `/api/auth/refresh` endpoint in MVP. If another
mid-session role change appears (e.g. accepting a coach invite), revisit this.

**Revisited 2026-08-13.** Accepting a coach invite is that second case. It is
handled the same way — the accept response carries a freshly signed token the
client stores in place of the old one — and gym context switching adds one
narrow re-signing endpoint (`POST /api/auth/gym-context`). There is still no
general refresh endpoint: both paths re-sign only for a gym the caller is
provably attached to.

## One Gym Per Owner

A user may own **at most one** gym. `POST /api/gyms` rejects a second attempt
with `409 Conflict` when the caller already has an active `owner` entry in
`gym_staff`.

Rationale: a JWT carries exactly one `gymId`, resolved from a single `gym_staff`
lookup. With two owned gyms, which gym the owner logs into is arbitrary, so a
second gym is unreachable rather than merely additional. `DATA_MODEL.md` grants
multi-gym staffing to **coaches** only; there has never been an owner equivalent.

Rules:

- The ownership check runs *before* the gym row is written, so a rejected attempt
  leaves no orphan gym.
- Only `role = 'owner'` and `status = 'active'` entries block creation. Coach
  staffing at other gyms, and inactive historical rows, do not.
- Gym-context resolution is explicitly ordered (oldest assignment first) so a
  coach staffing several gyms gets the same context on every login.
- Multi-gym ownership (gym groups/franchises) is out of MVP scope. Introducing it
  means changing how gym context is carried, not just relaxing this check.

## Minimum Gym Configuration

The gym setup wizard requires **at least one training space and at least one
class type** before the gym can be created. Neither step can be skipped.

Rationale: `CreateClass` requires a space, a class type *and* a coach. A gym with
none of the first two can never schedule a class, so allowing the wizard to skip
them produced a gym that looked configured and was not.

Rules:

- Steps 2 and 3 block until at least one valid entry exists.
- A new gym has no coach on staff, but the owner may coach their own classes
  (see "Owners as Coaches"), so the wizard's closing screen offers "Create Your
  First Class" — it is submittable with the owner as the assigned coach.
  Inviting a coach is offered as an alternative, not a prerequisite.
- Membership plans remain optional at setup time; they gate athlete visibility,
  not class creation.

## Owners as Coaches

Every gym owner is treated as a coach for the purpose of **class assignment**.
An active `owner` gym_staff row satisfies the coach-assignment precondition on
CreateClass, EditClass, and CreateRecurringClasses.

Rationale: `CreateClass` requires a coach, and a brand-new gym has none, so a
solo box owner could never schedule their first class — the wizard completed
into a dead end. Small boxes are commonly owner-coached, so requiring an invite
to a second person modelled staffing that many gyms do not have.

Rules:

- This changes **who can be named on a class**, not what the owner may do.
  Owners already hold coach-side permissions independently: attendance and
  result endpoints are `@Role(['coach', 'owner'])`.
- **One `gym_staff` row per user per gym still holds.** Owners are not given a
  second `role = 'coach'` row, and `role` gains no compound value. Ambiguity in
  the unfiltered `findOne({ userId, gymId })` lookups, and in the single `role`
  claim baked into the JWT by `resolveGymContext`, is thereby avoided.
- The `status` check is unchanged: an **inactive** owner row is still rejected.
- `GET /configuration/coaches` keeps returning only `role = 'coach'` rows —
  that list drives *staff management*, which can deactivate a row, and an owner
  must never deactivate their own ownership. The class coach **picker** passes
  `?assignable=true`, which additionally returns the active owner.
- Owners are therefore selectable as a class coach but do not appear in the
  Coaches management screen, and `ChangeCoachStatus` still filters
  `role = 'coach'`.

Supersedes the rule that an owner had to invite a coach before the first class
could be scheduled.

## Membership Plan Expiry

A class past the athlete's plan expiry is **hidden, not merely unbookable**, and a
class **on** the expiry date **is covered**.

Rationale: expiry is a date the owner sets, so it reads as a date. `expiresAt` carries
whatever time of day the plan happened to be assigned, and comparing raw instants would
cut the member's final day off at that arbitrary hour — a paying member losing an
evening class because the owner clicked at 09:00 is the failure mode that generates
support tickets. Hiding rather than disabling follows the existing Visibility Rule:
athletes are never shown classes they cannot book.

Rules:

- Classes scheduled after `expiresAt` do not appear in the athlete schedule at all.
  The expiry filter **composes with** the class-type filter; it does not replace it.
- A class on the expiry date is covered. Coverage is **day-granular**.
- The whole schedule is refused (403) once the plan itself has lapsed. That check is
  **instant-granular**, and the strictest of the two governs: once the expiry
  time-of-day passes, the schedule 403s regardless of day-granular coverage.
- Both checks compare against `expiresAt`, **never** the plan row's `status`. The
  renewal sweep is hourly, so a row can legitimately still read `'active'` with a past
  expiry between ticks.
- `expiresAt = null` is unlimited: no cutoff, nothing hidden, `planExpiresAt` is null.
- The day comparison runs on the **server-local calendar**, matching the seam already
  documented in `membership-renewal.scheduler.ts` (cycle arithmetic on the UTC
  calendar, expiry-vs-now comparison server-local). `expiresAt` is `timestamp without
  time zone`, so local getters reproduce the stored day with no shift.
- **Existing bookings are never touched.** Expiry changes what can be seen and booked;
  it does not cancel or hide bookings a member already holds.
- Owners and coaches are never blocked by plan expiry.

Two membership statuses are distinct and must not be conflated: the **persisted** plan
`status` is only `'active' | 'expired'`, while the four-value `membershipStatus`
(`active | expiring | expired | inactive`) is **derived** for the owner-side members
list, where suspension outranks plan health.

## Membership Renewal Is Per-Member Auto-Roll (Opt-Out)

An `AthleteMembershipPlan` carries its own `autoRoll` flag (default `true`) and an
`autoRollCount`. An hourly scheduler (`MembershipRenewalScheduler`) finds every
`active` plan row whose `expiresAt` has passed and either rolls it forward by its
plan's `billingCycle` (when `autoRoll` is true) or marks it `expired` (when it is
false). Renewal is therefore **opt-out per member**, not a property of the plan.

Rationale: owners manage a small roster and need per-person control — a member on
holiday should stop renewing without the owner having to move everyone off the plan.
Putting the flag on the plan would force a plan-per-policy explosion.

Rules:

- Turning auto-renew back ON resets `autoRollCount` to 0; turning it OFF leaves the
  count intact as a record of how many cycles were served.
- A roll that is overdue by several cycles advances to the first **future** cycle in
  one pass (bounded by `MAX_CATCH_UP_CYCLES = 240`) rather than one cycle per tick.
- The scheduler is a **convenience, not the enforcement boundary.** Both the athlete
  schedule read model and the booking command re-evaluate coverage at request time, so
  a row left stale between hourly ticks can never leak a bookable class. What they
  evaluate is the *derived* expiry, not the stored one — see "An Auto-Roll Plan Is
  Judged By Its Derived Expiry" below.
- `expiresAt === null` means unlimited: no expiry, nothing to roll.
- Owners get four actions per member: extend expiry, change plan, toggle auto-renew,
  and suspend/resume the gym membership.
- Athlete-side plan purchase and payment are **out of scope**; a plan is assigned by
  the owner. The athlete only sees a quiet note explaining where their coverage ends.

Supersedes the `DATA_MODEL.md` implication that expiry is a one-way transition to
`expired`.

## Class Visibility Is Bounded by Plan Expiry

A class is visible and bookable to an athlete only if it is scheduled **on or before**
the day their `AthleteMembershipPlan` expires. An athlete whose plan expires mid-week
sees the schedule stop at that day rather than seeing classes they cannot attend.

Rationale: showing a bookable class the athlete's plan does not cover is a promise the
system cannot keep; discovering it at the booking button is worse than not seeing it.

This adds a fifth condition to the Class Visibility invariant in `DATA_MODEL.md`.

## An Auto-Roll Plan Is Judged By Its Derived Expiry

`MembershipRenewalScheduler` only rolls hourly, so a plan with `autoRoll = true` sits on
a stale past `expiresAt` for up to an hour once per billing cycle. Every surface that
judges coverage therefore evaluates a **derived** expiry: when `autoRoll` is true and the
stored expiry has passed, coverage is judged against the first future cycle, computed with
the same clamped UTC arithmetic the scheduler itself uses.

Rationale: judging against the stored value hard-403s a fully-paid, auto-renewing member
off the entire schedule until the next tick — a paying member locked out once per cycle,
surfaced as an error screen rather than as a coverage message. The derived value is
exactly what the scheduler would persist at the next tick, so it grants nothing the
scheduler would not grant within the hour.

Rules:

- The derivation is **read-only**. No read path writes the rolled date back; a lazy
  persisted roll was considered and rejected because it makes a read mutate data and can
  race the scheduler.
- `autoRoll === false` is judged against the stored expiry unchanged: expired is expired.
- `expiresAt === null` (unlimited) derives nothing.
- A plan overdue beyond `MAX_CATCH_UP_CYCLES` reads as expired, matching what the
  scheduler does with it.
- All three surfaces derive identically — the athlete's schedule, the booking command, and
  the owner's member list. The owner must not be shown "expired" for a member who is
  booking classes normally.

## Membership Expiry Dates Render In UTC

Membership expiry dates render in **UTC**, so the displayed day matches the stored day and
is identical for every viewer regardless of their timezone.

Rationale: the owner sees back the date they set; a "last covered day" that shifts with the
viewer is worse than one that is fixed.

This is display-side only — the backend's coverage comparison remains server-local, per
the rules above.

## An Owner May Assign A Plan To A Suspended Member

Assigning a membership plan does not require the member's `GymMembership` to be active. An
owner can line up a plan for someone returning from suspension.

Rationale: the assignment grants nothing while the member is suspended — both access paths
(schedule visibility and booking) independently require an active `GymMembership` — so
refusing it would block a useful workflow to prevent an effect that cannot occur.

## Coach Invites Require Acceptance

An owner cannot make someone staff unilaterally. `POST /api/gyms/:gymId/configuration/coaches`
creates a **pending coach-role invite**; a `gym_staff` row exists only once the
invitee accepts it.

Rationale: the previous handler wrote an active `gym_staff` row immediately and,
for an unknown email, a `pending` user with a random 32-byte password nobody
held — so an invited coach who had no account could never log in, and a
registered user could be made staff without consenting.

Rules:

- Coach invites live in the same `invites` table as athlete invites, separated by
  `role`. Same 7-day expiry, same revocation, same public acceptance screen.
- Creating a coach invite is **owner-only**. The generic
  `POST /api/gyms/:gymId/invites` route stays owner-or-coach and always creates
  an **athlete** invite: a coach cannot create a coach.
- An invitee with no account registers through the link and is returned to it;
  there is no separate set-password path.
- Any existing `gym_staff` row at that gym blocks a new invite, in any status —
  a deactivated coach is reactivated, not re-invited.
- A live pending coach invite for the same gym and email blocks a second one.
  An expired one does not.
- Acceptance re-signs the JWT (see *Gym Context Is Switchable*).

## Gym Context Is Switchable

A user attached to more than one gym may switch which one their session acts in:
`POST /api/auth/gym-context` returns a token re-signed for the named gym, and
`GET /api/me/gyms` lists what they may switch to.

Rationale: `DATA_MODEL.md:105` grants coaches multi-gym staffing and `gym_staff`
stores it, but the JWT carries exactly one `gymId` and `GymOwnershipGuard`
compares it to the route — so every gym but the oldest was unreachable in every
session. Making coach invites work turned that from unreachable into a one-click
path an owner would find immediately.

Rules:

- The caller must have an **active** `gym_staff` row or an **active**
  `gym_membership` at the target gym. Anything else is `403` — never a silent
  fallback to another gym.
- Staff attachment beats membership at the same gym, matching login's own
  `resolveGymContext`.
- This is **not** a general refresh endpoint: it re-signs only for a gym the
  caller is provably attached to. See *Owner Gym Context After Creation*.
- Multi-gym **ownership** remains out of scope (*One Gym Per Owner*). An owner
  who also coaches elsewhere does get the switcher; that is coach staffing.
  Today it is mounted only on the coach and athlete surfaces, so such an owner
  changes context from `/coach-classes` — `/schedule-dashboard` carries no
  switcher.
- The default context on login is still the oldest active attachment. The
  switcher's choice persists client-side in `currentGymId`, not server-side.

**Deviations from `COMMAND_MODEL.md:193` *SelectActiveGym*,** both deliberate and
both narrowing that command's preconditions:

- It requires an active `AthleteMembershipPlan`. Not enforced — it would turn
  "joined but has not bought a plan yet" into "cannot see the gym you just
  joined", and class visibility and booking already gate on the plan downstream.
- It requires `Gym status = active`. Not enforced, by either endpoint. The two
  agree with each other, which is the property that matters most: a list that
  hid a gym the token endpoint would still grant is a worse bug than both
  ignoring status. No Tier 1 document says suspending a gym revokes its staff's
  access, and `SelectActiveGym` is scoped to athletes, so extending its
  precondition to staff would be an invention rather than a reading. **Resolved**
  by *Gym Suspension Is A Read-Only Freeze*: both endpoints deliberately stay
  open, because a token for a suspended gym now buys only that gym's reads.
- That command is also **Athlete**-only. This endpoint serves staff and athletes
  alike, because the multi-gym case that actually exists in the data is a coach's.

## Gym Suspension Is A Read-Only Freeze

While a gym's `status` is anything other than `active`, its data stays readable
to everyone attached to it and **nobody may change it** — the owner included.

This resolves the ambiguity flagged as debt in *Gym Context Is Switchable*: what
suspension means for the people inside a suspended gym. It does not change *who*
can suspend — see *Gym Registration Approval*: nothing transitions a gym into
`pending_approval` or `suspended` in MVP, and the platform-admin surface that
would is Phase 2. What ships now is the enforcement, so that the state is already
safe on the day something can reach it.

Rationale: suspension is an administrative hold, not an eviction. Cutting reads
would strand a gym's members from their own booking history and results — data
they created — over a dispute between the platform and the box. Cutting writes is
what a hold means: no new bookings, no new classes, no new members, nothing that
grows the gym's obligations while it is held. Exempting the owner would defeat
the purpose, since the owner is who a hold is aimed at.

This is also the reading most consistent with what already shipped: every
`gyms.status` check in the codebase before this pass sat on a mutation, and no
read anywhere was gated on it.

Rules:

- Reads (`GET`, `HEAD`, `OPTIONS`) are unaffected, for every role.
- Every other method on a gym-scoped route is `403 Gym is suspended`, enforced by
  `GymStatusGuard` on any route carrying a `:gymId` param. A meta-test
  (`gym-status.coverage.spec.ts`) fails if a gym-scoped mutation is added without
  it, so the rule cannot quietly become partial again.
- **Accepting an invite to a suspended gym is refused** (`403`), checked in
  `InviteService` because that route names an invite token rather than a gym.
  Validating the invite link still works — the visitor sees the gym, and only the
  join is held.
- **User-scoped writes stay open**: `PATCH /api/me`, marking notifications read,
  and anything else not addressed to a gym. A member's own account is not the
  gym's to freeze, and locking a user out of their profile because a box was
  suspended punishes the wrong party.
- Authentication is unaffected. `POST /api/auth/login` and
  `POST /api/auth/gym-context` still issue tokens for a suspended gym: the two
  must keep agreeing with each other (*Gym Context Is Switchable*), and a token
  for a frozen gym now grants exactly the reads that gym still allows.

## Suspension Is An Operator Action, Not An In-App Command

**Decision (2026-12-01):** A gym is suspended or reactivated by the platform operator
running `scripts/gym-status.sh`, which sets `gyms.status`. There is no platform-admin
actor, role, screen or endpoint.

Rationale: the platform has one operator, who owns the database, and no plan for a second.
The `SuspendGym` and `UnsuspendGym` commands exist to give an authenticated admin actor a way
in, and nobody else needs one. Building an admin role, its guards and a screen would add an
attack surface (a token that can freeze any tenant) to avoid running one SQL statement.

Rules:

- `scripts/gym-status.sh <gym-id> active|suspended` is the only supported way. It prints the
  database and the gym's current state before it writes, and it refuses any other status.
- The effect is *Gym Suspension Is A Read-Only Freeze*, on the next request. Tokens already
  issued need no revoking.
- `SuspendGym`, `UnsuspendGym`, `ApproveGymRegistration` and `RequestGymInfo` in
  `COMMAND_MODEL.md` stay as the spec for a future multi-admin platform. They are not
  built, and "Platform Admin" is not an in-app actor in MVP. Revisit only if a second
  operator appears.
- `pending_approval` stays unused; the script does not offer it.

## A Gym's Timezone Is A Per-Tenant Field

**Decision (2026-08-25):** A gym's timezone is a product field on the `Gym`, not
deployment configuration. It is an IANA name (never an offset), detected from the
device at registration and editable in gym settings. The fallback is
`Europe/Lisbon`.

- The wall clock (`scheduledDate` + `scheduledTime`) is resolved into a stored
  instant, `Class.startsAt`, at write time. The naive columns stay the authored
  truth.
- A nonexistent wall clock (DST spring-forward gap) is a 400, except inside a
  recurring series, where the affected occurrence is skipped and reported.
- An ambiguous wall clock (DST fall-back) resolves to the standard-time occurrence.
- Changing a gym's timezone recomputes `startsAt` for future classes only and
  resets their `reminderSentAt`.

Rejected alternatives: see
`docs/log/specs/2026-08-25-per-gym-timezone-design.md`.

## Booking State

- Derived by merging:
  - class schedule
  - /api/me/bookings
- Never inferred from capacity

## Cancel Booking

- bookingId comes only from bookings query
- DELETE has no body
- URL param is source of truth

## Alerts

- Centralized cross-platform helper
- No direct Alert.alert usage in screens

## Next Feature Phase: Minimal Gym Owner (2026-04-21)

**Decision:** Build Minimal Gym Owner MVP next instead of full Gym Owner or Coach features.

**Rationale:**
- Unblocks all remaining features (Coach can't work without gyms/classes)
- Enables B2B: Gym owners can self-serve create gym, schedule classes, invite coaches
- Backend already fully designed; endpoints exist for all Minimal Gym Owner operations
- Faster to ship (2-3 weeks) than full Gym Owner (4-8 weeks)
- Sets up Coach features as natural Phase 2

**Scope (Minimal):**
- Create/configure gym (1 screen)
- Create/schedule classes (1 screen)  
- Invite coaches (modal or simple screen)
- Skip: Member management, billing, analytics (Phase 3)

**No refactoring risk:** Frontend screens are isolated; backend API contract already established.

**SUPERSEDED 2026-11-29 — this phase plan is fulfilled and exceeded; the text above is the historical
record.** The Minimal Gym Owner scope shipped, and so did the items it set aside (member management,
membership plans, coach features). What exists today is in `docs/STATUS.md`; the "Skip" list above is no
longer a scope rule.

---

## The Product Is Named BoxOps, Never CrossFit Box (2026-08-22)

**Decision:** The user-facing wordmark is **BoxOps**. "CrossFit" never appears in
the product name, on any screen, in any email, or in any domain. It remains
perfectly fine as the *generic* noun for the kind of gym — "a community-driven
CrossFit box" in a gym-description placeholder, or a `ClassType` named CrossFit,
are descriptive uses and are deliberately left alone.

**Rationale:** Two reasons, and the first is the binding one. **"CrossFit" is a
registered trademark of CrossFit LLC**, and this is a public, commercial product
with no affiliation — carrying the mark in our own name is a real exposure for
zero benefit, which is why every competitor in box management avoids it too.
Second, BoxOps was already the shipped brand everywhere it mattered: `boxops.dev`,
`mail.boxops.dev`, `app.json`'s `name`, and the staging seed's `BoxOps Demo Box`.
The wordmark was the last holdout, so this is a correction, not a rebrand.

**Left as debt, knowingly:** Swagger's title is still `CrossFit Box API`
(`backend/src/main.ts`). It is developer-facing only and renaming it churns the
generated `api.gen.ts` header, so it waits for a commit that regenerates types
anyway.

## The Renewal Scheduler Stays Server-Local (2026-11-28)

**Decision:** `membership-renewal.scheduler.ts` keeps comparing the naive `expiresAt` timestamp with
`new Date()` in the server's local timezone. It is not moved onto the gym's timezone.

**Rationale:** The sweep runs hourly, so a boundary that shifts with the server zone is tolerable. Access
never depends on the sweep: the read-time guards (`class-schedule.service.ts`, `book-class.handler.ts`)
derive an effective expiry, so a stale row can neither grant nor deny booking between ticks. Evaluating
renewals in the gym's zone would need a column change to `timestamptz` or a per-gym comparison, plus the
guards, which is billing-adjacent work for a gap nobody has hit.

**Revisit only if** a gym reports a membership ending at the wrong hour.

**Relationship to other entries:** "A Gym's Timezone Is A Per-Tenant Field" covers class times, and
"Membership Expiry Dates Render In UTC" covers how expiry is displayed. Neither covers when a membership
expires; this entry is that statement. Closes the backlog card `BQQI3r44` as won't-fix.

## Personal Records Belong To The Athlete, Not To A Gym (2026-11-30)

**Decision:** Personal records (lift rep-maxes and benchmark WOD results) are keyed on `userId` with no
`gymId`, and are served from `/api/athletes/me/records`, outside the `/api/gyms/:gymId/...` tree. The
movement catalogue (lifts, Girls, Heroes) is global and read-only. An athlete reads and writes only their
own records; the user is taken from the verified token.

**Rationale:** A record is a fact about the athlete, like their account, not gym data. A bench press logged
at gym A must still be there after moving to gym B. The "every entity except User is scoped to a Gym"
invariant exists to stop one gym seeing another's data, and with athlete-only access nothing crosses a
tenant boundary.

**Revisit when** a coach or owner can see an athlete's records: that is the first moment a record logged
at one gym could be shown at another, so the visibility rule must be decided before that view ships.

**Relationship to other entries:** a deliberate, narrow exception to the Multi-Tenant Isolation invariant
in `CLAUDE.md`; every other entity stays gym-scoped.

## A Profile Photo Belongs To The User And Lives In Public R2 (2026-12-02)

**Decision:** A profile photo is a field of the **User** (`users.avatarKey`), not of any gym membership, so the
same photo shows in every gym the user belongs to. Photos are stored in **Cloudflare R2** in a **public**
bucket, one bucket per environment, under `avatars/{userId}/{uuid}.{jpg|webp}`. The API never receives the
file: it issues a short-lived presigned PUT URL whose signature fixes the content type and exact byte length
(JPEG or WebP, at most 2 MB), the client uploads straight to R2, then confirms with the key. The server builds
every key itself and accepts a key back only if it sits under the caller's own `avatars/{userId}/` prefix. The
client shrinks every photo to a 512px JPEG before upload. Tests and offline work use a fake storage driver
(`STORAGE_DRIVER=fake`, the default); real R2 is `STORAGE_DRIVER=r2` and refuses to boot if any R2 setting is
missing.

**Rationale:** R2 is already inside the Cloudflare account, is S3-compatible, charges nothing for egress, and
its free tier (about 10 GB) holds roughly 50,000 avatars. Fly volumes tie data to one machine and Neon would
store image bytes in the database. A public bucket keeps reads on the CDN with no signing; the owner accepted
that an avatar URL is readable by anyone who has it. Keys end in a random UUID, so a URL is not guessable from
a user id alone.

**Revisit when** photos must be hidden from non-members (that needs signed read URLs), when uploads need
moderation, or when a file type beyond JPEG and WebP is wanted.

**Relationship to other entries:** like *Personal Records Belong To The Athlete*, a narrow exception to the
Multi-Tenant Isolation invariant: the photo is a fact about the person and crosses gyms by design. Every
other entity stays gym-scoped.

## Announcements Are Notification-Only, Owner-Sent, And Cannot Be Retracted (2026-12-02)

A gym owner can send a plain-text message (1 to 1000 characters) to the whole gym. It is delivered as one
`announcement` notification per **active member and active coach** of that gym, the author excluded, and
nothing else is stored: there is no announcements table, no board, no edit and no delete. A correction is a new
announcement. Only owners post, through `POST /api/gyms/:gymId/announcements`, and a suspended gym cannot.
Announcements ignore the per-user `notificationPreferences`, which opt out of automated events, not of the
owner talking to the gym. The notification title is the gym's name, so a member of two gyms can tell the source.

**Rationale:** this pulls forward a feature `MVP_SCREENS.md` had deferred to Phase 2, in its smallest form. The
motivating case is a short, time-sensitive heads-up ("open box Friday at noon, no benches"), which needs a ping
more than a board. The owner judged that a follow-up announcement does the same job for members as retracting
one, so the table, the list and the delete endpoint were not worth building.

**Revisit when** an owner needs a sent history, a way to retract, targeting by role or plan, or scheduling.
Adding the table later would not link to notifications already sent.

**Relationship to other entries:** supersedes the deferral of announcements in `MVP_SCREENS.md`,
`DATA_MODEL.md` and `COMMAND_MODEL.md` (`PostAnnouncement`); Phase 2 keeps whatever those documents still
defer (a board, edit, delete). Push stays out of MVP scope, so delivery is the in-app list only.

## Language Is A Per-Person Setting, Not A Per-Gym One (2026-12-03)

The language is stored on the account (`users.locale`) and follows the person across gyms and devices. A gym
has no language. Enabled locales are one list per side (`backend/src/infrastructure/i18n/locales.ts`,
`frontend/i18n/locales.ts`); only enabled locales appear in the picker and are accepted by the API.

**Rationale:** the people who run a Portuguese box and the people who train there read different languages, and
one person can belong to two gyms. Notifications and the invite, reset and password-changed emails are rendered in
the reader's language, so the language had to live where the reader is known.

**Revisit when** a gym needs a house language for its own communications.

## Gym- And User-Authored Text Is Never Translated (2026-12-03)

Gym names, plan, class-type and space names, programming, result notes, member names and **announcements** are shown as written.
Movement and benchmark names (Back Squat, Fran) stay as they are, as do WOD, box, RX, Scaled, PR, 1RM to 10RM, AMRAP and EMOM.
Notification rows created before translations, and every announcement, return their stored text.

**Rationale:** an owner writes an announcement in their own language and members read it as written; machine
translation at runtime is out of scope. CrossFit vocabulary is English in Portugal.

## A Null Locale Means Unchosen, And The Client Syncs The Device Language Once (2026-12-03)

`users.locale` is nullable and `null` means the person has not chosen. After login the client silently sends the
device language once for a `null` account; from then on the account value wins on every device. Logged-out screens
follow the device language; register sends it. Until `pt-BR` is enabled, Brazilian devices map to `pt-PT`.

**Rationale:** existing accounts must start somewhere without a migration guessing, and an English account on a
Portuguese device flips to Portuguese once, with the profile picker as the way back.

## A Recurring Series Can Be Cancelled Or Edited From A Class Onward (2026-12-03)

Supersedes "Class Recurrence" (no series, no bulk edits). From any class that belongs to a series, an owner may
cancel "this and following" (`POST /api/gyms/:gymId/classes/:classId/series/cancel-following`) or edit it
(`PATCH .../series/following`). "Following" is the anchor plus later, not-deleted classes of the same series in the
same gym. Single edit and delete of one class stay available.

- Edit patches only the fields the owner changed (class type, coach, space, time, capacity, duration); never the
  date. No "customised" flag: a series-wide change overrides an earlier one-off value of the same field.
- Not all-or-nothing: a class that is not `published`, has more bookings than the new capacity, or whose new time
  does not exist (DST gap) is skipped and reported with a reason; the rest are changed.
- Notifications stay per class (`class.cancelled`, `class.modified`), no grouping. Waitlisted athletes are now told
  when a class is cancelled, including a single delete.
- The `ClassSeries` row stays the original rule; nothing regenerates classes.

**Rationale:** owners had to cancel or change a weekly series one class at a time.

Design: `docs/log/specs/2026-12-03-recurring-series-management-design.md`.

## Active Staff Are Implicit Athletes Of Their Own Gym (2026-12-04)

An active owner or coach of a gym is an athlete of that gym, without a membership or plan row. Their athlete
schedule (`GET /api/gyms/:gymId/classes`) is the unfiltered, non-archived schedule with no plan expiry; booking,
programming, results and history already admitted staff. Staff are not members: they do not appear in the member
list, plan counts or renewal, and a disabled coach loses the access with their staff row.

- The check is bound to the route `gymId`. Staff of gym A who are athletes of gym B keep the plan filter in B.
- Narrows the Visibility Rule ("an athlete sees a class only if their plan includes its type") for active staff
  of that gym only.
- Rejected: creating a membership plus a hidden plan row for every owner and coach (a new gym has no plans,
  plans carry price and expiry, member lists would be polluted, existing staff would need a backfill).

**Rationale:** owners and coaches attend classes and keep a training history like anyone else.

## Every Role Gets The Athlete's Five Tabs; Role Extras Live In One Sidebar (2026-12-04)

On mobile every role sees the athlete's bottom tabs (Schedule, Bookings, Training, Records, Profile) on every
screen, owner and coach screens included, under the athlete's header (`MobileHeader`: hamburger, gym name with its
switcher, bell) with the page title beneath it. Flow screens with a back button (create class, class detail, mark
attendance) keep `[hamburger, back]` and gain the tabs. The hamburger (`NavButton`, always leftmost) opens one sidebar
(`AppSidebar`) that starts with the gym name for every role: the five tabs for an athlete, plus the coach or owner
destinations for staff. On desktop owners and
coaches keep the persistent left rail (`DesktopNav`), also beside the tab screens; athletes keep the top nav.
The role comes from the JWT `role` claim, which is re-issued for the current gym on a gym switch.

**Rationale:** the app should be one coherent product across roles, not three.

Spec: `docs/log/specs/2026-12-04-staff-are-athletes-and-unified-nav-design.md`.

## One Schedule For Every Role; Class Management Opens From A Class (2026-12-04)

The owner Dashboard and the Schedule tab showed the same week, so the Dashboard is gone: `/schedule-dashboard` redirects
to the Schedule tab, and the sidebar has no Dashboard or Classes item (the latter opened a class screen with no class).
On the Schedule tab a tap on a class opens class management (`/class-management?classId=`) for owners and coaches and
class details for athletes; staff keep the inline Book/Cancel buttons to attend their own gym's classes. Owners create a
class from a `+` in the Schedule header. Every mobile drawer ends with Log Out. Desktop staff get the athlete list and day
strip rather than the old owner week grid.

**Rationale:** one place to see classes; editing happens from the class itself.

## Athletes See Who Is Booked In A Class They Can See (2026-12-04)

An athlete can read a class's booked and waitlisted lists (full display names and avatars, no attendance marks) on
`GET /gyms/:gymId/classes/:classId/bookings`, only for a class the Visibility Rule already shows them: active membership
in the route gym, an active plan covering the class type, inside the plan cutoff, class not archived; otherwise 403.
Class Details shows the same Booked and Waitlist tables staff see, read-only. Any active coach of the gym (not only the
assigned one) can now read a roster too, since coaches are implicit athletes of every class.

**Rationale:** the owner asked that athletes see who they train with; names are shown in full, as for staff.

## A Recurring Series May Span Up To 1 Year (2026-12-05)

The cap on a weekly series is raised from 6 months to **1 year** past its start date (supersedes the 6-month
rule in the recurring-classes design). The create-class form now checks it before sending, names the latest
allowed end date in the error, and says so in a hint under the dates; the backend still enforces it.

**Rationale:** the owner wanted to schedule further ahead, and found the old limit only by reading a network
error. The cap exists to bound how many classes one request generates; a year of a few weekdays stays small.

## A Plan Chosen At Invite Time Starts On Acceptance, Owner Only (2026-12-06)

An owner may attach one active membership plan of the gym to an athlete invite. The plan is stored on the
invite and activated when the invite is accepted (`startedAt` = acceptance, same cycle, auto-roll on and
count 0 as an owner assignment), in the same transaction as the membership. Only the gym's owner may set
it: a coach sending `membershipPlanId` gets 403. If the plan was archived or removed before acceptance the
athlete still joins, with no plan, and sees the "No plan yet" notice. Coach invites carry no plan.

**Rationale:** the owner already knows the plan when inviting, and assigning later in Members was a second
trip for one decision. Starting at acceptance keeps the billing cycle from running while an invite sits
unopened; matching the existing rule that only the owner assigns plans keeps coaches' reach unchanged.

## A Box Is Findable Only When Its Owner Lists It (2026-12-07)

A logged-in person can search for boxes by name or location text, and later see listed boxes near
their device location on a map. A box appears only when its owner has switched on "List my box in
search" (`gyms.listed`, off by default, so no existing box appears when this ships) **and** the gym is
`active`; a pending-approval or suspended box never appears. A result carries only the gym's name,
description, location and logo (plus coordinates and distance in the nearby view): no member, staff or
owner data and no contact details. Searching needs a login, and there is no public endpoint. There is
no "request to join": a person finds the box, talks to it outside the app, and the owner adds their
email through the existing invite or add-member flow. Coordinates come from geocoding the gym's
address on the server when an owner saves it or lists the box, stored as plain latitude and longitude;
a failed geocode never fails the save. A searcher's position is sent in a POST body and never stored
or logged.

This narrows the "National gym discovery or marketplace" exclusion in `docs/product/PRODUCT.md` §6 to
what it was meant to rule out: a national marketplace, reviews and ratings, and ranking boxes against
each other stay out of scope. Opt-in find-a-box search and a nearby view are in.

**Rationale:** the only way into a box today is to already know someone there; a newcomer has no way
to see which boxes use the app. Owner opt-in keeps existing boxes from being exposed without their say,
and the login requirement and fixed projection keep this one deliberate cross-gym read from leaking
anything about a gym's members or staff. Design: `docs/log/specs/2026-12-06-find-a-box-design.md`.

## A Listed Box's Pin Comes From Mapbox Permanent Geocoding And Exists Only While It Is Listed (2026-12-07)

A box's map position is `gyms.latitude` and `gyms.longitude`, plain doubles, set by the server and by nothing
else. When an owner saves the profile of a **listed** box and its address changed, or it has no pin yet, the
server geocodes the address (Mapbox Geocoding v6 in its permanent mode, the one whose terms allow storing the
result) and stores the point. Saving an unlisted box clears any pin, and a changed address clears the old pin
before the new one is looked up, so a position never outlives the address or the listing it came from. A
geocoding failure of any kind (no match, error, timeout, no configuration) leaves the pin empty and never
fails the save; the box still appears in text search and the owner sees "We couldn't place this address on the
map." Geocoding sits behind a `Geocoder` interface whose driver must be chosen with `GEOCODER_DRIVER` (`off`,
the default, `fixed` for tests, `mapbox`), so a token in a developer's environment never makes a test reach
Mapbox. `POST /api/gyms/nearby` (position in the body, never stored or logged) returns listed, active, pinned
boxes within 50 km by default (at most 200), nearest first, at most 50, with the public projection plus
position and distance. The map is Mapbox GL JS on web only, behind a public URL-restricted token; without the
token the list/map toggle is hidden and the list still works. Geocoding results are shown only on a Mapbox
map, as Mapbox's terms require.

**Rationale:** the pin is the only new data this slice stores about a box, and it is the owner's own address,
so it follows the listing switch. Permanent geocoding costs $5 per 1,000 requests with no free allowance, but it
only runs on an owner's save, so it is cents. Design: `docs/log/specs/2026-12-06-find-a-box-design.md`; plan:
`docs/log/plans/2026-12-07-find-a-box-slice-2.md`.

## A Box's Avatar Belongs To The Box, Is Set By Its Owner, And Lives In Public R2 (2026-12-08)

**Decision:** A box has one avatar, a field of the **Gym** (`gyms.logoKey`, an object key, replacing the
never-written `logoUrl` column), so it is the same for every member, coach and visitor. Only the box's **owner**
sets, replaces or removes it (`POST /api/gyms/:gymId/logo/upload-url`, `PUT` to confirm, `DELETE`), through the
same storage seam as profile photos: R2, a short-lived presigned PUT that fixes the content type and exact size
(JPEG or WebP, at most 2 MB), the client shrinks to a 512px JPEG, and the server builds every key itself as
`gym-logos/{gymId}/{uuid}.{jpg|webp}` and accepts a key back only under the route's own gym id. The URL is built
from the key on read and returned as `logoUrl` in the owner's profile, in the user's gym list, and in find-a-box
search and nearby. The avatar is public the way a profile photo is, even for a box that is not listed. The
sidebar shows it to the left of the box name (the owner's desktop rail now shows the box instead of the BoxOps
mark); with no avatar it shows the box's initials. The setup wizard offers it as an optional first step, picked
before the box exists and uploaded right after it is created: a failed upload never fails the box and is
reported on the success screen. Saving the profile or the avatar makes every mounted gym list re-read, so the
sidebar updates without a reload.

**Rationale:** `COMMAND_MODEL`, `DATA_MODEL` and `MVP_SCREENS` already list a logo and "add/remove logo"; this
delivers it. A key rather than a URL means a change of the storage address never strands rows, and reusing the
profile-photo seam adds no new storage, content-type or size rules to maintain. Owner-only follows every other
box setting.

**Revisit when** an avatar must be hidden from non-members (signed read URLs), when uploads need moderation, or
when a box wants a wider logo than a circle shows.

## Payment Tracking Is Manual, Owner-Only And Append-Only, With Void (2026-12-09)

**Decision:** BoxOps records that a member paid; it does not move money. Only the box's **owner** records a
payment (Mark paid, from the Members screen or in a batch), reads a member's history, and reads the monthly
list; coaches and athletes have no payment routes. A payment is a row in `membership_payments` and is
**append-only**: it is never edited or deleted. A mistake is corrected with **void**, which stamps `voidedAt`,
who and an optional reason on the row, restores the member's previous expiry, and drops the payment from the
monthly total (the voided row stays visible, struck through). Recording is idempotent per gym and client key, so
a double tap or a retry changes nothing. Marking paid moves the expiry one billing cycle: from the stored expiry
when the member is still covered (an early payer keeps their due day), from the later of the stored expiry and the payment date when it has lapsed
(a payment too old to buy any future cover is refused).
BoxOps issues **no tax documents**: a payment record is a bookkeeping aid, not an invoice or a receipt, and the
box issues its own invoices.

**Rationale:** the owners collect cash, MB Way and transfers today; the pain is knowing who is overdue, not how to
collect. Append-only with void keeps an audit trail that a future online payment or accounting export can rely
on. BoxOps issues no tax documents so it does not take on certified-invoicing obligations; the owner will confirm
this reading with an accountant before the first real charge (owner billing).

**Revisit when** online member payments are built (separate project, see "BoxOps Is Paid By The Box, Not By The
Box's Members"), or when a country requires a fiscal receipt from the tool.

## Marking A Member Paid Turns Their Auto-Renew Off (2026-12-09)

**Decision:** Recording a payment sets the member's plan assignment to `autoRoll = false`, in the same
transaction, in both the single and the batch path. After a manual payment the plan runs to its new expiry and
then lapses until the owner records the next payment.

**Rationale:** auto-renew rolls a plan forward with no money having arrived, which makes an overdue list
meaningless: a member who never pays would never be overdue. Once the owner is tracking payments by hand, the
payment is the renewal, so the automatic one must stop for that member.

**Revisit when** online payments exist and a successful charge, not the owner, can be the renewal.

## New Plan Assignments Default To Auto-Renew Off (2026-12-09)

**Decision:** A plan assignment is created with `autoRoll = false`, including a plan attached to an invite and
activated on acceptance. This **supersedes** the `auto_roll` default in `docs/product/DATA_MODEL.md` and the opt-out
default in "Membership Renewal Is Per-Member Auto-Roll (Opt-Out)" for new assignments (migration
`1789120800000` changes the column default; existing rows are unchanged). The owner can still switch auto-renew
on per member. Tier 1 `DATA_MODEL.md` is not edited; this entry is the override.

**Rationale:** with payment tracking, a plan that renews itself is a plan that never shows as overdue (see
"Marking A Member Paid Turns Their Auto-Renew Off"). Defaulting off makes an unpaid member visible from the
first cycle instead of after the owner remembers to switch the flag.

**Revisit when** online payments make automatic renewal meaningful again.

## BoxOps Is Paid By The Box, Not By The Box's Members (2026-12-09)

**Decision:** BoxOps will charge each box a subscription priced by the number of members. The count includes
athletes **and** coaches, and a person is counted once. A new box gets a free trial with no card; after it the box
must add a payment method or it becomes read-only (the existing suspended state, data kept). The owner's own box
is exempt from billing. **Owner billing** (BoxOps charges the box) and **online member payments** (a member pays
the box) are separate later projects, owner billing first. None of this is built.

**Rationale:** the revenue must not depend on whether a box uses in-app payments, since boxes may keep collecting
outside the app.

**Not decided yet (do not build on these):** the trial length (about 30 days was proposed); when the count is
taken (the start of each billing cycle was proposed); whether the owner is a free seat and whether disabled
coaches and suspended members count (proposed: no, and no); how the exemption is set (a flag was proposed);
price tiers and amounts; how the box pays BoxOps (SEPA debit was
proposed, not decided); whether BoxOps ever takes a fee on members' payments (proposed: none at launch, not
decided); the Stripe account model for online member payments; a grace period before suspension (14 days was
proposed); and how BoxOps invoices the boxes (needs the accountant).

# Area: Auth and security

## Auth Model

- JWT bearer auth everywhere, including local dev (2026-08-14)
- Identity comes only from a verified token; no header ever names the acting user
- Superseded: header-based auth (x-user-id, x-gym-id), and the dev-only bypass that
  outlived it

## Security Audit Results (2026-04-21)

**Status:** CRITICAL findings require fixes before frontend work proceeds.

**Summary:**
- 2 CRITICAL issues (no auth, no role guard on gym creation)
- 3 HIGH issues (auto-created users, data leakage, transaction safety)
- 3 MEDIUM/LOW issues (input validation, error handling, test coverage)

**Full audit:** Run security-review agent on backend/src/api/gym/ and backend/src/commands/gym/

**CRITICAL Issues:**
1. `JwtAuthGuard` accepts any `x-user-id` header + hardcoded fallback `'user-123'` → no auth
2. `POST /api/gyms` has no `RolesGuard` → any user becomes gym owner (privilege escalation)

**Blocker Decision:** Frontend cannot safely integrate until gym creation endpoint has real auth and role guard.

**Recommended Action:** Fix CRITICAL + HIGH issues before spawning frontend developers (1-2 day effort estimated).

---

## Reset Tokens Are Stored Hashed, Unlike Invite Tokens (2026-08-22)

**Decision:** `password_reset_tokens` stores only `sha256(token)`. The token itself
exists in the mailed link and nowhere else — not in the row, not in a log line. This
is a deliberate divergence from `InviteEntity.inviteToken`, which stays plaintext.

**Rationale:** Blast radius, not consistency. A reset token *is* the account: whoever
holds it sets the password and is signed in. An invite token only offers to create an
account that does not exist yet, inside a gym the inviter already chose, so a leaked
invite grants an unwanted membership rather than someone else's identity. Hashing
costs nothing here because nothing ever needs to read a token back — the only query
is a lookup by the hash of what the caller presented — whereas the invite flow
deliberately reads its token back to render the copy-link affordance the owner falls
back on when mail fails. Two different mechanisms is the correct answer; do not
"unify" them by making resets plaintext.

## A Password Reset Revokes No Existing Sessions (2026-08-22)

**Decision:** Completing a reset changes the password hash and consumes the token.
Every JWT already issued stays valid until it expires, on every device.

**Rationale:** There is nothing to revoke against. The tokens are stateless and
signed, with no server-side session store, no `jti` deny-list and no
`tokenVersion`/`passwordChangedAt` claim, so honouring a revocation would mean
inventing a session-invalidation layer for one flow. The dominant real case is a
user who simply forgot a password and has no other live session, where revocation
buys nothing. The case it *would* help — a hijacked device — is not solved either,
since MVP has no session list to show and no way to tell the user it worked. The
hedge is that the fix is additive and cheap when it matters: a `passwordChangedAt`
comparison in the guard, or bumping a claim. Accepted with eyes open, recorded here
so the gap is a decision and not an oversight.

## A Wrong Current Password Is 400, Not 401 (2026-08-23)

**Decision:** `POST /api/auth/change-password` answers a wrong `currentPassword`
with **400 Bad Request** and one generic message. 401 is reserved for a missing,
malformed or expired bearer token — the guard's answer, never the handler's.

**Rationale:** The caller here *is* authenticated; that is the whole premise of the
endpoint. Returning 401 would say "your session is not valid", which is false, and
on the frontend it is indistinguishable from the real thing — the api-client and the
navigation guard treat a 401 as "signed out", so a typo in a password field would
bounce the user to `/login` mid-form. This continues the rule set in `4a28c58`:
authorization and identity failures are 401/403, a rejected *field value* is 400.
The change-password screen depends on it: same-password, mismatch and empty are all
checked client-side, so the server's 400 has exactly one meaning left to report.

**Consequence, accepted:** 400 is the same status a DTO validation failure returns,
so the two are only distinguishable by body. Fine here, because the client never
sends a body that can fail validation (`@IsString()` `@MinLength(1)`, and empty is
blocked before the request).

## The "Your Password Was Changed" Email Carries No Link (2026-08-23)

**Decision:** The confirmation email sent after a password change is plain notice:
what happened, when, and what to do if it was not you (contact your gym). It has no
link, no button, and no accent colour. Send failures are swallowed — the password is
already changed and the caller has already been told 200.

**Rationale:** A security email whose call to action is "click here to secure your
account" is exactly the shape of the phishing it is meant to warn about, and it
trains users to click that shape. There is also nothing honest to link *to*: with no
session revocation (see "A Password Reset Revokes No Existing Sessions" above) and no session
list in the MVP, a "secure my account" destination would be a lie. Notice is the
whole product. Do not add a CTA to it later without solving revocation first.

## An Account Is Unusable Until Its Email Is Verified (2026-12-05)

**Decision:** Registering creates the account but returns no token. Login with a correct password on an
account whose `emailVerifiedAt` is null is refused with `403 { code: "EMAIL_NOT_VERIFIED" }`; a wrong
password stays the plain `401`, so the 403 never reveals that an address has an account. Opening the
emailed link (24 hours, single use, hashed at rest) marks the address verified and signs the user in.
Resend answers identically for every address and is throttled to one per 2 minutes. Every account that
existed before the migration is marked verified, so nobody is locked out. Invites need no special
case: accepting one already requires an account that is logged in with the invited address.

**Rationale:** Registration never checked that the address belonged to the registrant, so anyone could
register someone else's email with their own password. That is a spam and impersonation hole by itself,
and it would have made merging a social sign-in into an existing account by email unsafe. The owner
chose "blocked until verified" over limited access: it is the simplest to reason about, and limited
access would need a verified check in every guard and screen. Verification is a prerequisite for social
login, which will treat a provider-verified email as proof of ownership.

## Google Sign-In Merges By Verified Email; Linking An Unverified Account Clears Its Password (2026-12-05)

**Decision:** The web app gets a Google ID token from Google's own button and `POST /api/auth/social`
verifies it (signature, expiry, audience = our client id, `email_verified` required; one 401 for every
failure, 503 when `GOOGLE_CLIENT_ID` is unset). The user is found by Google id (`socialLoginId`
`google:<sub>`), else by email compared case-insensitively, else created passwordless and verified. An
existing account with that email is **merged into, never duplicated**. If its address was never
verified, linking verifies it and clears its password hash. A different Google id on the same email is
refused with 409, never overwritten. Google only for now; Apple and native sign-in are deferred until
native apps exist.

**Rationale:** The owner wants registration and login to be one click, and a second account for the same
person would split their data. Merging by email is only safe when the provider proves the address, and
even then an unverified account may belong to someone who registered another person's address with their
own password, so that password must not survive the merge. Accepted limit: no `nonce` on the Google
credential, so a captured, still-valid ID token (about an hour) could be replayed against the endpoint;
capturing it needs the same position that yields the user's session.

## API Docs Are Private In Production (2026-11-28)

**Decision:** The Swagger UI (`/api-docs`) and the raw document (`/api-docs-json`) are served only when
`NODE_ENV` is not `production`, or when `API_DOCS_ENABLED=true` is set. The deployed image sets
`NODE_ENV=production`, so staging and production answer 404. Local development is unchanged.

**Rationale:** The document lists every route and DTO on a public API, an unforced disclosure. Earlier
staging plans kept it public because `npm run generate:api-types` reads `/api-docs-json`, but that script
targets the **local** backend (`http://localhost:3000`), so gating the deployed docs breaks nothing in the
type-generation workflow.

**Consequences:** To inspect a deployed build, set the `API_DOCS_ENABLED=true` Fly secret for a debugging
session and unset it afterwards. Only the exact string `true` enables it, so a typo fails closed.
Implemented by `apiDocsEnabled()` in `backend/src/config/api-docs.config.ts` (commit `cecb060`).

# Area: Infrastructure and staging

## Schema Changes Travel With A Migration

**Decision:** Every change to an entity ships in the same pull request as a
migration that applies it. `backend/src/migrations/` holds one generated
baseline plus one migration per change after it.

**How each environment gets its schema:**

| Environment | Built by |
|---|---|
| Local dev | `synchronize` — fast iteration, disposable database |
| Local e2e | migrations |
| CI e2e | migrations |
| Staging | migrations, as an explicit release step |

**Workflow:** change the entity → `npm run migration:generate -- src/migrations/<Name>`
→ **read the generated SQL** → commit both together. `npm run schema:check` gates
this in CI by building a throwaway database from migrations alone and asserting
`schema:log` finds nothing to do.

**The reading step is not ceremony.** `schema:log` compares the entities to the
schema, so it is blind to anything the entities do not describe. A construct
written only in raw SQL — a check constraint, a trigger, a function, a
concurrent index — will be dropped by a regenerated baseline and no gate will
notice. Such constructs must be hand-written into a migration and marked with a
comment saying they are invisible to drift detection.

Partial indexes are *not* in that category: TypeORM expresses them via
`@Index(name, columns, { where })` and `synchronize` builds them. The one-active-
plan guard on `AthleteMembershipPlanEntity` is declared exactly that way and is
present in every database, which is why the baseline squash was safe.

**Why this exists:** before 2026-08-20 the five files in `backend/src/migrations/`
were never registered in `databaseConfig`, had no npm script, and had never run
anywhere. Every schema was built by `synchronize`, so a first deployment with
`NODE_ENV=production` would have come up against an empty database and failed on
its first query.

## Staging Provisioning: Fly `fra`, not `mad` (2026-08-21)

**Decision:** The staging API runs in Fly region **`fra`**, superseding the
`mad` named in `docs/log/specs/2026-08-20-staging-infrastructure-design.md`.

**Rationale:** The spec's region choice was reasoned only on data residency ("keep EU
personal data in the EU"), which both regions satisfy equally. Application-to-database
latency was never weighed, because no database existed yet. Neon now does exist, in
`eu-central-1` (AWS Frankfurt), and a Neon project's region is fixed at creation. `fra`
is the same city as the database (~1-3ms); `mad` is ~25-30ms away, paid on *every* query,
so a request making ten ORM round-trips would inherit ~300ms of pure network. User-facing
latency from Iberia differs negligibly between the two. Co-locating with the database is
therefore free.

**Consequence:** `fly.toml` declares `primary_region = "fra"`. The spec's text stands as
the historical record of an approved design; this entry is the correction.

## Staging Database Is `boxops_staging` (2026-08-21)

**Decision:** The Neon database is **`boxops_staging`**, not the `crossfit_box_staging`
the staging spec names. The role is `neondb_owner`, PostgreSQL **15.19**, region
`eu-central-1`.

**Rationale:** The name follows the bought domain (`boxops.dev`) rather than the CrossFit
trademark the project is deliberately moving away from in anything externally visible.
The version is deliberate parity with the `postgres:15-alpine` used by
`docker-compose.yml` and both CI workflows, so the schema-drift gate compares like with
like.

**Do not "fix" the database to match the spec.** The spec is stale on this point.

**Verified, and load-bearing:** `neondb_owner` has `rolcreatedb = true` (and is not
superuser). The design's throwaway-database-per-e2e-run topology depends on that right;
it is now confirmed rather than assumed.

## Neon Add-Ons Are Declined (2026-08-21)

**Decision:** Neon Auth, the Neon Data API, and any other provider add-on stay off.

**Rationale:** The application owns authentication end to end (`UserEntity`, bcrypt, JWT
issuance, role guards, `GymStatusGuard`, invites). Neon Auth would provision its own
schema objects, which is noise in exactly the `npm run schema:check` drift gate built to
make schema truth trustworthy. Together with Neon branching, add-ons are the platform's
real lock-in vectors; the standing rule is that everything stays portable to RDS.

## Staging TLS Is Encrypted But Not Yet Authenticated (2026-08-21) — SUPERSEDED

**Known limitation, recorded so it is not mistaken for a solved problem.**
`sslmode` and `channel_binding` in a Neon connection URL are **libpq** parameters that
`node-postgres` silently ignores. TLS comes from `DATABASE_SSL=true`, which
`buildDatabaseConfig` turns into `ssl: { rejectUnauthorized: false }` — the traffic is
encrypted, but the server certificate is not verified, so a machine-in-the-middle between
Fly and Neon would not be detected. Closing this means pinning Neon's CA and setting
`rejectUnauthorized: true`; it is a deliberate decision for the phases 4-6 plan.

**SUPERSEDED 2026-08-21 — this limitation is closed; the text above is the historical
record.** Task 2 of the phases 4-6 plan (`7d215f7`) changed `database.config.ts` to
`rejectUnauthorized: env.DATABASE_SSL_INSECURE !== 'true'`, so certificate verification is
**on by default** and `DATABASE_SSL_INSECURE` is the named, deliberate escape hatch. Proved
in production, not merely in tests: staging runs with `DATABASE_SSL=true` and no insecure
flag, and `GET https://api.boxops.dev/health` returns `{"status":"ok","database":"up"}` —
a verified-TLS connection to Neon. Do not read the paragraph above as an open security gap.

## `api.boxops.dev` Is Unproxied (2026-08-21)

**Decision:** The `api` CNAME to Fly is **DNS only** (grey cloud), not proxied.

**Rationale:** Fly issues and renews its own Let's Encrypt certificate via ACME
validation against the hostname. The Cloudflare proxy terminates TLS itself and
answers the challenge, so the Fly certificate never leaves `Awaiting
configuration` while the browser sees a Cloudflare error. Turning the proxy on
is possible *after* Fly holds a valid certificate, with SSL mode Full (strict) —
it buys WAF and DDoS absorption and hides the origin, and it is deferred rather
than rejected. `app.boxops.dev` is the opposite: Pages is proxied by nature.

**Verified 2026-08-21:** `api.boxops.dev` resolves to `66.241.125.76` (Fly, not a
Cloudflare edge address), the certificate reached `Status = Issued` within 15s of
`fly certs create`, and `GET https://api.boxops.dev/health` returns
`{"status":"ok","database":"up"}` behind an `issuer=Let's Encrypt` certificate
for `CN=api.boxops.dev`.

## No Exported Asset May Sit Under a `node_modules` Path (2026-08-21)

**Decision:** The web bundle is built with `npm run export:web`, never bare
`npx expo export --platform web`. The script chains
`frontend/scripts/relocate-vendor-assets.mjs`, which moves
`dist/assets/node_modules/` to `dist/assets/vendor/` and repoints the references
in the bundle. A build whose `dist/` still contains a `node_modules` path
segment is a broken build and must fail.

**Rationale:** Cloudflare Pages' uploader skips any path containing a
`node_modules` segment. `expo export` mirrors an asset's on-disk location into
the output tree, so anything shipped inside a package —
`@expo/vector-icons` glyph fonts, `@react-navigation/elements` chrome icons,
and formerly the Hanken Grotesk faces — lands in exactly the excluded path.
Those files are never uploaded, and because `_redirects` ends in
`/* /index.html 200`, every request for one returns **`200` with HTML**. Nothing
404s, so no monitor or status-code check notices.

**Why this is a rule and not just a fix:** the failure is invisible in the two
places you would normally look. The status code is `200`, and the only console
output is `OTS parsing error: invalid sfntVersion: 1008813135` — that number is
the ASCII `<!DO` of `<!DOCTYPE`, i.e. a font parser reading index.html. The
user-visible symptom was a **blank page**: `useFonts` never resolved, and the
root layout returned `null` while it waited.

Where we control the import, vendoring into `frontend/assets/` is preferred over
relying on the script — that is why the four Hanken Grotesk faces now live in
`frontend/assets/fonts/`. The script exists for the assets we do not control.

**Corollary — a font failure must never blank the app.** `app/_layout.tsx` gates
first paint on `!fontsLoaded && !fontError`, not on `fontsLoaded` alone. Holding
paint to avoid a flash of the system face is worth it; holding it forever on an
unreachable `.ttf`, with no error and nothing rendered, is not. A wrong face
beats no app.

**Verified 2026-08-21:** a clean `npm run export:web` relocated 37 assets and
repointed 31 references; `find dist -path '*node_modules*'` is empty; all 41
exported assets serve their own content type over a local static server (zero
`text/html`); the console is clean where it previously carried 20 font warnings.
The blank-page path was reproduced deliberately by hiding the font directory
behind the SPA rewrite — fonts report `error` and the app still renders in full.

## Post-Deploy Verification Is a Read-Only Smoke Test, Not the Full Journey Suite (2026-08-21)

**Decision:** A deploy to staging is verified by `staging-smoke` — one read-only,
unauthenticated Playwright check against the deployed origin. The full
remote-journey harness (Task 9 of
`docs/log/plans/2026-08-21-staging-phases-4-6.md`: a per-run Neon
database plus a short-lived Fly app behind the deployed bundle) is **deferred,
not rejected**, and the plan is left intact for when write-path verification
against a deployment earns its cost.

**Rationale:** The unit tests and the 15 local journeys prove the *code* works.
They cannot prove the deployed *artifact* works, because they never build or
upload one — the Pages upload, the API origin inlined at build time, CORS, the
certificate and the release-command migration are all invisible to them. That
gap is not theoretical: it is exactly how the blank-page bug shipped with CI
green (see "No Exported Asset May Sit Under a `node_modules` Path"), and how a
`release_command` referencing a ts-node script absent from the production image
survived three phases of review.

Closing that gap needs four assertions, none of which need a database:

1. the login screen renders (the bug was an empty `#root`, not an exception, so
   only visible content distinguishes the two),
2. no asset is served as `text/html` — the root cause, asserted directly,
   because the `/* /index.html 200` rewrite makes status codes meaningless,
3. no `FontFace` sits in `status: 'error'` and the face the screen actually uses
   has `loaded`,
4. an in-page login with a wrong password renders **"Wrong email or password"**
   rather than "Something went wrong" — the two branches in `app/login.tsx`
   distinguish "the API answered" from "the API was unreachable", so this single
   assertion covers DNS, the certificate, the CORS preflight and the baked-in
   origin.

**What the deferral costs:** the write paths — booking, attendance, result
logging — are not exercised against a deployment. They are exercised against
byte-identical code locally, and CI has demonstrated the bundle is reproducible
(run 32487003683 uploaded `0 files (119 already uploaded)`, i.e. the runner's
export matched the verified hand-deploy exactly). So the unanswered question is
narrow: does a write behave differently over real latency to Neon? Real, but not
worth an ephemeral Fly app, a per-run database, teardown that must never leak,
and a safety property whose downside is truncating the hand-seeded demo data.

**It reports rather than prevents.** `staging-smoke` runs *after* `deploy`, so a
failure means staging is already serving broken code. That is accepted: testing
the artifact that is actually deployed requires deploying it first, an
API-only rollback would leave the two halves mismatched and cannot un-run a
migration, and staging is where it is cheap to be wrong. Fix forward.

**Why a separate Playwright config.** `playwright.config.ts` sets `globalSetup`
unconditionally, so even on `E2E_TARGET=remote` it runs `e2e/global-setup.ts`,
which connects, migrates and truncates. Reusing it would drag a database into a
suite that needs none. The spec also imports `@playwright/test` directly rather
than `e2e/fixtures.ts`, whose `pinApiOrigin()` would rewrite every `/api` call
to `localhost:3001` and silently steer the check off the deployment.

**Verified 2026-08-21:** green against live `https://app.boxops.dev` in 1.7s.
Proven non-vacuous by pointing it at `boxops-app.pages.dev`, which `CORS_ORIGINS`
refuses by design — render, fonts and assets all still pass and it fails
precisely at assertion 4. Refuses at config load with no `SMOKE_WEB_URL`, before
a browser starts.

**Two measured traps, recorded so they are not re-learned:**

- **`document.fonts.check()` is unusable for this.** Against live staging,
  `check('16px "TotallyNotARealFont"')` returns **`true`** — an unknown family
  resolves to a fallback and the browser reports nothing left to load. A check
  built on it would *pass* for a font that was never registered, the inverse of
  its purpose. Assert on the `FontFace` registry instead, where a font served as
  HTML fails OTS parsing and lands in `error`.
- **`unloaded` is not a failure.** A face is fetched on first use, so
  `HankenGrotesk_500Medium` is legitimately unloaded on a screen with no
  medium-weight text. Requiring all four faces would go red on a copy change.

**Known debt, allow-listed with its reason inline:** the deployed app logs
`Minified React error #418`, a hydration mismatch between the prerendered HTML
and the first client render. The app renders and works. It is allow-listed
narrowly so the console check still fails on anything new; if it is ever fixed,
delete the entry so a regression is caught again.

## Resend Is The Email Provider (2026-08-21)

**Decision:** Transactional email goes out through **Resend**, from
`mail.boxops.dev`. The application talks to it behind a two-driver seam
(`MAIL_DRIVER=log` locally and in tests, `MAIL_DRIVER=resend` on staging), so no
code path is provider-aware.

**Rationale:** SES was the obvious alternative and was rejected because nothing
else in this stack is on AWS — the app runs on Fly with Neon, so SES would add an
IAM surface and a second cloud account for one capability. At this volume both are
free, so cost did not decide it; onboarding did. SES starts every account in a
sandbox that only sends to pre-verified addresses and requires a written
production-access request, while Resend needs only domain verification. The seam
is the hedge: if volume or deliverability ever argues for SES, one driver is added
and one env var changes.

## Invite Delivery Reports Status Synchronously, With No Send Log (2026-08-21)

**Decision:** The invite email is sent **inline** inside `createInvite`, and the
create response carries `delivery: 'sent' | 'failed'`. There is no send log
table, no `delivery` column, and no retry sweep. A send failure does **not** roll
back the invite — the invite is created and the owner is told to fall back to the
copy-link affordance, which is why that affordance is deliberately retained.

**Rationale:** At this volume the failures worth designing for are permanent, not
transient — a typo'd address, a hard bounce, a mis-set key — and a retry cannot fix
any of them. A human is always on screen at the moment an invite is created, so
synchronous truth reaches exactly the person who can act on it; a queue would move
the failure somewhere nobody is looking. A retry sweep would also need a scheduler,
and staging runs two Fly machines, so it would inherit the duplicate-cron problem
before delivering any value. Both a send log and retries are purely additive later:
the seam already isolates the provider, and `delivery` is a response field, so
adding persistence breaks no contract.

# Area: Frontend and design

## Impeccable Is the Design Source of Truth (Pencil Retired)

**The binding design contract is `frontend/DESIGN.md`** — direction **"Clean Ink"** —
together with its sidecar `frontend/.impeccable/design.json` and the token layer
`frontend/constants/design.ts`. All frontend design work goes through the **`impeccable`
skill**.

**Pencil is retired.** The `.pen` files in `/designs/` are historical reference only.

Rationale: the `.pen` files were a *parallel* description of the UI, so they drifted from
the app the moment code moved — the Phase 2 audit logged dozens of design-vs-app
discrepancies that were really design-file staleness. `DESIGN.md` is derived from the
shipped artifact, so it cannot drift the same way, and its tokens are imported by the
code rather than transcribed into it.

Rules:

- Claude MUST NOT treat a `.pen` file as a specification, and MUST NOT gate work on a
  `.pen` frame existing. **The "Design Pre-Check" rule is withdrawn.**
- The `ux-designer` agent is **retired** (`.claude/agents/ux-designer.md.retired`) and
  MUST NOT be dispatched.
- `docs/log/archive/PENCIL_DESIGN_CODE.md` is superseded and kept only as a historical record.
- Every color, space, type and elevation value comes from `constants/design.ts`. Raw hex
  and the legacy `theme.ts` / `AppColors` / `Spacing` are debt, not patterns.
- Screens are composed from `frontend/components/cleanink/` primitives, following an
  already-migrated screen as the exemplar.
- The named DESIGN.md rules are binding: **One Accent**, **Two Reds**, **Named-Face**,
  **Hairline-First**, **Same-Hue Chip**; `Status.open` is reserved for open/available;
  **there is no success role** (confirm with quiet meta text, never a green banner).

Supersedes the Pencil design-to-code workflow and the mandatory Design Pre-Check in
`CLAUDE.md` and `docs/dev/FRONTEND_WORKFLOW.md`.

## On Mobile Every Staff Screen Names Itself In The Header; The Drawer's Gym Name Is The Switcher (2026-12-07)

On mobile the owner and coach screens (Members, Coaches, Invites, Announcements, Settings, My Assigned Classes,
Find a box) show their own title in the header bar, beside the hamburger, exactly like the athlete tab screens.
The title is no longer repeated in the page body. The header is the same height on every screen. On desktop the
title stays at the top of the page on the gray ground (no white band, no divider), as on Members. The gym name
with its switcher and Log Out moves from the mobile header into the top of the mobile drawer (`GymMenu`), so
switching gyms stays one tap behind the hamburger. The desktop sidebar is unchanged for now; a gym dropdown on
its current-gym label is expected later.

This replaces the part of "Every Role Gets The Athlete's Five Tabs; Role Extras Live In One Sidebar" (2026-12-04)
that put the gym name and its switcher in the mobile header with the page title beneath it. The rest of that
entry stands.

**Rationale:** the same shell should look the same for every role. The box name in the header read as the
screen's identity and hid the page the person was on; the athlete screens already put the title there.
Schedule keeps the gym name in its header, and a screen whose title is not fixed (class details) keeps its own.
