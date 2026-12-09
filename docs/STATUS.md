Last verified: 2026-12-09, against the code at commit `f2373c3` (the last commit that touched code; later ones are docs and CI only). Only the Members and plans, Translations and Payments rows were re-checked on this date

# BoxOps status

BoxOps is a multi-tenant platform for independent CrossFit boxes: athletes book classes, coaches run
them, owners configure the gym and its members. NestJS backend (`backend/`), Expo / React Native Web
frontend (`frontend/`), PostgreSQL. **Read this first. It states what is true now; the code wins if
they disagree, and history lives in `docs/log/`.**

## What exists

| Area | What works | Where |
|---|---|---|
| Accounts and auth | Register (the account stays unusable until the emailed link is opened, then login is allowed), login (JWT), Google sign-in on the web (merges into an existing account by verified email), email verification with resend, forgot and reset password, change password, switch active gym, invites for athletes and coaches (accept flow; an owner can attach a plan to an athlete invite), password and invite emails (Resend) | `backend/src/api/auth/`, `api/invite/`, `SocialLoginService`; screens `login`, `register`, `verify-email/[token]`, `forgot-password`, `reset-password/[token]`, `invite/[inviteToken]`, `(tabs)/profile` |
| Gym setup | Create a gym, profile (name, description, location, timezone, logo URL), one gym per owner, a gym freezes read-only when suspended | `api/gym/`, `GymProfileController`; `gym-setup`, `components/gym-settings/ProfileTab` |
| Gym configuration | Spaces, class types, membership plans | `GymConfigurationController`; `components/gym-settings/*Tab` |
| Classes | Create, edit, delete; weekly recurring series (create; cancel or edit "this and following"); programming; lifecycle Published → Booking Closed → In Progress → Completed → Archived, advanced every minute by a scheduler or manually; start time stored as an instant in the gym's own timezone | `ClassSchedulingController`, `ClassProgrammingController`, `class-lifecycle.scheduler.ts`; `create-class`, `edit-class`, `class-management/*` |
| Booking | Book, cancel, waitlist with promotion, class visibility gated by the athlete's plan and its expiry (active owners and coaches are implicit athletes of their gym, no plan needed); every role gets the athlete's five tabs and one sidebar, owners and coaches keep a desktop rail | `ClassBookingController`; `(tabs)/schedule`, `(tabs)/my-bookings`, `class-details` |
| Attendance and results | Mark attendance, log and edit results, personal training history | `ClassResultsController`, `AthleteController` (`athletes/me/history`); `coach-mark-attendance`, `log-results`, `(tabs)/training-history` |
| Coach | Assigned classes, programming, attendance and results; owners can disable a coach | `CoachClassesController`; `coach-classes`, `coach-class-details`, `coaches` |
| Members and plans (owner) | Member list, add manually, assign a plan, extend, auto-roll on or off, suspend or resume a member; plans roll or expire hourly. **Payment tracking** (manual, owner only): Mark paid per member or in a batch with a method and date (moves the expiry one cycle and turns auto-renew off; new assignments default to auto-renew off), void with undo of the expiry, payment history in the member panel, Overdue and Due soon filters, a monthly payments view with a total | `GymMembersController`, `GymPaymentsController` (`/api/gyms/:gymId/payments`, `members/:membershipId/payments`), `MembershipPaymentService`, `membership_payments`; `members`, `components/members/*` |
| Box avatar | The owner sets, replaces or removes the box's avatar (Settings > Profile, or an optional first step of the setup wizard); the sidebar shows it left of the box name (owner and coach desktop rail, every role's mobile drawer), initials when there is none; find-a-box rows and the invite card use it too | `GymLogoController` (`/api/gyms/:gymId/logo`), `GymLogoService`, `gyms.logoKey`; `components/AppSidebar`, `components/GymMenu`, `components/gym-settings/ProfileTab`, `app/gym-setup` |
| Profile photos | Set, replace or remove a photo (JPEG or WebP, resized to 512px, uploaded straight to Cloudflare R2); it belongs to the user, shows in every gym, and falls back to initials. Shown on the profile and on the member, coach, class-roster, attendance and results lists | `UserController` (`/api/me/avatar`), `infrastructure/storage/`; `(tabs)/profile`, `components/cleanink/Avatar` |
| Announcements | An owner sends a plain-text message (up to 1000 characters) to every active member and coach of the gym, as a notification each. Nothing is stored, so it can't be edited or taken back | `AnnouncementsController` (`/api/gyms/:gymId/announcements`); `announcements` |
| Find a box | An owner can list the box in search (a switch in Settings > Profile, off by default). Any logged-in person, including one with no gym, can search listed, active boxes by name or location text and sees name, location, description and a line telling them to ask the box to add them with their email. Only listed boxes with an active status appear, as a fixed projection (no member or owner data). Reached from the sidebar and drawer (every role), the athlete's desktop top bar, and the no-gym screen. Joining stays by the owner's invite or add-member. A person can also tap "Use my location" and see listed boxes within 50 km nearest first, with distances, and on web (with a Mapbox token) as pins on a map. A listed box is pinned by geocoding its address when its owner saves (Mapbox permanent geocoding, server-side, narrowed to the gym's country from its time zone, a failure never fails the save); an unlisted box keeps no pin, and the owner is told when an address could not be placed | `GymSearchController` (`/api/gyms/search`), `SearchGymsService`, `gyms.listed`; `find-box`, `components/gym-settings/ProfileTab`, `NearbyGymsService` (`/api/gyms/nearby`), `Geocoder` (`infrastructure/geocoding`, `GEOCODER_DRIVER`), `components/find-box/BoxMap.web` |
| Owner schedule | One Schedule tab for every role: week stepper, day strip, booked counts; a tap opens class management for staff; `+` creates a class; `/schedule-dashboard` redirects | `GymScheduleController`; `(tabs)/schedule` |
| Personal records | Athletes log lift rep-maxes (1RM to 10RM, estimated 1RM) and Girls / Heroes benchmark results (time or rounds+reps, RX or scaled, note), as a logbook feed with PRs marked, a whiteboard page per benchmark and a ladder per lift, each with a trend chart over time; per athlete, not per gym; athlete-only | `PersonalRecordController` (`/api/athletes/me/records`); `(tabs)/records`, `movements`, `record-detail` |
| Notifications | In-app list for booking created, waitlist promoted, class cancelled, class modified, and opt-in class reminders | `NotificationController`, `notification-reminder.scheduler.ts`; `notifications` |
| Translations | Eight languages (English, `pt-PT`, `pt-BR`, German, Spanish, French, Italian, Dutch), per person (`users.locale`, picker on the profile). Screens, in-app notifications (rendered at read time in the reader's language), the invite, reset and password-changed emails, dates, payment amounts (euro, formatted per language; other numbers are not yet locale-formatted). Gym- and user-authored text and announcements are never translated | `frontend/i18n/`, `frontend/locales/`, `backend/src/infrastructure/i18n/`, `notification-copy.ts`, `infrastructure/mail/templates/`; `docs/dev/TRANSLATIONS.md` |

Class and gym changes are tenant-scoped everywhere: every query and mutation is bound to a `gymId`.

## Not built

Present in `docs/product/PRODUCT.md` scope but absent from the code (each checked by search on 2026-11-29):

- **Payments, beyond manual tracking:** online member payments, owner billing (BoxOps charging the box), invoices (BoxOps issues no tax documents), drop-ins and class packs. Tracking exists (see Members and plans); no money moves through BoxOps.
- **Announcements, beyond v1:** a sent history, retracting or editing one, targeting by role or plan, scheduling.
- **QR-code join.** Joining is by invite link only.
- **Opening hours and amenities** on the gym profile (a logo URL exists).
- **Social login beyond Google on the web:** Apple, and native iOS/Android Google sign-in (needs the native apps first).
- **Native app link hand-off.** Email links (invite, reset, and soon verification) open the web app in a browser. Opening the native iOS/Android app instead needs universal links and app links, to be done once native apps are built and distributed (`docs/log/specs/2026-12-05-email-verification-design.md`).
- **Personal records, beyond v1:** favourites, sort, export, a coach or owner view (needs a visibility decision first), and the wider catalogue (Notables, Games, gymnastics, monostructural).
- **Push notifications.** Device tokens can be registered, but nothing sends a push. Declared out of MVP scope.
- **Platform admin** (Phase 4): `ApproveGymRegistration`, `RequestGymInfo`, `SuspendGym`, `UnsuspendGym`. Definitions are in `docs/product/COMMAND_MODEL.md`; none is built, and there is no admin actor in MVP. The operator suspends a gym with `scripts/gym-status.sh` (see `docs/DECISIONS.md`). Every role sees a "This gym is suspended" bar (`GymSuspendedBanner`, fed by `status` on `GET /api/me/gyms`); a blocked write still shows the generic 403 copy.

## Open

- **Board:** https://trello.com/b/Za3LFnL0 (Backlog is empty as of the last verification).
- **Before production** (`docs/dev/PRE_PROD_CHECKLIST.md`): backups and a tested restore (deferred until production), real monitoring and a pager (a scheduled smoke check exists and emails on failure), and the Cloudflare proxy for `api.boxops.dev`.
- **Profile photos and box avatars on production:** dev and staging are verified with real uploads (profile photos 2026-12-02; box avatar on dev 2026-12-08); production has no bucket, domain or token until it exists (`docs/dev/PRE_PROD_CHECKLIST.md`).
- **CI does not run the backend e2e specs.** The backend job runs types, lint (report-only), unit tests and the schema-drift check; the `e2e` job is the frontend browser journeys. The 34 specs in `backend/test/` (about 480 tests, including the tenant-isolation ones) run only when someone runs `npm run test:e2e` in `backend` against `crossfit_box_api_e2e`. Wiring them into CI is unplanned.
- **Deferred:** the full remote end-to-end harness against staging (`docs/log/plans/2026-08-21-staging-phases-4-6.md`, Task 9); a read-only smoke test covers deploys instead.

## Where to look

| For | Read |
|---|---|
| What the product is and its scope | `docs/product/PRODUCT.md` |
| How each role moves through the app | `docs/product/USER_JOURNEYS.md`, `docs/product/MVP_SCREENS.md` |
| The domain and commands | `docs/product/DATA_MODEL.md`, `docs/product/COMMAND_MODEL.md` |
| Why something was decided | `docs/DECISIONS.md` (index at the top) |
| How to run it, test it, deploy it | `docs/dev/LOCAL_DEV.md`; `scripts/README.md` |
| Frontend design rules | `frontend/DESIGN.md`, `docs/dev/FRONTEND_WORKFLOW.md` |
| Backend architecture rules | `docs/dev/ARCHITECTURE.md` |
| How to add or review a language | `docs/dev/TRANSLATIONS.md` |
| What was done, and when | `docs/log/LOG.md` |
| The reasoning behind a feature | `docs/log/epics/`, `docs/log/specs/`, `docs/log/plans/` |
| The API contract | Swagger at `/api-docs` on a local backend (private in production) |

## Environments

- **Local:** backend `:3000` (that port may already be taken, for example by Grafana), web `:8081`, PostgreSQL in the `crossfit_postgres` container on `:5432`. Databases: `crossfit_box_dev` (yours), `crossfit_box_e2e` (Playwright), `crossfit_box_api_e2e` (backend e2e). Node 24 (`.nvmrc`). Seeded users use the password `password123`.
- **Staging:** https://app.boxops.dev (Cloudflare Pages) and https://api.boxops.dev (Fly.io, region `fra`, Neon database `boxops_staging`; `/health` answers, `/api-docs` does not). Demo accounts end in `@demo.boxops.dev`. It deploys itself on every green push to `dev`.
- **CI:** seven jobs in `.github/workflows/ci.yml` (doc links, backend, frontend, image, e2e, deploy, staging smoke), plus `staging-smoke-scheduled.yml`, scheduled every 30 minutes but run by GitHub only about every 10 hours (21 runs in 9 days, none failed, checked 2026-12-08): a safety net, not monitoring.
- **Branches:** `dev` is the default and the working branch. `main` is a stale snapshot, hundreds of commits behind.

## How this file stays true

After finishing work: add a dated line to `docs/log/LOG.md`; edit the one line of this file that changed
(a capability added, an open item opened or closed); record any decision in `docs/DECISIONS.md`. Update
the `Last verified` line only after re-checking the rows against the code.
