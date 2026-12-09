# Log

Append-only, newest first: one dated entry per piece of work, at most three lines, with commit
references. Entries are never edited later. For what is true now read `docs/STATUS.md`; for the older
history (up to 2026-11) read `docs/log/archive/PROJECT_STATE-through-2026-11.md`.

## 2026-12-09

- **Payment tracking.** The owner marks members paid (one or a batch, method and date), voids a mistake, reads a member's history and a monthly total, and filters Members by Overdue and Due soon; manual, owner-only, append-only, no invoices (`membership_payments`, migration `1789207200000`; expiry arithmetic `6e6af30`, record and mark paid `6b9e153`, batch `aad03b6`, void `f592ee9`, reads `987d802`, e2e `9ded773`, screens `adc94fb` `9a4295e` `f2373c3`). New plan assignments now default to auto-renew off (`9357590` `2eb0f43` `224c81f`, migration `1789120800000`). Four decisions recorded; live-walked on a throwaway database.

## 2026-12-08

- **Invite card shows the box avatar; a date-dependent test fixed.** The invite validation response carries `gymLogoUrl` and the card uses the shared `Avatar`; the box-avatar remove button no longer says "Uploading…"; `class-series` "not_published" no longer fails on days whose year-ahead date is a Wednesday (its window held three Wednesdays, not two). Found while doing it: CI never runs the backend e2e specs (STATUS, Open).
- **A box has an avatar.** The owner sets, replaces or removes it (Settings > Profile, or an optional step in the setup wizard, uploaded after the box exists); the sidebar shows it left of the box name, the owner's desktop rail shows the box instead of the BoxOps mark, and initials stand in when there is none. `gyms.logoKey` replaces the dead `logoUrl` (migration `1789034400000`), `/api/gyms/:gymId/logo`, tenant check mutation-proved; saving the profile or avatar refreshes the sidebar. Verified with a real upload to dev R2.
- **The scheduled staging smoke check does run on its own, but about every 10 hours.** 21 scheduled runs since 2026-11-29, none failed; GitHub throttles the 30-minute cron. STATUS, the pre-prod checklist and the workflow comment now say so.

## 2026-12-07

- **Geocoding is narrowed to the box's country.** Verifying staging found "Rua da Alegria 12, Porto" pinned in Brazil (no country hint); the geocoder now sends the country derived from the gym's time zone (`countryForTimezone`, PT/ES/FR/DE/IT/NL/BR and neighbours; an unknown zone gives no hint). Mapbox's `confidence` was not used as a guard: it reads `low` even for the correct Porto match. Commit `0b03f27`.
- **Find a box, slice 2: nearby and map.** A listed box is pinned by geocoding its address on save (`gyms.latitude/longitude`, migration `1788948000000`, `Geocoder` seam with off/fixed/mapbox drivers, Mapbox permanent geocoding; a failure never fails the save; unlisting clears the pin), `POST /api/gyms/nearby` returns listed, active, pinned boxes nearest first, and Find a box gains "Use my location", distances and a web-only Mapbox list/map toggle (8 locales, journey 22). Needs `GEOCODER_DRIVER=mapbox` + `MAPBOX_ACCESS_TOKEN` (API) and `EXPO_PUBLIC_MAPBOX_TOKEN` (web build) to be real. Plan `docs/log/plans/2026-12-07-find-a-box-slice-2.md`. Commits `f4a580b`, `f655a1b`, `92fa4ec`.
- **Find a box, slice 1: search.** An owner can list the box in search (`gyms.listed`, off by default, migration `1788861600000`, switch in Settings > Profile); any logged-in person can search listed, active boxes by name or location (`GET /api/gyms/search`, 5-field projection, max 20) from a new Find a box screen, an item in the sidebar and the athlete top bar (and a button on the no-gym screen). 8 locales, journey 21. The map and nearby view are slice 2. Design `docs/log/specs/2026-12-06-find-a-box-design.md`, plan `docs/log/plans/2026-12-07-find-a-box-slice-1.md`.
- **Staff screens name themselves in the mobile header.** Members, Coaches, Invites, Announcements, Settings, My Assigned Classes and Find a box show their title in the header (the athlete tabs' pattern), at one header height; Invites and Find a box titles sit on the gray ground like Members; the gym switcher moved into the mobile drawer's gym name. Decision logged in `docs/DECISIONS.md`.

## 2026-12-06

- **Invites show their plan, the Invites list survives a reload, and the Coaches invite button matches Add class.** `GET /invites` now returns `membershipPlanName` (one gym-scoped lookup per page); the Invites screen used to show only invites created since the page opened, and now loads the gym's athlete invites (revoked ones hidden, spinner instead of an empty-state flash) with a quiet "Plan: X" line under the email (8 locales). Coaches' invite button now uses the shared `Button` on desktop and the bare accent `+` on mobile. Uncommitted.
- **An owner can pick a plan when inviting an athlete.** Optional "Membership plan" picker in the invite form (owners only, 8 locales); the plan is stored on the invite (`invites.membershipPlanId`, migration `1788775200000`) and activated when the athlete accepts, so they see the schedule at once instead of "No plan yet". A coach sending a plan gets 403; an archived plan at acceptance just means no plan. The invite modal's pickers no longer get clipped or covered. Design `docs/log/specs/2026-12-06-plan-at-invite-design.md`, plan `docs/log/plans/2026-12-06-plan-at-invite.md`. Uncommitted.

## 2026-12-05

- **No more guard-message flicker on reload.** `SessionGate` (root layout) covers the app with a spinner until the saved session and gym have loaded, so Members no longer flashes "Access denied" nor Schedule "select a gym" first. Journey 19 watches the DOM across reloads and fails without the gate. Uncommitted.
- **Recurring series up to 1 year, with the limit shown.** The cap rose from 6 months; the form checks it, names the latest end date in the error and hints at it under the dates (8 locales). The weekday chips now sit on one line so Sunday no longer crowds the next label. Journey 3 now expects the no-plan notice. Uncommitted.
- **"No plan yet" notice for members without a plan.** A freshly invited athlete (or one whose plan ended) got a red permission error on Schedule and My Bookings; the schedule 403 now carries `code: NO_ACTIVE_PLAN` and both screens show a quiet explanation (8 locales). Picking a plan at invite time is logged in STATUS as to do later. Uncommitted.
- **Invites for people who already have an account; Members can add an athlete in place.** A signed-out invite link now offers "Log in to join" (login prefilled with the invited email, returns to the invite after password or Google login, then one tap to join) with "Create an account" as the quiet option; a signed-in stranger is told the invite is for another address and offered log out. Members' invite button opens the shared `CreateInviteModal` in place (it was white-on-white on mobile and redirected to Invites), and the Invites and Members add buttons now match Add class. Frontend only, 4 new locale keys × 8. Uncommitted.
- **Google sign-in.** `POST /api/auth/social` verifies a Google ID token and signs in, links or creates the user: an existing account with the same verified email is merged into (an unverified one is verified and loses its password), a different Google id on that email is refused (409); "Continue with Google" on Login and Register, web only. Design `docs/log/specs/2026-12-05-social-login-design.md`, plan `docs/log/plans/2026-12-05-social-login.md`. Uncommitted.
- **Email verification: a new account cannot log in until its emailed link is opened.** Register returns no token and mails a 24 h single-use link (8 locales); login answers a correct password on an unverified account with 403 `EMAIL_NOT_VERIFIED`; existing users grandfathered by migration `1788602400000`; `verify-email` signs the user in, `resend-verification` is throttled to one per 2 minutes. Design `docs/log/specs/2026-12-05-email-verification-design.md`, plan `docs/log/plans/2026-12-05-email-verification.md`. Uncommitted.
- **Desktop top nav hidden for owners and coaches.** Their left rail already lists the five tabs; athletes keep the top nav.
- **Backend e2e no longer races, dead nav keys gone.** `athlete-schedule.e2e-spec.ts` cleans up only its own rows (it deleted whole tables and broke parallel suites); `nav.dashboard` and `nav.classes` removed from all 8 locales. Uncommitted.
- **No cancel after booking closes; no layout shift on the schedule.** Booked or waitlisted athletes see "Booking closed. This can no longer be cancelled." instead of a Cancel button on the Schedule cards, My Bookings and Class Details (one new string, 8 locales); the "Today" link keeps its space instead of mounting and unmounting; Schedule, My Bookings and Class Details refetch every minute (the server closes booking on a one-minute tick) so a stale screen stops offering Cancel. Uncommitted.

## 2026-12-04

- **Staff are athletes, one navigation for every role.** Active owners and coaches get the athlete schedule of their own gym (no rows, tenant-tested); every role gets the athlete's five tabs and one top-left sidebar button, owners and coaches keep the desktop rail (also beside the tab screens). Owner feedback pass: owner and coach screens now share the athlete's mobile header and five bottom tabs, and every drawer starts with the gym name. Uncommitted at the time of writing.
- **One schedule, Log Out in every drawer, mobile bookings table fixed.** Dashboard merged into the Schedule tab (staff tap opens class management, owner `+` creates), broken Classes item removed, `flex: 0` collapse fixed in the stacked Bookings cards. Uncommitted.
- **Athletes see who is booked.** Class Details shows the Booked and Waitlist tables (full names) for classes the athlete can see; bookings endpoint opened to athletes with the Visibility Rule, tenant-tested. Uncommitted.

## 2026-12-03

- **Athlete schedule reaches any week.** Week/Day toggle replaced by a week stepper, "Back to today" and a Mon–Sun day strip (dots mark days with classes); the list shows the selected day. Four new strings in all eight locales, non-English drafted by Claude.

- **Owner mobile schedule opens on today.** The day strip preselected Monday; it now starts on today's weekday. Three tests that assumed Monday are weekday-independent.

- **Recurring series management.** Owners cancel or edit "this and following" from any series class (two routes, per-class skip reasons, per-class notifications); waitlisted athletes are now told of a cancellation. Also fixed: editing coach, space or class type never saved. Uncommitted at time of writing.

- **Athlete schedule shows only the current period.** Week = this Monday–Sunday and Day = today, in the gym's zone; before, Week listed every past class and Day fell back to the nearest day. A quiet week or day now says "no classes scheduled this week / today" (all eight locales). Uncommitted at time of writing.

- **Translations, stage 2.** pt-BR, de, es, fr, it, nl added and enabled on both sides (screens, notifications, three emails); drafted by Claude, no native review yet. Price placeholders pinned to `75.50` to match the parser.

- **Translations, stage 1.** English and pt-PT, per person: screens, notifications, three emails, dates; machinery for eight locales, six still to be translated. Spec `docs/log/specs/2026-12-02-translations-design.md`, plan `docs/log/plans/2026-12-02-translations.md`. Uncommitted at time of writing.

## 2026-12-02

- **Announcements.** An owner sends plain text to every active member and coach of the gym as one notification each; nothing is stored, so no edit or delete. The send confirm names the audience instead of a count, since the count is only known after posting (`POST /api/gyms/:gymId/announcements`, owner screen `announcements`).

- **Profile photos verified on staging.** A real upload, replace and remove works on `app.boxops.dev` against the staging R2 bucket; the checklist item is ticked for dev and staging, and production keeps its own open item.

- **Profile photos.** A photo belongs to the user and lives in public Cloudflare R2, uploaded straight from the client through a presigned URL; shown on the profile and on every member, coach, roster, attendance and results list (`2893fcc`, `19987b1`). Dev bucket verified live; staging needs its Fly secrets and a deploy. An EU-jurisdiction bucket needs `R2_JURISDICTION=eu`, or every upload is a 403 that looks like a bad token.

- **Schema drift fixed.** The PersonalRecords migration built named constraints, a unique name, a cascading user FK and `gen_random_uuid()` ids that the entities never declared (19 statements of drift, red CI since 11-30). The entities now declare them, and migration `DropRecordIdDefaults` removes the two id defaults. The old fifth `@Check` tested `reps` where `repsInFinal` was meant.

- **Coach sees results again.** `43c71e4` redirected coaches off `/class-management` and left them no results view (journey 09 went red in CI). `coach-class-details` now renders the `ResultsPanel`, and journey 09 reads it there. Still red in CI: backend `Schema drift` on `personal_records` and `movements`, since 11-30.

## 2026-12-01

- **Suspended banner.** `GET /api/me/gyms` now carries each gym's `status`; `GymSuspendedBanner` sits above the root `Stack` for every role and shows only when the current gym is not `active`. Seen live on desktop and mobile. Left open: on native the bar sits under the status bar with no inset.

- **Gym suspension is reachable.** `scripts/gym-status.sh <gym-id> active|suspended` sets `gyms.status`; no admin actor, role or endpoint (decision recorded). Tried on dev: suspend, restore, unknown id and a hostile id all behave. Open: the app shows no suspended banner, a blocked write reads "You do not have permission to do that."

- **Routes only in `app/`.** 30 style files to `screen-styles/`, the `class-management` and `gym-settings` helpers to `components/`; bell on owner Members, Invites, Coaches, Gym Settings (mobile); a coach at `/class-management` is sent to `coach-class-details`. The hidden `(tabs)/schedule` under login stays: `anchor: '(tabs)'` is what makes Back work after a deep link. `43c71e4`.

- **Console noise, cheap half.** Profile no longer fires `GET /api/me` before the token (a 401 on every load); the `members` <-> `MemberDetailsPanel` require cycle is gone. Left open: ~50 style/helper files inside `app/` (phantom routes), the hidden `(tabs)/schedule` behind login (`anchor`), the SVG responder-props warning. `81e0595`.

- **Coach class details loads the class.** Reload or deep link of `coach-class-details` now fetches `GET /classes/:id` instead of relying on route params; the form waits for the real state, 404/403 show the error state. `e880bc6`.

- **Mobile polish.** Tab label "Bookings", short Gym Settings tab labels on phones, a branded not-found page, real error copy on reset-password and invite. Coach attendance default (Present on mobile only) left open as a product call. `de8e0fc`.

- **Nav gaps, part 1.** Owners and coaches get a Profile item (opens /profile, change password and notification settings); owner schedule and coach classes mobile headers get the bell. Coach sidebar on `/class-management` and bell on other staff screens still open. `5e323b0`.

- **Mobile sweep, group 1.** Tab bar icons and label clipping, login/register show the real error and Enter submits, coach class page shows an error for a missing class, log-results chips wrap. Other findings are on Trello (Backlog). `4e573f3`.

## 2026-11-30

- **Records trend chart.** The workout page (`record-detail`) draws a line of estimated 1RM (lifts) or score (benchmarks) over time, with 3M / 6M / 1Y / All chips; tap a point for its date and score. Faster times plot higher, scaled results are hollow dots, the PR is ringed (crimson would be a second accent beside the page's button). Frontend only; adds `react-native-svg`; spec `docs/log/specs/2026-11-30-records-trend-chart-design.md`.

- **Hero descriptions filled.** The seven Heroes seeded without text (Josh, Badger, Daniel, Tommy V, Holleyman, Kalsu, Hansen) got their workout from crossfit.com via migration `HeroDescriptions`, loads converted lb to kg. The seeded Girls and other Heroes were written from memory and are not yet checked.

- **Personal records, v1 (athlete-only).** Lift rep-maxes (1RM to 10RM, estimated 1RM) and Girls / Heroes results (time or rounds+reps, RX or scaled, a note on how it was scaled), with history. Keyed on the athlete, not a gym (decision logged in `docs/DECISIONS.md`); global seeded catalogue of 15 lifts, 15 Girls, 15 Heroes. Backend `PersonalRecords` migration, `/api/athletes/me/records` incl. a feed that marks PRs; frontend: a logbook home (`(tabs)/records`), a movement picker (`movements`), and whiteboard (benchmarks) and ladder (lifts) pages (`record-detail`). The first layout copied the reference gym app and was replaced. Commits `aff2f7a` (backend), `4506218` (frontend).
- **Left out of v1:** favourites, sort, export, trend chart, a coach view, more catalogue; Backlog card https://trello.com/c/9z96WKYW. Seven Heroes (Josh, Badger, Daniel, Tommy V, Holleyman, Kalsu, Hansen) have no description until the standard text is checked.

## 2026-11-29

- **Two decisions logged:** API docs private in production; the renewal scheduler stays server-local (won't-fix). Both in `docs/DECISIONS.md`.
- **Docs restructure.** Three layers: `docs/STATUS.md` (front door), `docs/product/` + `docs/DECISIONS.md` + `docs/dev/` (current truth), `docs/log/` (this log, epics, specs, plans, archive). One decision log, a link-check script and CI job, a cheaper sync rule in `CLAUDE.md`. `d9c02fa`, `2f351f6`; spec `docs/log/specs/2026-11-28-docs-restructure-design.md`.

## 2026-11-28

- **Per-gym timezone, closed.** A gym has an IANA timezone and a class's start is an instant resolved at write time; both schedulers compare instants. Follow-ups: the athlete schedule picks "today" in the gym's zone (`18a15b7`, live-verified); the renewal scheduler staying server-local was decided won't-fix.
- **Class states enforced by Postgres.** `CK_classes_state` rejects any state outside the lifecycle, declared on the entity and added by migration `ClassStateCheck`. `c7c57dc`.
- **CI recovered.** `ubuntu-latest` became Ubuntu 26.04, where Playwright cannot install Chromium, so every push was red and nothing deployed: pinned to `ubuntu-24.04` (`b5c1b83`). That exposed three raw class inserts missing `startsAt` (e2e seed helper, dev reset, staging seed), fixed in `26ef13f`. Actions moved to their Node 24 versions (`64aa5b4`), flyctl setup pinned (`e0dcdb1`).
- **API docs private in production, scheduled staging smoke check.** `/api-docs` returns 404 unless `API_DOCS_ENABLED=true`; a workflow re-runs the read-only smoke test every 30 minutes (`cecb060`, `d1057cb`).
- **Smaller.** Shared owner sidebar on gym settings (`37d01ad`); web branch of the alert shim covered (`fe20366`); dev reset aborts and rolls back on error (`069093b`); Node 24 pinned and the `.env.local` override trap documented (`5825676`).
