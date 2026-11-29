> History. Not authoritative. Current truth: docs/STATUS.md and docs/DECISIONS.md.

# Project State

**→ See `docs/log/epics/GYM_OWNER_EPIC.md` for completed epic details**  
**→ See `docs/log/epics/COACH_MVP_EPIC.md` for completed epic details**  
**→ See `docs/log/epics/AUTH_JWT_EPIC.md` for completed epic details**  
**→ See `docs/log/epics/AUTH_FLOWS_EPIC.md` for completed epic details**  
**→ See `docs/log/epics/ATHLETE_SCREENS_EPIC.md` for completed epic details**
**→ See `docs/log/epics/INVITE_ONBOARDING_EPIC.md` for completed epic details**
**→ See `docs/log/epics/LOG_RESULTS_EPIC.md` for completed epic details**
**→ See `docs/log/epics/CLASS_MANAGEMENT_EPIC.md` for completed epic details**
**→ See `docs/log/epics/GYM_SETTINGS_EPIC.md` for completed epic details**
**→ See `docs/log/epics/CLASS_LIFECYCLE_EPIC.md` for completed epic details**
**→ See `docs/log/epics/MEMBERS_EPIC.md` for completed epic details**
**→ See `docs/log/epics/EDIT_CLASS_EPIC.md` for completed epic details**
**→ See `docs/log/epics/REVOKE_COACH_EPIC.md` for completed epic details**
**→ See `docs/log/epics/ATHLETE_PROFILE_EPIC.md` for completed epic details**
**→ See `docs/log/epics/GYM_PROFILE_EPIC.md` for completed epic details**
**→ See `docs/log/epics/NOTIFICATIONS_EPIC.md` for completed epic details**
**→ See `docs/log/epics/MEMBERSHIP_PLANS_EPIC.md` for completed epic details**
**→ See `docs/log/epics/EMAIL_SERVICE_EPIC.md` for completed epic details**
**→ See `docs/log/epics/PASSWORD_RESET_EPIC.md` for completed epic details**

## Product

Crossfit class booking application.

## Per-Gym Timezone (2026-11-28) — implemented on `dev`, pushed

Tasks 1–10 committed (`332125e` … `376dd52`); Task 11 docs in this change. A gym now
has an IANA `timezone` (default `Europe/Lisbon`), classes carry `startsAt` (timestamptz)
derived at write time, the lifecycle scheduler and reminders read it, and the frontend
detects the zone at setup and edits it in the profile tab. Decision: `docs/DECISIONS.md`.
Plan: `docs/log/plans/2026-08-25-per-gym-timezone.md` (kept untracked).

Closed 2026-11-28; Trello card `wYpu7bvL` Verified, SQL recompute checked live. The athlete
schedule now works out "today" in the gym's zone (`timezone` on the schedule response,
`todayInZone` in `utils/datetime.ts`; card `UDtizpnN`). No follow-ups left: `BQQI3r44`
(renewal scheduler's server-local assumption) was decided won't-fix on 2026-11-28, since the
hourly sweep tolerates it and the read-time guards enforce access.
The coach-classes `startsAt` fix shipped as `I6YUIyp2`. The `timeZone: 'UTC'` formatters in
`schedule.tsx` and `members.tsx` format bare date strings and are correct as they are.

## Current Phase (2026-08-20)

**Staging Infrastructure — Phases 1–3 COMPLETE.** Design spec:
`docs/log/specs/2026-08-20-staging-infrastructure-design.md`. Plan (13 tasks):
`docs/log/plans/2026-08-20-staging-phases-1-3.md`. All 13 tasks implemented,
verified and committed on `dev` — pushed to `origin/dev`, **not merged to `main`**.

Before this work nothing had ever been deployed: no CI, no Dockerfile, no cloud config, no
path from an empty database to the current schema. Phases 1–3 make the apps *deployable*
and gate them; they do **not** provision anything and cost nothing.

**Phase 1 — deployable apps**
- ✅ `GET /health` — unauthenticated, pings the DB, 503 when it is down, leaks no driver
  message. Playwright's `webServer` now waits on it instead of `/api-docs`.
- ✅ `database.config.ts` rewritten as `buildDatabaseConfig(env)`: `DATABASE_URL` takes
  precedence over the discrete `DB_*` vars, `DATABASE_SSL=true` opts into TLS, migrations
  are registered, and `migrationsRun` is **always false** — running them is an explicit
  release step, never a boot side effect (two instances booting would race on DDL).
- ✅ CORS is an allowlist from `CORS_ORIGINS`, falling back to allow-all when unset so local
  work is unchanged. Swagger's server URL comes from `PUBLIC_API_URL`; `PORT` is honoured.
- ✅ The `https://app.crossfitbox.com` invite-link default is gone (`FRONTEND_URL` or
  localhost). It silently minted dead links, and the CrossFit trademark is a liability.
- ✅ Env contract documented in `backend/.env.example` and `frontend/.env.example`.
- ✅ App identity: `name` BoxOps, `slug`/`scheme` `boxops`, bundle id `dev.boxops.mobile`.
- ✅ `backend/Dockerfile` — multi-stage `node:24-alpine`, `dumb-init` as PID 1, non-root.
- ⚠️ **Correction (2026-08-21).** This entry used to claim "devDependencies retained so the
  migration CLI can run in the release step". That was never true: the runtime stage sets
  `NODE_ENV=production` **before** `npm ci`, so `ts-node`, `tsconfig-paths` and `typescript`
  are all absent from the image. The first real Fly deploy died in the release command on
  `Cannot find module 'tsconfig-paths/register'`. Fixed in `6cf046f` by running migrations
  off compiled output (`migration:run:prod` → `dist/data-source.js`) rather than by shipping
  a TypeScript toolchain to production. The image stays production-only, by design.

**Phase 2 — one verified baseline migration**
- ✅ The five never-executed migrations are deleted and replaced by
  `src/migrations/1787264211820-Baseline.ts` (17 tables, 16 FKs, full `down()`), generated
  from the entities against an empty database via the new `src/data-source.ts`.
- ✅ The e2e suite is now **migration-built**, not synchronize-built: `global-setup.ts` runs
  `migration:run` before truncating, and the truncate excludes TypeORM's `migrations`
  ledger. Proved twice from an empty database, 15/15 both times.
- ⚠️ **Correction to the spec's Problem §3.** The spec claims the one-active-plan partial
  unique index is not declared on `AthleteMembershipPlanEntity` and is therefore "absent
  everywhere". That is **false**: the decorator is there, the index generated with its
  `WHERE status = 'active'` clause intact, and index dumps of the migration-built database
  and the synchronize-built dev database are byte-identical. The invariant was already
  enforced; nothing had to be hand-carried. The spec's own text is left as the historical
  record of an approved design — the corrected rationale lives in `docs/DECISIONS.md`
  ("Schema Changes Travel With A Migration").

**Phase 3 — CI**
- ✅ `.github/workflows/ci.yml` — backend (types, lint, unit, schema drift against a
  Postgres service), frontend (types, tests), and a Dockerfile build with no registry push.
- ✅ `.github/workflows/e2e.yml` — the 15 Playwright journeys, hermetic, artifacts on failure.
- ✅ `npm run schema:check` builds a throwaway database from migrations alone and asserts the
  entities describe nothing more. Proved to fail on an injected column and pass after revert.
- ⚠️ **The CI Lint step is `continue-on-error: true` and is therefore not yet a gate.** Bare
  `eslint` reports 921 errors, 253 of them not auto-fixable (mostly
  `@typescript-eslint/no-unsafe-*` against untyped supertest and mock objects), so
  `npm run lint` has never exited 0 either. Clearing those 253 is its own piece of work;
  when it lands, drop the flag.

**Verified baselines after this work:** backend `tsc` clean, 520/520 unit, 239/239 jest e2e,
`schema:check` ✓; frontend `tsc` clean, 399/399 unit, 15/15 Playwright journeys. Image builds
and serves `/health` 200. The dev database was untouched throughout (338 users before and
after) and no scratch databases leaked.

**Phases 4–6 — UNDERWAY (2026-08-21).** Plan (11 tasks):
`docs/log/plans/2026-08-21-staging-phases-4-6.md`; SDD ledger at
`.superpowers/sdd/2026-08-21-staging-phases-4-6/progress.md`. Provisioning now exists: Neon
Postgres `eu-central-1` (database `boxops_staging`, **not** the spec's `crossfit_box_staging`) and
Fly.io in **`fra`, not the spec's `mad`** — Neon's region is fixed and Frankfurt-to-Frankfurt saves
~25-30ms per query. Both departures are argued in `docs/DECISIONS.md`.

**Staging lives at two origins:** the API on `https://api.boxops.dev` (Fly, DNS unproxied — a grey
cloud, because Fly terminates TLS itself) and the web app on `https://app.boxops.dev` (Cloudflare
Pages, proxied). `CORS_ORIGINS` is exactly `https://app.boxops.dev`, so the raw
`boxops-app.pages.dev` origin cannot log in — by design, not a fault.

- ✅ **Task 1 — the API is deployed and live.** `boxops-api-staging` in `fra`, image 67 MB,
  the Baseline migration ran as a release step, and `GET https://api.boxops.dev/health`
  returns `{"status":"ok","database":"up"}` — which also proves Neon connectivity under
  **verified** TLS. Scaled to **one** machine deliberately: Fly's HA default created two, and
  because `[env]` omits `DISABLE_SCHEDULERS` on purpose, two machines mean every `@Cron`
  (class lifecycle, membership renewal, reminders) fires twice. Task 9's `boxops-api-e2e` will
  need `fly deploy --ha=false` for the same reason.
- ✅ **Task 2 — verified TLS to Neon** (`7d215f7`), and **Task 3 — `api.boxops.dev`**
  (`2abaf96`): CNAME unproxied (grey cloud), Let's Encrypt certificate `Issued`, Swagger
  advertising `https://api.boxops.dev`.
- ✅ Tasks 5, 7, 10 (code) landed earlier (`370508f..4b95984`), CI green. **Task 7 has since been
  reviewed and approved** — rulings P1/P2/P3 all honoured, `E2E_ALLOWED_API_ORIGIN` deleted with no
  dead alias left behind.
- ✅ **Task 4 — Cloudflare Pages complete.** `app.boxops.dev` is attached and **proxied** (the
  opposite of the `api` record, deliberately — Pages is proxied by nature). All 41 assets
  return their own content type, zero `text/html` fallbacks; the login screen renders with its
  fonts; `OPTIONS /auth/login` from `https://app.boxops.dev` returns `204` with a matching
  `access-control-allow-origin`. Both halves of staging are live.
- ✅ **Task 6 — CI deploys staging on green** (`27cd9f1`). `deploy` runs only on a push to
  `dev` and `needs` **every** gate, the journeys included. Run 32487003683 was green end to
  end including the first real `deploy`; the `release_command` ran `migration:run:prod` on a
  runner, and CI's `export:web` produced a bundle byte-identical to the verified hand-deploy
  (`Uploaded 0 files (119 already uploaded)`) — the strongest evidence the
  relocate-vendor-assets fix is deterministic.
  **The `needs` gate is proven, not assumed:** run 32488229956 on a throwaway branch made
  `deploy` `if`-eligible with a deliberately failing backend spec — `backend` went red (exactly
  1 of 524 tests) and `deploy` was **skipped**. The branch was deleted, local and remote.
- ✅ **Task 8 — the journeys can run against a deployed environment** (`d6943e0`). Remote mode
  boots no `webServer` and migrates through Neon's DIRECT endpoint; four separate refusals each
  throw before a socket opens. 15/15 local journeys unregressed.
- ✅ **Post-deploy verification — `staging-smoke`.** One read-only, unauthenticated Playwright
  check against the deployed origin: the login screen renders, no asset is served as
  `text/html`, no `FontFace` is in `error`, and an in-page wrong-password login returns the
  API's 401 message rather than the unreachable-API message. Green against live
  `app.boxops.dev` in 1.7s, and proven non-vacuous against the CORS-refused `pages.dev` origin.
  Needs **no database** — that is the point.
  **Task 9 (the full remote-journey harness with a per-run Neon database and an ephemeral Fly
  app) is deferred, not rejected**, and its plan is intact. See DECISION_LOG "Post-Deploy
  Verification Is a Read-Only Smoke Test, Not the Full Journey Suite" for what the deferral
  costs and the two measured font-checking traps.
- ✅ **Blank staging page — FIXED and verified live.** `boxops-app.pages.dev` answered `200`
  and rendered nothing. Root cause: Pages skips any upload path containing a `node_modules`
  segment, and `expo export` put every package-owned asset there, so the `/* /index.html 200`
  rewrite answered each `.ttf` with HTML; `useFonts` then never resolved and the root layout
  returned `null` forever. Three changes: the Hanken Grotesk faces are vendored into
  `frontend/assets/fonts/`; `frontend/scripts/relocate-vendor-assets.mjs` (run via the new
  `npm run export:web`) relocates the assets we don't control (`@expo/vector-icons`,
  `@react-navigation/elements`); and first paint no longer waits forever on a failed font.
  Verified live — all 41 assets on the deployed origin return their own content type, no font
  in `error`, console clean, login screen renders. Checked by `content_type` per asset, never
  by status code: a `200` is what hid this for a whole session. See DECISION_LOG "No Exported
  Asset May Sit Under a `node_modules` Path".
- ✅ **The seed is manual by design, and that is a constraint rather than a convenience.**
  `scripts/staging-seed.sh` + `scripts/sql/staging-seed.sql` (`873eabd`) are additive, every insert
  `ON CONFLICT DO NOTHING` against ids derived from a constant demo-gym id, so a second run is a
  no-op — proved by running it twice against a throwaway `seed_check` database (users 8→8, gyms 1→1,
  classes 54→54). It refuses any database whose `current_database()` is not `boxops_staging` and it
  exits **before** any write. **No pipeline step may write application data**: deploys run
  migrations and nothing else, so no deploy can clobber a demo someone is mid-way through showing.
- **The job graph, as it actually is:** `backend` · `frontend` · `image` · `e2e` (the 15 journeys)
  → `deploy` (push to `dev` only, `needs` all four) → `staging-smoke` (`needs: [deploy]`). Six jobs.
  The `remote-e2e` job the plan describes does not exist — Task 9 is deferred, `staging-smoke` is
  what stands in its place, and Fly app `boxops-api-e2e` is provisioned but empty.
- ⚠️ **Still not a gate: the CI Lint step is `continue-on-error: true`** (921 bare-`eslint` errors,
  253 of them not auto-fixable). Carried forward from Phase 3 unchanged; deploying staging did not
  change it, and it should not be mistaken for one of the four gates `deploy` waits on.
- ✅ **Task 10 steps 5–6 — staging is seeded, and the seed survives a redeploy.** The seed run is
  [HUMAN] by necessity (it needs the Neon DIRECT url for `boxops_staging`, which exists nowhere on
  disk — Fly secrets are write-only), and the human ran it: users 0→8, every count identical to the
  `seed_check` proof (8/1/3/2/2/2/6/6/54). Demo accounts are `owner@`, `coach@` and
  `athlete1…6@demo.boxops.dev`, all `password123`; the gym is `BoxOps Demo Box`.
  **The survives-a-redeploy acceptance test passed, and by the real pipeline rather than a hand
  `fly deploy`** — which is the stronger proof, because the constraint is that no *pipeline* step
  writes application data. Run 32491963969 on `d013294` was green on all six jobs and landed after
  the seed; measured through the public API on both sides: classes 54→54, class types 3→3, members
  6→6, gym name intact, `/health` `{"status":"ok","database":"up"}`.
  **Verify staging data through the API, not `psql`** — no credential is needed to log in as the
  demo owner and count `/schedule`, `/configuration/class-types` and `/members`, and unlike row
  counts it proves the data is *reachable* end to end. Task 9 deferred as above.
- ✅ **All six human gates are cleared.** `gh secret list` shows all five secrets
  (`FLY_API_TOKEN`, `FLY_API_TOKEN_E2E`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`,
  `NEON_ADMIN_DATABASE_URL`); Fly app `boxops-api-e2e` exists and is `pending` with nothing
  deployed, reserved for Task 9 if it is ever taken up. Both Fly tokens are deploy-scoped to
  one app each and expire 2046 (Fly's 20-year default — flagged, not shortened). Nothing is
  blocked on account access.

- ✅ **The e2e ports are env-overridable (2026-08-21).** `E2E_API_PORT` / `E2E_WEB_PORT` in
  `frontend/e2e/env.ts` default to 3001/8082 and are read once at module load; the API URL, the
  web URL and the spawned backend's `PORT` all follow. A non-port value throws rather than
  falling back to the port the caller was escaping. **The database name is still a hard
  constant** — that is the guard, and it stays unoverridable. Forced by a `kafka-rest-proxy`
  container holding 8082, which made the journeys unrunnable with no safe workaround. Proven by
  a real 15/15 run on 3101/8182; documented in `docs/dev/LOCAL_DEV.md`.

- ✅ **Every destructive confirm on web is fixed (2026-08-21).** `react-native-web`'s `Alert`
  export is `class Alert { static alert() {} }` — an empty no-op, so every screen guarding a
  destructive action with `Alert.alert` did *nothing at all* on web: no dialog, no request, no
  console error. An owner could not delete a space, delete a class type, archive a plan, disable
  a coach or clear notifications, and every `Alert.alert('Error', …)` failure message was
  invisible. **21 call sites across 7 files** (`app/coaches.tsx`, `app/edit-class.tsx`,
  `app/notifications.tsx`, `app/gym-settings/{ClassTypesTab,SpacesTab,PlansTab,ProfileTab}.tsx`)
  now go through the already-existing cross-platform shim `utils/alert.ts`
  (`showConfirm` / `showAlert` / `showError`), which branches on `Platform.OS`.
  - `eslint.config.js` bans importing `Alert` from `react-native` (`no-restricted-imports`,
    `utils/alert.ts` exempt) so the mistake cannot come back.
  - New journey `e2e/journeys/17-destructive-confirms-reach-the-server.spec.ts` asserts the
    behaviour a person performs: a dialog is **raised**, **dismiss** leaves the database
    untouched, **accept** reaches it — read from Postgres via three new seed readers
    (`readSpaceDeletedAt`, `readClassTypeDeletedAt`, `readCoachStaffStatus`).
  - **Why nothing caught it:** journey 12 creates a space and a class type but never deletes,
    and the jest suites drive the confirm's `onPress` callback directly — the one part that was
    never broken. `jest.config.ts` is `testEnvironment: 'node'`, so `Platform.OS !== 'web'` and
    the shim takes the native branch; the jest suite structurally cannot catch this class of bug.
    A `Platform.OS='web'`-pinned suite is an open follow-up.

- ✅ **The athlete header no longer claims a gym called "My Gym" (2026-08-21, `d4b69cd`).**
  `DesktopTopNav` defaulted `gymName` to `'My Gym'` and only the Schedule screen passed a real
  one, so Profile / My Bookings / Training History / class-details / log-results all read
  **"My Gym"** while Schedule read the real name in the same session — and Schedule's own
  loading and error branches render the bar bare, so even it flickered. The name was never the
  screens' to supply: `GymMenu` already reads it from `useUserGyms()`. `DesktopTopNav` now takes
  **no name prop at all**, and the placeholder is gone — a generic stand-in does not degrade, it
  lies. Before either source answers the trigger is a bare chevron, still pressable and labelled
  `Gym menu` for assistive tech. `GymMenu` keeps its optional `gymName` for the mobile header,
  which passes the schedule response's authoritative name.
  - **Why nothing caught it:** the one assertion on the header pinned the placeholder itself
    (`getByText('My Gym')`) and ran mobile-only — jsdom is 750px, where `DesktopTopNav` never
    renders. Now pinned by a **desktop-register** test that the name comes from `/api/me/gyms`
    with no prop threaded in, plus one that no stand-in appears when the gym list is empty.

**Full baseline, all four suites measured 2026-08-21:** backend `tsc` clean, **523/523** unit
(51 suites), **239/239** jest e2e (15 suites); frontend `tsc` clean, **420/420** unit (37
suites), **16/16** Playwright journeys in 4.2 min. This supersedes the 520/399 figures recorded
against Phases 1–3 above.

- ✅ **Frontend lint is green for the first time (2026-08-21).** `npx eslint .` was at **11
  errors**; it is now **0 errors, 52 warnings**. Note that `npm run lint` (`expo lint`) has a
  narrower file scope and only ever showed 2 of them — measure with `npx eslint .`.
  - 2 × `react/no-unescaped-entities` (`app/(tabs)/profile.tsx`,
    `app/gym-settings/ClassTypesTab.tsx`) fixed by wrapping the copy as a JS string
    (`{"…you'd…"}`), **not** with `&apos;` — React Native does not decode HTML entities, so
    the entity fix would have shipped a literal `&apos;` to native.
  - 3 × `react-hooks/rules-of-hooks` were false positives (Playwright's fixture callback is
    named `use`; `test-utils/mock-navigation.ts` reads the jest mocks behind `useRouter`).
    The rule is now off for `e2e/**` and `test-utils/**` — neither contains React.
  - 6 × the new `Alert` ban firing on `__tests__/**`, which spy on native `Alert` *through*
    the shim. Those are exempt, with the reasoning recorded in the config.
  - **The 35 "auto-fixable" warnings are deliberately NOT fixed:** 28 are `import/first` in
    test suites whose imports intentionally follow their `jest.mock(...)` blocks, and hoisting
    them would break the mocks. `--fix` is not safe to run here.



✅ **Email service — shipped and verified live 2026-08-21.** `docs/log/epics/EMAIL_SERVICE_EPIC.md` is now a
record, not a brief. Invites for **both** roles are mailed through a `MailDriver` seam (Resend over
`fetch`, no new npm dependency) and both create responses carry `delivery: 'sent' | 'failed'`; a
failure keeps the invite and its token, and the owner is told to pass the link on. Resend is live on
staging from `mail.boxops.dev` (EU region) with DKIM, SPF, the bounce MX and `_dmarc` all verified by
`dig`, and **two real invites reached an external Gmail inbox**. `MAIL_DRIVER` still defaults to the
non-sending log driver, so local and test runs deliver nothing. The **forced-failure path is now
confirmed against real Resend too**: with an unverified `MAIL_FROM` deployed, a created invite came
back `delivery: 'failed'`, stayed `pending`, and its link still validated; the sender was restored
and the next invite reported `sent`. Two limits are accepted rather than open — the
`Authentication-Results` header was never read (alignment inferred from `dig`), and the live invites
went through the API rather than the deployed UI. Both are recorded in the epic's Evidence section.
Password reset is still unbuilt but no longer blocked: it has a mail seam to build on.

✅ **Password reset — shipped and verified 2026-08-22.** `docs/log/epics/PASSWORD_RESET_EPIC.md` is now a
record, not a brief (all 9 tasks ✅, with a Verification Record). Self-service forgot-password only:
three public endpoints exempt from the auth guard, a `password_reset_tokens` table storing
`sha256(token)` with a 1-hour single-use lifetime, a per-email throttle needing **no new dependency**,
a second mailer above the **unmodified** mail seam, and two screens (`/forgot-password`,
`/reset-password/[token]`) reached from a link on `/login`. Settled and not to be re-litigated:
`forgot-password` always returns an identical empty 200 (no enumeration oracle, and no `delivery`
field — an anonymous caller can do nothing with `failed`), a reset **does not revoke existing
sessions**, and a successful reset signs the user in. Both of those, plus hashed-vs-plaintext token
storage, are recorded in `docs/DECISIONS.md`.

Verified live signed-out at 1280×832 and 390×844 against the log driver: mail link → form → new
password → signed in, old password 401, replayed link refused. **One real bug was found by that
walk-through and fixed:** the 15-minute throttle never fired, because `createdAt` came from the
database clock (UTC) while the throttle window came from the app clock — broken on any non-UTC
deploy, latent because staging is UTC. The guard is the new `backend/test/password-reset.e2e-spec.ts`
(TZ pinned to `America/New_York`); reverting the fix fails it with a drift of exactly 14,400,023 ms.
`resetPassword`'s two writes now share one transaction, and `backend/.mail-preview/` is gitignored
since a rendered preview contains a working link. Suites at close: backend 60/582, backend e2e
16/246, frontend 40/445, `tsc` clean in both.

Excluded and still unbuilt: owner-triggered reset, global IP throttling (in-memory can't work across
staging's two Fly machines), expired-row cleanup. Change-password-while-signed-in was excluded here
and has since shipped (below). Set-password for invited users is **unreachable, not deferred**: an
invited user sets their password during acceptance, so no account can reach the app with a `null`
`passwordHash`.

✅ **Change password (signed in) — shipped and verified 2026-08-23.** `POST /api/auth/change-password`
behind `JwtAuthGuard` only, plus a collapsed SECURITY section on `/profile`. Deliberately small:
one `users.update`, an empty 200, **no** re-issued token, **no** session revocation, **no**
`passwordChangedAt` column and therefore no migration. Shape decisions, settled and not to be
re-litigated:

- Its own `PasswordChangeService`, **not** a method on `AuthService` — `AuthService` is injected
  across the app and would have gained a mailer dependency.
- A wrong current password is **400, not 401** — 401 is reserved for missing or invalid *auth*, and
  the session presenting the request is perfectly valid. Recorded in `docs/DECISIONS.md`.
- One `REJECTED_MESSAGE` covers missing user, `null` hash and wrong password, so nothing about the
  account leaks back.
- A **"your password was changed"** email is in scope, and carries **no link and no CTA** — a
  click-to-secure link in a security email is phishing-shaped. Mail failures are swallowed: the
  password is already changed.
- Frontend checks same-password, mismatch and empty client-side, so the server's 400 has exactly one
  meaning to report ("That current password is not right.").
- `bcrypt` use was pulled into `domain/auth/password-hashing.ts` and `auth.service.ts` /
  `password-reset.service.ts` now go through it.

A latent bug was found on the way and fixed: `utils/api-client.ts` called `response.json()`
unconditionally, which throws `SyntaxError` on an empty 200 body — invisible on forgot-password only
because its catch treats every outcome alike. Verified live at 1280×832 **and** 390×844 plus
Playwright journey 18 (`18-change-password-changes-the-login.spec.ts`): wrong current password →
inline error in `Status.danger` and still on `/profile`, real change → quiet meta confirmation (no
green — there is no success role), logout → old password rejected, new password lands, and exactly
one preview email per successful change. Suites at close: backend 591 unit + 10 change-password e2e,
frontend 457, `tsc` clean in both.

✅ **Owner schedule date range — shipped and verified 2026-08-24.** Trello Backlog card
"GET /api/gyms/:gymId/schedule takes no date range". `startDate`/`endDate` are **optional**
query params on the owner schedule read, so an absent range still returns the whole schedule
and nothing that already called the endpoint changed. Scope was deliberately bounded to the
owner path: the athlete and coach reads are untouched, and the per-class `countBookedBookings`
N+1 was left alone on purpose (its own Backlog card).

- The params live in a real DTO class (`api/gym-schedule/dto/get-gym-schedule-query.dto.ts`),
  never an inline `@Query()` type literal — an inline literal validates nothing, which is the
  same gap that let `status: "banana"` through on the coach PATCH.
- Each bound carries **both** `@Matches(/^\d{4}-\d{2}-\d{2}$/)` **and**
  `@IsDateString({ strict: true })`. The shape regex alone accepts `2099-99-99`, which reaches
  Postgres and turns a 400 into a 500 on the cast to `date`.
- Bounds stay **strings** all the way into the query (`Between` / `MoreThanOrEqual` /
  `LessThanOrEqual`, `{}` when unbounded so the old query is byte-identical). Routing a
  calendar day through `new Date()` lands on UTC midnight and shifts the window by a day.
- `startDate > endDate` is a 400 from the service, compared lexicographically — no parsing.
- Frontend: `schedule-dashboard.tsx` requests the visible week only and **refetches** when the
  week is paged (`weekStart` is now a `fetchClasses` dep); it used to pull the entire schedule
  once and page it purely in memory. The client-side week filter is kept on purpose.

Verified: 634 backend unit + 12 gym-schedule e2e, frontend 461, `tsc` clean in both; both
halves mutation-proved (neutering the range branch fails 1 repo spec + 2 e2e; dropping the
query string or the `weekStart` dep fails 4 and 5 frontend tests). Live-checked as owner at
1280×832 **and** 390×844: paging the week issues
`?startDate=…&endDate=…` per week and renders that week's classes.

✅ **Schedule booked-count N+1 — shipped 2026-08-24.** Trello Backlog card `yI2G7sOh`, the piece
deliberately left out of the date-range work above. Every list read (owner schedule, athlete
schedule, coach classes) mapped its rows through `countBookedBookings(cls.id)`, so a schedule of
N classes issued N+1 queries. It is now one grouped aggregate,
`BookingRepository.countBookedBookingsByClasses(classIds)`, joined onto the rows in memory.

- The aggregate is asked only for the ids **about to be rendered** — after the archived filter,
  and on the athlete path after plan-coverage filtering. Counting a class the athlete may not
  see would be wasted work today and a leak the day the count is used for anything else.
- A class with **no** booked bookings has no `GROUP BY` row, so it is absent from the map and
  callers default to `?? 0`. Without the default `bookedCount` is `undefined`, which serialises
  to a missing field and breaks the capacity display.
- pg returns `COUNT(*)` as a **string**; the repository coerces with `Number()`. Left alone it
  reaches the API as `"3"` and every capacity comparison in the app breaks.
- `status = 'booked'` must stay identical to the per-class count: waitlisted and cancelled rows
  live on the same class, so counting them overstates capacity.
- An empty id list short-circuits without querying — `IN ()` is a Postgres syntax error.
- `getClassDetail` keeps the per-class `countBookedBookings`: one class, already optimal.

Verified: 661 backend unit + 305 e2e green, `tsc` and eslint clean on the touched files. Both
e2e list reads now assert **distinct non-zero** counts from real booking rows (3 / 1 / 0 on the
owner window, 2 / 1 on the coach list, with the other coach's 3 bookings proving no bleed), so a
count landing on the wrong row cannot pass. Mutation-proved: dropping `?? 0` fails 3 service
tests, dropping `Number()` fails 3 repo tests + 1 e2e, dropping the status filter fails 1 repo
test + 3 e2e, counting before the filters fails 9 service tests.

✅ **Notifications Batch A — class-change events + reminder scheduler, shipped 2026-08-24.**
`docs/log/epics/NOTIFICATIONS_EPIC.md` had been marked COMPLETE since 2026-05-23, but three of its five
events had **no producer**: the listener had handled `class.cancelled` and `class.modified`
since May and nothing ever emitted them, because `EDIT_CLASS_EPIC.md` and
`CLASS_LIFECYCLE_EPIC.md` each deferred "notify booked athletes" to a later epic nobody opened.
Batch A closes the in-app feed. **Push is now explicitly out of MVP scope** — see the epic's
Delivery Status table.

- `delete-class.handler` emits `class.cancelled`, and only when the class has ≥1 booked
  athlete. The event's date is `toCalendarDay(cls.scheduledDate)`, never a `new Date()` round
  trip.
- `edit-class.handler` emits `class.modified` for **material** changes only — date, time,
  space, not coach or capacity, per the epic's event table. It snapshots `before` ahead of the
  patch, because the patch mutates `cls` in place, and renders e.g.
  `moved to 2026-06-08 at 18:30, location changed`.
- Reminder scheduler: added `deletedAt IS NULL`, joined the class type explicitly, widened the
  window to `[now, now + 30m]`, and de-duplicates through a new nullable
  `classes.reminderSentAt` (migration `1787911200000-ClassReminderSentAt`). `edit-class` resets
  it to `null` on a reschedule so the new start time earns its own reminder.
- **A TypeORM QueryBuilder does not apply eager relations.** `classType` is eager on
  `ClassEntity`, yet `createQueryBuilder(...).getMany()` left it undefined, so every reminder
  body read "Class in 30 minutes". The old spec hid this by injecting `classType` into its
  QueryBuilder mock; the new fake returns it only when `leftJoinAndSelect` was actually called.
- **`classes.deletedAt` is a plain `@Column`, not a `@DeleteDateColumn`**, so nothing filters
  soft-deleted rows anywhere. Every new query must add `deletedAt IS NULL` by hand. Do not
  "fix" the column — that would silently change every query in the repo.
- **Timezone fix found by the live walk.** The window bound `scheduledDate + scheduledTime::time`
  — a naive timestamp — against `now.toISOString()`, so the comparison ran against UTC and the
  whole window was displaced by the server's offset. Proven live at UTC+1: a class 25 minutes
  away got **no** reminder, while one 39 minutes in the **past** got one. Bounds now go through
  a new `toLocalTimestamp()` in `domain/shared/calendar-day.ts`, alongside the other two
  functions that exist to keep naive DB columns off the UTC clock. Pre-existing — the old
  one-minute window had the same bug — and it made "reminders work" untrue until fixed.
- ⚠️ **The repo now holds two readings of the same columns, deliberately left alone.**
  `class-lifecycle.scheduler.ts:buildScheduledStart` builds `new Date(\`${day}T${time}Z\`)`
  and documents "both values are stored in UTC in the database"; the reminder window now
  reads them as local wall clock. On a UTC server the two coincide, which is why nothing
  breaks in staging — they diverge only off-UTC, as the dev machine is. The real answer is a
  per-gym timezone on the gym entity, which is not in MVP scope. Filed, not fixed.
- **Known gap, not fixed:** the reminder check treats `notificationPreferences.class_reminders`
  as opt-in, so a user whose preferences JSON lacks the key gets nothing, even though the epic
  says all preferences default to `true`. Users seeded before the key existed are in that state.

Verified: 686 backend unit (66 suites) + 305 e2e green, `tsc --noEmit` clean,
`npm run schema:check` in sync. Mutation-proved: every new test watched RED first; swapping
`getHours()` for `getUTCHours()` in `toLocalTimestamp` fails 6 tests, and
`relocated = cls.spaceId !== before.spaceId` → `command.spaceId !== undefined` correctly fails
"should not emit when a material field is submitted unchanged". Live-walked against the running
API: an owner time edit and an owner delete each land the right notification in the athlete's
real feed, the reminder body names the class type, a second cron tick does **not** re-send, and
after the timezone fix the 25-minutes-out class that previously got nothing is reminded.

## Previous Phase (2026-08-03)

**Tiered Audit — Phase 3: bug triage & fixes** (Trello board "Crossfit Application")
Phase 1 (automated sweep) and Phase 2 (per-screen walkthrough vs `.pen` designs) surfaced
🐞 cards on the board. Phase 3 fixed the audited backend/frontend bugs, blocker first, one at
a time (execution agents implement; each fix verified before the next).

**Phase 2 per-screen walkthrough status:** ✅ COMPLETE — all three roles. Athlete role ✅ (22 🐞
cards). Gym-Owner role ✅ (25 🐞 cards — incl. Membership Plans feature entirely missing, and
/invites rendering the athlete nav shell). Coach role ✅ (13 🐞 cards — Class Details renders the
desktop-style card on mobile; undesigned "Loggable" toggle; Mark Attendance layout diverges from
design & defaults athletes to Absent; desktop sidebar & Schedule/Create/Manage frames exceed coach
MVP scope. Coach desktop has NO duplicate-header bug). Discovery/triage only; fixes are Phase 3.

- ✅ **🐞 Athlete HTTP 403 on log-results** (blocker) → **Verified**
  - Backend (`9df7d47`): new own-scoped `GET /api/gyms/:gymId/classes/:classId/results/me`
    (`@Role(['athlete','owner','coach'])`, returns only the caller's result). Roster
    `GET .../results` left coach/owner-only (no cross-athlete leak). `GET .../programming`
    relaxed to athletes with an active membership in the gym. gymId scoping preserved.
  - Frontend (`d352c28`): `log-results.tsx` now fetches `.../results/me` (single `{ result }`
    shape) instead of the roster endpoint; types regenerated from Swagger.
- ✅ **🐞 Login screen hard-crash** (blocker, regression) → **Verified** (`78a07e1`)
  - `NotificationBell` (mounted globally) called `useNotifications()` → `useApiClient()`, which
    throws with no token, crashing the whole tree on `/login`. Restored the `isAuthenticated`
    guard so the bell renders `null` when logged out. Exposed when the unfinished notifications
    work (which carried the guard) was stashed.
- ✅ **🐞 Malformed (non-UUID) path param → HTTP 500** (low) → **Verified** (`29a538e`)
  - Global `UuidParamPipe` (APP_PIPE) rejects malformed UUIDs (params ending in `Id`) with 400
    before the DB; skips invite `token`/`inviteToken`. Global `QueryFailedFilter` (APP_FILTER)
    maps Postgres `22P02` → 400 as a backstop. Well-formed-but-missing UUID still → 404.
- ✅ **🐞 Duplicate-header / slug family** → **Verified** (`8a7528c`)
- ✅ **🐞 Raw-ISO date/time rendering family** → **Verified** (`0f71eee`)
- ✅ **🐞 Coach shown as email instead of display name** → **Verified** (`6ebb0b9`)
  - `CoachListItemDto` omitted `name` though the service already loaded the user. Added `name`
    to DTO + service mapping; create/edit-class coach pickers and the Coaches list now show the
    name (email demoted to secondary); types regenerated from Swagger.
- ✅ **🐞 Tenant-mismatch status inconsistent** → **Verified & pushed** (`4a28c58`)
  - **Invariant clarification:** for gym-scoped routes, **401 = missing/invalid authentication
    only; 403 Forbidden = authenticated but wrong tenant or role.** `GymOwnershipGuard` now throws
    `ForbiddenException` (was 401) on JWT-gym vs route-gym mismatch — single enforcement point for
    7 controllers. Service/handler resource-gym checks already returned 403 (unchanged). ~22 stale
    e2e assertions (previously expecting 401/500) aligned to 403; all no-auth 401 assertions kept.
    (No isolation bug existed — real cross-tenant access was always blocked; only the status code
    disagreed.)
- ✅ **🐞 Hardcoded gym labels + pluralization family** → **Verified** (`afca90c`)
  - Athlete/owner Schedule showed a hardcoded "My Gym"; invite acceptance showed a hardcoded
    "CrossFit Box" subtext. Added `gymName` to `GetClassScheduleResponseDto` (populated from
    `GymService` in both athlete and owner schedule paths) and `gymLocation` to
    `ValidateInviteResponseDto` (from `gym.location`). Frontend `schedule.tsx` renders the real
    gym name across mobile/empty-state/desktop headers; invite screen renders the gym location
    (fallback "Welcome to our community!"). Coach Class Details now pluralizes "athlete(s) booked".
    Types regenerated from Swagger.
- 🔍 **🐞 Tier-2 mobile-reflow family** (5 cards) → **To Verify** (subagent-driven; each task
  reviewed spec+quality and live-checked at 390×844 vs its `.pen` frame; final whole-branch
  review clean; desktop re-verified unregressed at 1280px). Presentation-only mobile (≤768px)
  reflows; desktop layouts untouched. Plan: `docs/log/plans/2026-08-05-tier2-mobile-reflow.md`.
  - `6a70ce53` Gym Settings Spaces & Class Types tabs → card lists (frame `nU1Kb`) — `ae8d3ac`
  - `6a70cd64` Owner Schedule Dashboard → day-strip + vertical class cards (frame `XbXLT`) — `6c5587d`
  - `6a70d0f3` Coach Class Details → compact 2-col info grid (frame `gXPN7`) — `826bdbd`
  - `6a70d10c` Coach Mark Attendance → subheader + Select All + footer, dropped stat tiles (frame `PWqpG`) — `35de7b2`
  - `6a70cdba` Owner Class Management → 3-tab Info|Bookings|Results (frame `7iKEc`) — `ff3978a`
  - Stale card `6a70c8f2` (Athlete Schedule header) excluded — app already renders the designed single-tier header.
- 🔍 **🐞 Athlete data/section family** (8 cards) → **To Verify** — backend `301a065`, frontend `d7ff5bd`.
  Real data now renders where placeholders/labels-only stood before; two backend contract additions,
  types regenerated from Swagger. Added shared `frontend/utils/result-format.ts`.
  - `6a70c92f` Class Details programming → fetches `.../classes/{id}/programming`, renders WOD (empty-state fallback)
  - `6a70c933` Class Details Recent Results → fetches `.../results/me`, renders athlete's own result
  - `6a70c926` Class Details location meta row → `spaceName` MetaRow (desktop + mobile)
  - `6a70c8ed` Schedule card location row → conditional 📍 `spaceName`
  - `6a70c961` My Bookings location row + icon fix → split 📍 space / 👤 coach rows (Upcoming + Past)
  - `6a70cc1b` Training History result value → renders value + metric, "Not Logged" badge fallback
  - `6a70c9a5` Training History coach row → `TrainingHistoryItemDto.coachName` (attendance repo join) + 👤 row
  - `6a70caec` Invite Acceptance → `ValidateInviteResponseDto.inviterName`/`inviterRole`; renders "Invited by {name} ({role})"
- 🔍 **🐞 Owner/Class Management Results panel family** (3 cards) → **To Verify** — backend `e0d7aa4`, frontend `79c20fd`.
  Added `userName` to `ClassResultItemDto`, resolved via UserService in both the coach/owner class-results
  query and the athlete own-result query (fallback to userId); types regenerated from Swagger.
  - `6a70cdb7` Results row athlete UUID → renders `userName` with initials avatar
  - `6a70cd97` Result value raw ("300 seconds") → formatted via `result-format` util ("18:42 min", frame `9ZqYx`)
  - `6a70cd94` Header collision "AthleteMetric" → `gap: Spacing.sm` on shared tableHeader/tableRow
- 🔍 **🐞 Athlete/Schedule family** (3 cards) → **To Verify** — frontend `61c1d0b`.
  - `6a70c8e2` Leftover Expo-starter tabs → deleted `(tabs)/index` + `explore`, repointed `/(tabs)` redirect + modal link to `/(tabs)/schedule`
  - `6a70c8ea` Missing Week/Day toggle + filter chips → added Controls (segmented toggle + class-type chips, client-side filtering) on mobile + desktop. ⚠️ pixel-verify vs frame `wUe5e` pending (Pencil editor locked on gym-owner file)
  - `6a70c8f2` Two-tier header / hardcoded gym name → verify-only; app already renders single header + real `gymName`
- 🔍 **🐞 Owner/Invites + Nav-consistency family** (3 cards) → **To Verify** — frontend `d4af41c`.
  `OWNER_NAV_ITEMS` is now the single owner nav shell everywhere: Dashboard(off)/Schedule/Classes(off)/Members/Coaches/Plans(off)/Invites/Settings (Plans shown-but-disabled, feature deferred; label "Members" not "Athletes").
  - `6a70cf37` Invites used athlete tab-nav → moved `app/(tabs)/invites` → top-level `app/invites` route, removed from athlete Tabs layout, registered in root Stack, now hosts `OwnerSidebar` + mobile drawer
  - `6a70cf85` Divergent inline sidebars → schedule-dashboard/coaches/members drop their local `Sidebar`/`NAV_ITEMS` and render shared `OwnerSidebar`; dead per-screen sidebar styles removed
  - `6a70cf3c` Create-Invite modal no backdrop → overlay uses `absoluteFillObject` (flex:1 collapsed to 0-height in RN-Web Modal host); dimmed layer now fills viewport, card opaque above it
  - Note: `gym-settings` still uses its own `SettingsSidebar` (out of scope; unify later if desired)
- 🔍 **🐞 Owner/Schedule Dashboard mobile card** (`6a70cd59`) → **To Verify** — verify-only, no code change (HEAD `7e87d87`). `MobileClassCard` already matches design frame `XbXLT` (time / name / Coach / "{space} · {duration} min" row / top-right N/N capacity). Card's "corner badge" claim was inaccurate — `XbXLT` renders capacity as plain #6B7280 text, which the code already does. Row was added in the earlier Tier-2 mobile-reflow batch.
- 🔍 **🐞 Coach mobile/attendance family** (4 cards) → **To Verify** — frontend `bb7cef1`.
  - `6a70d0ee` My Classes mobile card merged space+capacity → split into two Ionicon rows
    (`location-outline` + space, `people-outline` + capacity), frame `hnkOL`; desktop table unchanged
  - `6a70d0f0` Mobile card CTA "View" → "View Details" (frame `hnkOL`); testID unchanged
  - `6a70d10f` Mark Attendance STATUS showed raw slug "published" → local `STATUS_LABEL` map renders
    title-cased label (desktop info card only; mobile has no status row)
  - `6a70d10d` Mark Attendance defaulted athletes to Absent → now defaults booked athletes to Present
    (frame `PWqpG`); screen loads no prior attendance so nothing saved is clobbered
- 🔺 **🐞 Coach/Class Details "Loggable" toggle** (`6a70d0fb`) → **stays in Issues Found** — triage: KEEP.
  Toggle is live backend-wired behavior (persisted on POST programming, gates athlete result logging), so
  removal would delete a working feature. Gap is in the design; recommend a ux-designer task to add the
  control to coach frames `gXPN7`/`hrUW2` rather than an app change. No code change.
- 🔍 **🐞 Owner/Coaches family** (2 cards) → **To Verify** — backend `ba8b948`, frontend `6282daf`.
  Backend added `classesAssigned: string[]` (distinct, sorted class-type names) to `CoachListItemDto`,
  computed gymId-scoped with no N+1; types regenerated from Swagger.
  - `6a70ce71` Missing "Classes Assigned" column → desktop table realigned to design frame `5gQj6`
    (Name · Email · Status · Classes Assigned · Actions; Role column dropped); mobile `CoachCard` gains a
    Classes Assigned line ("No classes assigned" when empty)
  - `6a70ce73` Missing Coach Details side panel → new 340px desktop panel (frame `JE7Pq`); Actions "View"
    button (+ clickable row) selects a coach; panel shows Name/Email/Classes Assigned + Disable/Enable wired
    to the existing status-change flow; derives the coach from live list state by userId so it stays in sync
- 🔍 **🐞 Owner/Create Class family** (2 cards) → **To Verify** — frontend `1e8057a`.
  New reusable `OwnerSidebar` component (`OWNER_NAV_ITEMS`) introduced here; will be rolled out to remaining owner screens by the Nav-consistency batch.
  - `6a70cdd5` Desktop missing sidebar nav → Create Class desktop hosts `OwnerSidebar` (activeItem="classes"); mobile stays form-only
  - `6a70cdd7` Date/Time plain text inputs → new `DateTimeField`: web renders native `<input type=date|time>`, native falls back to pressable box + inline entry; payload contract unchanged (no new dependency)
- 🔍 **🐞 Notifications family** (4 cards) → **To Verify** — frontend `93c9941`. The prior
  "held in `git stash` / 17 failing tests / deferred migration" narrative was **stale**: the
  notifications frontend was already committed on `dev` and working. Actual remaining issues were
  a small cluster, all fixed here:
  - `6a6cdffe` tsc fails → 3 real errors resolved. `usePushToken.ts` `.status` errors traced to an
    expo 54 / expo-notifications 56 version skew (imported `PermissionResponse` drops `.status`),
    fixed with a narrow cast; `notifications.tsx` SFSymbol typing fixed by moving off the unmapped
    `IconSymbol` names. (`profile.tsx` `notificationPreferences` error was already gone via regen.)
    Only remaining tsc error is `useClassTransition.test.ts` — a separate stale Class Lifecycle mock.
  - `6a6cdffb` "17 tests failing" → actually 4 `NotificationBell` tests missing `useAuth` in the
    harness; added a `useAuth` mock. `npx jest notifications` → 20/20 pass.
  - `6a70ca28` mobile profile notification rows → added subtitles + section description + dividers to
    match the desktop layout / design frame.
  - `6a70cae7` "screen hard-crashes (`notifications` undefined)" → **crash was real** (earlier
    "not reproducible" note corrected). Backend returns the list under `items` + `unreadCount`, but
    the hook read `response.notifications` → undefined → crash; the `type` enum was also mismatched
    (`booking_confirmation` vs backend `booking_confirmed`). Fixed in the UX batch below (`9b7e6bd`).
- 🔍 **🐞 Coach design-scope reconciliation** (3 cards) → **To Verify** — design `e76b950`
  (`ux-designer` on `designs/coach-screens.pen`; no app change). Coach design frames had drifted
  from `docs/product/PRODUCT.md` §5.3 (several copied from the gym-owner design). Reconciled the design set
  DOWN to what coaches actually get:
  - `6a70d167` Sidebar nav `eT7ZY` → rebuilt from the owner-copied 6-item nav down to the shipped
    coach nav (My Classes + Profile only).
  - `6a70d16b` Owner-scoped frames removed: `J5KcE` (Schedule Dashboard), `8J7nW` (Create/Edit Class),
    `KYfwz` (Class Management). Remaining coach frames are all coach-scoped.
  - `6a70d0fb` Loggable toggle → KEEP (§5.3 grants coaches "decide whether a class is loggable");
    the design was incomplete, so ADDED the toggle to mobile `gXPN7` (desktop `hrUW2` already had it).
  - Designer flagged two read-only-for-now items in the surviving coach Class Details frames to
    confirm are never wired editable: the lifecycle status badge and capacity/booked counts
    (coaches can't change lifecycle state or capacity per §5.3).
- 🔍 **Five athlete-app UX fixes** → **To Verify** — frontend `9b7e6bd` (live-verified in Chrome).
  Post-audit issues reported directly by the user while exercising the athlete app:
  - **No logout** → Log Out button added at the bottom of the Profile screen (desktop + mobile) and
    in the new gym menu; clears the session and routes to `/login`.
  - **Login redirect when already authenticated** → `login.tsx` mount guard: once AuthContext finishes
    loading, an authenticated user is routed to their role home (shared `routeForRole` helper).
  - **Week/Day schedule bug** → schedule no longer filters to a hardcoded `new Date()` "today"
    (which rendered empty). Week shows all plan-eligible classes grouped by date; Day focuses the
    next upcoming date; date separators use a UTC-safe `formatDateLabel`.
  - **Dead gym dropdown** → new `GymMenu` popover (gym name + Log Out) replaces the inert ▼ selector
    in the desktop top-nav and mobile schedule headers. Decision: menu, not a multi-gym switcher.
  - **Notification bell crash on click** → the `items`/`unreadCount` contract + enum fix
    (see `6a70cae7` above). 20/20 notification tests, 19/19 schedule tests pass.
  - Spun off a new Backlog card for a separate cold-load robustness issue: direct-URL `/notifications`
    load crashes because `useApiClient` throws before AuthContext restores the token.
- ✅ **🐞 Absence no longer promotes from the waitlist (2026-08-11)** — product decision by
  João: marking an athlete absent must not promote anyone. Attendance is only markable once
  the class is `in_progress`/`completed`, so the promotion added an athlete to a session
  already underway or over — unnotified (that path never emitted `waitlist.promoted`) and
  unable to log a result anyway (LogResult needs `present=true`). Removed from
  `mark-attendance.handler.ts` along with its now-dead Booking deps; `CancelBooking`
  (guarded on `published`) remains the only promotion path. New
  `mark-attendance.handler.spec.ts`, 6 tests — the handler had none. `docs/DECISIONS.md`
  → **Absence Does Not Promote**; `docs/product/DATA_MODEL.md` booking rules corrected (they said
  "cancels or is marked absent"). BE 274/274. Live-proved on the seeded waitlist class:
  present→absent left the waitlisted athlete waitlisted; fixture restored.
  - **Follow-up decision by João:** the waitlist is accepted as **inert from
    `booking_closed` onward**. Since cancellation is the only promotion path and it
    rejects any class past `published`, no seat can be freed once the booking window
    shuts — a waitlisted athlete not promoted by then simply does not get in. Pinned
    with 4 new cases in `cancel-booking.handler.spec.ts` (mutation-checked: relaxing
    the guard to allow `booking_closed` fails them). Explicitly **out of scope**:
    extending cancellation into `booking_closed` (needs a late-cancellation cutoff
    MVP has not defined) and expiring never-promoted `waitlisted` bookings (record
    hygiene, no user-visible effect). Not-telling a waitlisted athlete they didn't
    get in is **accepted** by João, not a gap to fix.
- ✅ **Booking close lead time 30 min → 5 min (2026-08-11)** — decision by João, taken
  once the inert-waitlist window above was quantified: the lead time *is* that window,
  so 30 minutes meant a booked athlete dropping out in the last half hour left their
  seat unusable. `BOOKING_CLOSE_MINUTES_BEFORE_START` in `class-lifecycle.scheduler.ts`
  is now 5. New `class-lifecycle.scheduler.spec.ts` (7 tests, fake timers) — the
  scheduler had **no spec at all**; RED verified at the 6-min boundary before the
  change. `docs/DECISIONS.md` → new **Booking Close Lead Time**;
  `docs/product/USER_JOURNEYS.md` freeze-time step corrected (it said "e.g. 30 minutes").
  ⚠️ The other 30 is **unrelated and deliberately untouched**:
  `REMINDER_MINUTES_BEFORE` in `notification-reminder.scheduler.ts` is the class-reminder
  lead time, so `profile.tsx`'s "30 minutes before your class starts" copy stays correct.
  Not gym-configurable in MVP. BE 281/281.
- ✅ **Issues Found is now empty of actionable 🐞 cards.** All Phase 3 audit bugs are fixed and sit
  in To Verify awaiting live verification. Membership Plans / Members cards are parked in Backlog
  (deferred post-go-live).
- 🔍 **Owner onboarding follow-up (2026-08-11)** — three items off the newly-wired
  `/gym-setup` route:
  - ✅ **One gym per owner** (`3f4146c`, docs `d5662ac`) — `POST /api/gyms` returns 409 when the
    caller already owns an active gym, checked before the save so no orphan gym is created;
    `resolveGymContext` findOnes ordered for a stable gym per login. See `docs/DECISIONS.md`.
  - ✅ **Wizard correctness** — steps 2/3 block Next on an empty list, the 409 surfaces as
    readable copy, and `GymContext` is now set on submit (without it the owner left setup with
    `currentGymId: null` and every gym-scoped owner screen silently no-oped). New
    `__tests__/gym-setup.test.tsx`, 16 tests.
  - 🔍 **Responsive `adapt` pass** — Impeccable Phase 4, BUILT, awaiting commit go-ahead. See
    `docs/log/epics/IMPECCABLE_RESTYLE_EPIC.md` → Phase 4.
  - ✅ **Owners are coaches (2026-08-11)** — closes the last dead end: a configured but
    coachless gym could not schedule anything, because `CreateClass` demanded an assigned
    coach and a new gym has none. An active `owner` gym_staff row now satisfies that
    precondition in `create-class`, `edit-class`, and `create-recurring-classes`. Still
    **one `gym_staff` row per user per gym** — no second row, no compound role — so the
    unfiltered `findOne({userId, gymId})` lookups and the single JWT `role` claim stay
    unambiguous. `GET /configuration/coaches` gained `?assignable=true`: the class coach
    picker passes it and gets the owner, the staff-management list does not (it can
    deactivate a row, and an owner must never deactivate their own ownership).
    `ChangeCoachStatus` still filters `role='coach'`. The wizard's closing screen now
    offers "Create Your First Class" again — it is submittable. See `docs/DECISIONS.md`
    → **Owners as Coaches**. BE 264/264, FE 299/299; live-verified against
    `owner.b2@test.local`'s coachless gym.
- ✅ **EPIC: Membership Plans (2026-08-12)** — closes the Phase 2 gym-owner audit
  finding **"Membership Plans feature entirely missing."** Owners can now list plans
  with subscriber counts, assign/change a member's plan, extend expiry, toggle
  per-member auto-renew, and suspend/resume a membership; an hourly scheduler rolls
  or expires plans; the athlete schedule and booking path enforce expiry, live-proved
  end to end. See `docs/log/epics/MEMBERSHIP_PLANS_EPIC.md` for the full task breakdown.
- ✅ **E2E journeys suite (2026-08-13)** — 15 Playwright journeys covering all three
  roles, each mutation-proved, ~3.3 min serially. The suite owns `crossfit_box_e2e` and
  never touches the dev database. `workers: 1` is settled and measured — see
  `docs/log/epics/E2E_JOURNEYS.md` and the reasoning in `playwright.config.ts`.
- ✅ **Coach lifecycle control reachable (2026-08-13)** — first of the three coach-side
  gaps the journeys recorded. A manual class transition now accepts the assigned coach
  **or** an active owner of the gym (`docs/DECISIONS.md` → **Owners May Transition Any
  Class**; the owner previously got a 403 from a control their own screen offered), and
  the coach's class screen finally renders the transition badge — until now no coach
  screen led to it at all. Journey 7 rewritten to drive the coach UI. BE 424/424,
  FE 358/358, 15/15 e2e; live-verified at 1280×832 and 390×844.
  The rest of that batch — the coach invite — is closed by the entry below.
- ✅ **Coach invites require acceptance (2026-08-13)** — closes the remaining two coach-side
  gaps the journeys recorded: there was no coach-role invite token in the schema, and an
  invited coach with no account could never log in (the handler minted a `pending` user
  with a random 32-byte password nobody held). `InviteCoachHandler` now creates a
  **pending coach-role invite** and no `gym_staff` row; acceptance writes the staff row and
  returns a re-signed token, so the new coach operates without re-logging in. `invites`
  rows carry a `role`; coach creation is owner-only while the generic invite route stays
  owner-or-coach and always creates an athlete. An invitee with no account registers
  through the link and is returned to it. Owners see, copy and revoke pending coach
  invites on `/coaches`. See `docs/DECISIONS.md` → **Coach Invites Require Acceptance**
  and the design at
  `docs/log/specs/2026-08-13-coach-invite-and-gym-context-design.md`.
  BE 437/437 unit + invite e2e specs rewritten, FE 368/368, `tsc` clean.
  Journey 11 rewritten to drive acceptance and then *save programming* — a coach-side read
  is not evidence about a token's claims on this codebase, only a write is.
  **Was open, now closed (2026-08-21):** at the time of this entry no email was ever sent and
  the owner copying the invite link was the whole delivery mechanism. Invites are now emailed
  through Resend inside `createInvite`, with the result reported as `delivery` on the response
  and the copy-link affordance kept as the failure fallback — see the 2026-08-21 email-service
  entry near the top of this file and `docs/log/epics/EMAIL_SERVICE_EPIC.md`.
- ✅ **Truth-in-UI: nothing claims a send that does not happen (2026-08-20)** — the system used
  to advertise delivery it never performed. Swagger's create-invite 201 said "email sent"; the
  invites empty state said athletes "will receive an email"; the primary action said **Send
  Invite** and the per-row action **Resend**, when there had never been a send to repeat.
  Now: Swagger names the epic and calls `inviteLink` the only delivery mechanism, the action is
  **Create Link**, the row action is **New link**, dates read *Created* not *Sent*, and both
  invite modals tell the owner they are the transport. The success box also dropped its green —
  DESIGN.md reserves Open Green for status-chip text on its wash and has no success role.
  `sendInviteEmail` → `announceInviteLink`, documented as a seam that must not start throwing:
  the invite row is already persisted, so raising would destroy a valid token over a delivery
  never attempted. BE `tsc` 0 + 508/508, FE `tsc` 0 + 397/397, journey 11 green.
- ✅ **Members has a route to adding someone (2026-08-20)** — navigation only, not a feature: an
  owner standing on Members had no control that led anywhere, even though `/invites` already
  did the whole job. Members now carries an **Invite member** control that pushes
  `/invites?new=1`, and Invites opens its create modal on mount when that flag is present.
  It says *Invite*, not *Add*, deliberately: `POST /members` needs an `athleteUserId`, and
  resolving one from a typed email would be a cross-tenant read of users outside the gym —
  forbidden by the isolation invariant. The invite flow is the tenant-safe path, so there is
  no one-click enrolment to offer and the label does not imply one. Two DESIGN.md
  consequences: the control is the screen's single accent (Members had none before, so the
  emphasis was free), and the empty state therefore gets **no** second button — it points at
  this one. At 390 the labelled button overflowed the header row past the right edge; it is
  icon-only there with the name kept in `accessibilityLabel`. Only a screenshot caught that,
  so it is pinned by a jest test on the responsive label plus a Playwright bounding-box
  assertion. FE `tsc` 0 + 399/399, 15/15 journeys green (2.2 min).
- ✅ **Gym context is switchable (2026-08-14)** — the second half of that same design, and the
  resolution of the multi-gym finding recorded under **Auth State** below. `gym_staff` has
  always allowed a coach at several gyms, but the JWT carries exactly one `gymId` and
  `GymOwnershipGuard` compares it to the route — so every gym but the oldest answered 403 in
  every session, forever, and the deterministic login ordering only made that failure
  *stable*. New `POST /api/auth/gym-context` re-signs the token for one named gym the caller
  is attached to (staff beats membership; refuses rather than falling back, so it cannot hand
  back another tenant's context) and `GET /api/me/gyms` lists what they may switch to.
  Frontend: `GymContext.switchGym` posts, adopts the re-signed token, then persists the local
  id; switching lives **inside `GymMenu`** — the control that already names the current gym —
  with the other gyms listed directly beneath it and Log Out below the hairline. Rows appear
  **only when there are two or more gyms**, so a single-gym user sees exactly the menu they saw
  before, which is every current user. That menu is on the athlete schedule header and, since
  2026-08-14, on the coach shell too: `CoachSidebar`'s top-left identity slot on desktop and the
  `coach-classes` header beside the hamburger on mobile. It is also the coach's **only** sign-out
  path now — the sidebar's own Log Out is gone. `/schedule-dashboard` has no switch, so an owner
  who also coaches elsewhere changes context from `/coach-classes`. The one-off inline
  `GymSwitcher` this shipped with is deleted; `hooks/useUserGyms` is the single implementation.
  This refines the 2026-08-05 note above ("Decision: menu, not a multi-gym switcher"): the menu
  stays, and the switch is *in* it. Journey 16 proves the switch end to end and is mutation-proved
  on the write, not the read. See `docs/DECISIONS.md` → **Gym Context Is Switchable** for the
  three documented deviations from `COMMAND_MODEL.md`'s `SelectActiveGym` — notably that
  neither endpoint checks `Gym status = active`, recorded as debt needing one pass over both
  endpoints *and* the guards. BE 447/447, FE 396/396, 16/16 e2e, `tsc` clean.

- ✅ **The backend e2e suite is green (2026-08-14)** — 237/237, from a standing 10 failures that
  had been carried as "pre-existing, unrelated" for weeks. They were three unrelated causes, and
  only one was a code defect:
  - **Seven had never passed at all.** They arrived red in `3be9240` (2026-05-07) and were never
    run against reality: three `PATCH` results tests used
    `/api/gyms/:gymId/results/:resultId`, omitting the `classes` segment the controller prefix
    contributes, so *no route existed* — which is why the `no auth token → 401` case returned
    404, the detail that identified this in one step. Three asserted a `classId` field
    `GetClassProgrammingResponseDto` has never had, and one a `gymId` on `ClassTypeItemDto` that
    has never existed. Verified against the DTOs and controller prefix **at that commit**, not
    just today's. The wrong URL came from `docs/log/epics/BACKEND_TESTS_EPIC.md`, now corrected, since a
    stale doc is what wrote the broken test.
  - **Two were correct and were overtaken by deliberate changes** nobody followed up on:
    `classesAssigned` joined `CoachListItemDto` in `ba8b948` and broke a closed-set shape
    assertion (working as designed), and *One Gym Per Owner* (`3f4146c`) turned a test that
    creates a second gym for one owner into a 409. That test now has its own owner — and since
    nothing actually asserted the 409, it now does, deliberately.
  - **One was a real contract defect, but not where the test pointed.** `PATCH /api/me` with `{}`
    returns 200 because `a31ff3a` made every field optional so preferences can be patched alone;
    the handler is safe (`if (name !== undefined)`), so 200 is right. The defect was the Swagger
    still advertising "name is required and must be non-empty" — corrected. The test now asserts
    the real contract: an empty body changes nothing, preferences included.
  - Also fixed a false green: `non-existent result → 404` passed only because *every* id 404'd
    on a route that did not exist.
  - **Known flake, pre-existing:** roughly one run in three, one arbitrary test fails with
    `socket hang up`. Reproduced at clean `HEAD` (1 of 3 runs), so it is not from this work, and
    it moves between suites. Not diagnosed.

- ✅ **Gym suspension enforced (2026-08-14)** — the pass that debt asked for, and the resolution
  of the `Gym status = active` question it left open. `docs/DECISIONS.md` → **Gym Suspension Is A
  Read-Only Freeze**: a non-`active` gym stays readable to everyone attached to it and mutable by
  nobody, the owner included. Before this, `gyms.status` was checked in three handlers out of
  roughly forty gym-scoped mutations — true where someone remembered it, false everywhere else.
  New `GymStatusGuard` keys on the `:gymId` route param, which turns out to describe the
  gym-scoped surface exactly: it is mounted on 10 controllers covering 32 mutations, and
  user-scoped writes (`PATCH /api/me`, notifications) are exempt for free without special-casing.
  Two routes it structurally cannot see are handled separately: invite acceptance names a token
  rather than a gym, so `InviteService` refuses it (403 `Gym is suspended`), and the auth
  endpoints deliberately stay open — login and `gym-context` must keep agreeing, and a token for
  a frozen gym now buys only that gym's reads. `gym-status.coverage.spec.ts` walks every route
  the app publishes and fails if a gym-scoped mutation is added without the guard, so the rule
  cannot quietly go partial again; both it and the e2e were proved to fail with a mount removed.
  **Suspension is still unreachable** — nothing transitions a gym out of `active` in MVP
  (*Gym Registration Approval*); the admin surface is Phase 2 and stayed out of scope here.
  BE 460/460 + 13 new e2e, `tsc` clean.

- ✅ **The backend e2e suite owns a database (2026-08-19)** — closes the `socket hang up` flake
  that "the backend e2e suite is green" above left carried as undiagnosed. It was **two**
  independent faults, and each masked the other's fix:
  - **No database of its own.** `backend/.env` sets no `DB_NAME`, so `database.config.ts` fell
    through to `crossfit_box_dev` — shared with any live dev backend, whose minute-cron sweep
    (`getClassesByStates`, filtered on state with **no `gymId`**) advanced past-dated fixtures out
    from under running assertions, while seven workers ran `synchronize` DDL on the same schema.
    `docs/log/epics/E2E_JOURNEYS.md` → *Harness constraints* already stated the rule — *"it must never be
    able to reach the dev database"* — but only the Playwright stack enforced it, which is why
    this looked already-fixed. The jest suite now owns `crossfit_box_api_e2e` behind
    `assertE2eDatabase`, builds its schema once in `globalSetup` (so workers' `synchronize` is a
    no-op rather than concurrent DDL), and truncates on start — leftovers had grown 144 → 293.
    A **separate** database from Playwright's on purpose: both truncate, so sharing one would let
    an overlapping run corrupt the other.
  - **Supertest rebound a port per request.** With `app.init()` alone, supertest binds and closes
    its own server per request — ~240 × 7 workers — and a port freed by one worker gets rebound
    while a socket still points at the old owner. `listenOnEphemeralPort` binds once per spec
    file. `socket hang up`, `Parse Error: Expected HTTP/` and a spurious `501` are that one fault
    read from whichever end saw the corrupted stream first.

  Measured, not argued: **20/20 clean** with both fixes; **15/20 with the listen fix removed**
  (one run cascading to 37 failures in 188s), against a 2/12 baseline. The listen fix had
  previously been judged "moved nothing outside noise" — it was real, and the shared-database
  contamination hid it. 237/237 in **7.5s**, down from 9.5–45s. Isolation proved by counting the
  dev database before and after: unchanged.

  **Proved under live contention (2026-08-20).** A dev backend was run against
  `crossfit_box_dev` with schedulers on, as the competitor the original flake needed, and it was
  confirmed to be genuinely sweeping rather than merely running — three minute-ticks, each logging
  `transitioned 1 class(es)`, which moved one stale zero-booking class `published → completed` in
  the dev database while the suite ran. **10/10 batches clean, 239/239 each.** The decisive number
  is the leftover count: `@test.local` users had grown 144 → 293 over ~55 runs on the shared
  database, ~2.7 per run, so ten runs owed ~27 — it moved by **zero**. Users, notifications,
  plans, gyms and the two-gym switching fixture are all byte-identical across the run; the single
  class transition is the competitor's own write, not the suite's.

- ✅ **The backend e2e suite is timezone-pinned (2026-08-20)** — it never was, so for its whole
  life every date assertion in it ran on the machine's zone. The unit run has been pinned since
  it was written (`test/jest-tz.setup.ts`); jest allows one `globalSetup` per config, so the e2e
  hook now calls that same function rather than restating it. `America/New_York` is chosen for the
  sign: west of UTC, a late-UTC instant falls on the previous local day, which is the only
  condition under which a value stored as an instant and read on a local calendar disagrees with
  itself — the `@Column('date')` bug this project already paid for. Nothing broke (239/239), so
  this exposed no live defect; it closes a hole rather than fixing a symptom. `timezone.e2e-spec.ts`
  asserts the offset, because an unpinned zone **fails open**: every date assertion keeps passing
  and says nothing. Mutation-proved — with the pin removed both assertions fail, the second
  reading the 20th where it should read the 19th.

## Previous Phase (2026-05-23)

**EPIC:** Notifications (Epic R) — ✅ COMPLETE (2026-05-23)  
**→ See `docs/log/epics/NOTIFICATIONS_EPIC.md` for full task breakdown**
- ✅ Backend: Notification entities, service, controller, Expo push service
- ✅ Backend: Event listener (booking.created, waitlist.promoted, class.modified, class.cancelled)
- ✅ Backend: Class reminder scheduler (cron, 30 min before)
- ✅ UX Design: 3 frames in `athlete-screens.pen` (Notifications List, Bell Badge, Preferences)
- ✅ Frontend: useNotifications + usePushToken hooks
- ✅ Frontend: Notifications screen + NotificationBell with badge
- ✅ Frontend: Notification preference toggles in profile
- ✅ Frontend aligned with designs (per-type icon colors, subtitles, dividers)
- Tests: 169 backend + 164 frontend = 333 total

## Previous Phase (2026-05-18)

**EPIC:** Responsive Design — Phase 1 (Epic Q) — ✅ COMPLETE (2026-05-19)  
**→ See `docs/log/epics/RESPONSIVE_DESIGN_EPIC.md` for full task breakdown**
- ✅ Task #1: UX Design — Coach mobile frames in `coach-screens.pen`
- ✅ Task #2: UX Design — Athlete desktop frames in `athlete-screens.pen`
- ✅ Task #3: Frontend — Coach screens responsive (mobile)
- ✅ Task #4: Frontend — Athlete screens responsive (desktop)

**EPIC:** Responsive Design — Phase 2 (Epic Q cont.) — ✅ COMPLETE (2026-05-19)  
- ✅ Task #5: UX Design — Owner mobile frames in `gym-owner-screens.pen`
- ✅ Task #6: Frontend — Owner screens responsive (mobile)

## Previous Phase (2026-05-07)

**EPIC:** Backend Test Coverage (Epic N) — ✅ COMPLETE (2026-05-07)  
**→ See `docs/log/epics/BACKEND_TESTS_EPIC.md` for full task breakdown**
- ✅ Task #1: Unit tests — booking & cancellation handlers (21 tests)
- ✅ Task #2: Unit tests — state machine & lifecycle handlers (46 tests)
- ✅ Task #3: Unit tests — guards (GymOwnership, Roles, JWT) (27 tests)
- ✅ Task #4: Unit tests — remaining priority handlers (24 tests)
- ✅ Task #5: Integration tests — results, attendance, programming
- ✅ Task #6: Integration tests — class lifecycle & gym configuration
- ✅ Task #7: Integration tests — invitations & profiles

**EPIC:** Frontend Unit Tests (Epic O) — ✅ COMPLETE (2026-05-11)  
**→ See `docs/log/epics/FRONTEND_TESTS_EPIC.md` for full task breakdown**
- ✅ Task #1: Jest + React Native Testing Library setup
- ✅ Task #2: Unit tests — auth & API hooks (28/30 pass; 2 expose missing behavior)
- ✅ Task #3: Unit tests — gym & class transition hooks (18 tests)
- ✅ Task #4: Unit tests — schedule & class details logic (35 tests)
- ✅ Task #5: Unit tests — form screens (create/edit class) (25 tests)
- ✅ Task #6: Unit tests — gym settings tabs (25 tests)

**EPIC:** Playwright E2E Suite (Epic P) — ✅ COMPLETE (2026-05-11)  
**→ See `docs/log/epics/PLAYWRIGHT_EPIC.md` for full task breakdown**
- ✅ Task #1: Playwright setup + auth helpers + DB reset + testIDs
- ✅ Task #2: Athlete flows (5 flows)
- ✅ Task #3: Gym owner flows (9 flows)
- ✅ Task #4: Coach flows (4 flows)
- ✅ Task #5: Cross-role regression flows (lifecycle + waitlist)

## Previous Phase (2026-05-07)

**EPIC:** Codebase Refactor (Epic M) — ✅ COMPLETE (2026-05-07)  
**→ See `docs/log/epics/REFACTOR_EPIC.md` for full task breakdown**
- ✅ Task #1: Frontend — Design tokens expansion (`theme.ts`)
- ✅ Task #2: Frontend — Styles extraction to `.styles.ts` files
- ✅ Task #3: Frontend — Component decomposition of `gym-settings` + `class-management`
- ✅ Task #4: Backend — GymId ownership guard extraction
- ✅ Task #5: Backend — DTO consolidation + exception factory
- ✅ Task #6: Backend — Class controller decomposition

## Previous Phase (2026-05-05)

**EPIC:** Gym Profile Editing (Epic L) — ✅ COMPLETE (2026-05-06)
**→ See `docs/log/epics/GYM_PROFILE_EPIC.md` for full task breakdown**
- ✅ Task #1: Backend — `GET` + `PATCH /api/gyms/:gymId/profile`
- ✅ Task #2: UX Design — Gym Profile tab frame in `gym-owner-screens.pen`
- ✅ Task #3: Frontend — Profile tab added to `gym-settings.tsx`

**EPIC:** Athlete Profile (Epic K) — ✅ COMPLETE (2026-05-06)
**→ See `docs/log/epics/ATHLETE_PROFILE_EPIC.md` for full task breakdown**
- ✅ Task #1: Backend — `GET /api/me` + `PATCH /api/me`
- ✅ Task #2: UX Design — Profile screen frame in `athlete-screens.pen`
- ✅ Task #3: Frontend — `profile.tsx` tab screen replacing `explore` tab

**EPIC:** Revoke Coach Access (Epic J) — ✅ COMPLETE (2026-05-06)
**→ See `docs/log/epics/REVOKE_COACH_EPIC.md` for full task breakdown**
- ✅ Task #1: UX Design — Coaches frame variant with Deactivate/Reactivate actions
- ✅ Task #2: Frontend — Deactivate/Reactivate buttons in `coaches.tsx`

**EPIC:** Edit & Delete Class (Epic I) — ✅ COMPLETE (2026-05-06)
**→ See `docs/log/epics/EDIT_CLASS_EPIC.md` for full task breakdown**
- ✅ Task #1: Backend — `PATCH` + `DELETE` `/api/gyms/:gymId/classes/:classId`
- ✅ Task #2: UX Design — Edit Class form frame in `gym-owner-screens.pen`
- ✅ Task #3: Frontend — `edit-class.tsx` + Edit/Delete wiring in Class Management
- ✅ Follow-up fix: coachUserId + spaceId added to ClassScheduleItemDto; Edit Class pickers now pre-fill correctly

**EPIC:** Members List (Epic H) — ✅ COMPLETE (2026-05-06)
**→ See `docs/log/epics/MEMBERS_EPIC.md` for full task breakdown**
- ✅ Task #1: Backend — `GET /api/gyms/:gymId/members` endpoint
- ✅ Task #2: UX Design — Members screen frame in `gym-owner-screens.pen`
- ✅ Task #3: Frontend — `members.tsx` screen + sidebar nav wiring

**Results panel in Class Management** — ✅ COMPLETE (2026-05-05)
- ✅ UX — `Class Management / Results` frame added to `gym-owner-screens.pen` (node `9ZqYx`)
- ✅ Frontend — Results panel added to `class-management.tsx`; fetches `GET /:classId/results` in parallel with bookings

**EPIC:** Class Lifecycle & Duration (Epic G) — ✅ COMPLETE (2026-05-05)
**→ See `docs/log/epics/CLASS_LIFECYCLE_EPIC.md` for full task breakdown**
- ✅ Task #1: Backend — Add `duration` field to ClassEntity + migration + all DTOs
- ✅ Task #2: Backend — Lifecycle scheduler (auto-transitions every minute)
- ✅ Task #3: Frontend — Duration field in Create Class + Class Management info card

**EPIC:** Gym Settings (Epic F) — ✅ COMPLETE (2026-05-05)
**→ See `docs/log/epics/GYM_SETTINGS_EPIC.md` for full task breakdown**
- ✅ Task #1: UX Design — Spaces + Class Types list/form states in `gym-owner-screens.pen`
- ✅ Task #2: Frontend — Gym Settings screen, Spaces tab (CRUD)
- ✅ Task #3: Frontend — Class Types tab (CRUD)
- ✅ Task #4: Frontend — Enable sidebar Settings nav item

**EPIC:** Gym Owner Class Management (Epic E) — ✅ COMPLETE (2026-05-05)
**→ See `docs/log/epics/CLASS_MANAGEMENT_EPIC.md` for full task breakdown**
- ✅ Task #1: Backend — `GET /api/gyms/:gymId/classes/:classId` + owners can mark attendance/structure
- ✅ Task #2: Frontend — Class Management screen (`app/class-management.tsx`)
- ✅ Task #3: Frontend — Schedule Dashboard class cards navigate to Class Management

**EPIC:** Log Results & Training History (Epic D) — ✅ COMPLETE (2026-05-04)  
**→ See `docs/log/epics/LOG_RESULTS_EPIC.md` for full task breakdown**  
- ✅ Task #1: Backend — `GET /api/gyms/:gymId/athletes/me/history` endpoint  
- ✅ Task #2: UX Design — Log Results + Training History frames in `athlete-screens.pen`  
- ✅ Task #3: Frontend — Log Results screen (`app/log-results.tsx`)  
- ✅ Task #4: Frontend — Training History tab (`app/(tabs)/training-history.tsx`)  
- ✅ Task #5: Frontend — My Bookings completed cards → Log Results CTA  

**Waitlist UI** — ✅ COMPLETE (2026-05-04)
- ✅ UX design: waitlist state variants added to `designs/athlete-screens.pen` (Class Details State A/B, Schedule full card, My Bookings waitlisted badge)
- ✅ Backend: `waitlistPosition` added to `UserBookingItemDto` (was missing from GET /api/me/bookings)
- ✅ Frontend: waitlist states implemented across Schedule, Class Details, and My Bookings
- ✅ Frontend types regenerated from Swagger

**EPIC:** Invite & Onboarding (Epic C.2) — ✅ COMPLETE (2026-05-03)
- ✅ Task #1: Backend invite endpoints (create, validate, accept, list, revoke)
- ✅ Task #2: UX design — invite acceptance + invite manager screens
- ✅ Task #3: Frontend invite link handler (`/invite/[inviteToken]`)
- ✅ Task #4: Frontend invite manager (owner/coach tab)
- ✅ Task #5: Registration flow pre-fill from invite link

**Previous:** Athlete Screens Redesign (Epic C.1) — ✅ COMPLETE (2026-05-03)

**Previous:** Auth Flows (Epic B) — ✅ COMPLETE (2026-05-03)  
**Previous:** JWT Auth Infrastructure (Epic A) — ✅ COMPLETE (2026-05-03)  
**Previous:** Coach MVP — ✅ COMPLETE (2026-05-03)

## Auth State (Epic B Complete)

### Backend
- `JwtAuthGuard` validates real Bearer tokens (JWT_SECRET from `backend/.env`)
- No dev bypass. A missing `Authorization` header is a 401 in every environment,
  `development` included (removed 2026-08-14 — the old bypass built `req.user` from
  `x-user-id`/`x-gym-id`, letting the caller pick their identity and gym). For manual
  API testing, mint a real token with `scripts/dev-token.sh <email>`.
- All endpoints protected with JwtAuthGuard + role-based RolesGuard
- `GymStatusGuard` (2026-08-14) freezes a non-`active` gym read-only: every mutation on a
  `:gymId` route is 403, reads are untouched, for every role including the owner. See
  `docs/DECISIONS.md` → **Gym Suspension Is A Read-Only Freeze**
- `POST /api/auth/login` — public, issues 7-day JWT for valid credentials
- `POST /api/auth/register` — public, creates athlete account and issues JWT (gymId: null, role: null)
- `POST /api/gyms` — 409 if the caller already owns an active gym (one gym per
  owner, see `docs/DECISIONS.md`); gym context resolution is explicitly ordered so
  a multi-gym coach gets the same gym on every login (2026-08-10) — that ordering made the
  *default* stable, and `POST /api/auth/gym-context` (2026-08-14) is what makes the other
  gyms reachable at all
- `POST /api/auth/gym-context` — re-signs the caller's token for one gym they are attached to
  (staff beats membership; 403 otherwise, never a silent fallback to another gym)
- `GET /api/me/gyms` — the gyms this user may act in, staff and membership both
- `CurrentUser` and `CurrentGym` decorators read from JWT claims

### Frontend
- `AuthContext` — manages token, user state, session restore on app start
- `apiClient` — attaches Bearer token to all requests, handles 401 redirects
- Navigation guard — unauthenticated users redirected to `/login`
- Login screen — logs in any role, routes by role (owner/athlete → `/(tabs)/schedule`, coach → `/coach-classes`)
- Register screen — creates new athlete account, routes to `/no-gym`
- No-gym screen — the landing place for any user with no gym: holds athletes until
  invited, and offers "Set Up My Gym" → `/gym-setup` for a new owner
- Gym setup wizard (`/gym-setup`) — 4 steps (basics → spaces → class types →
  review); creates the gym, adopts the re-signed token it returns, sets
  GymContext, then configures spaces and class types. Wired up 2026-08-10
  (previously an orphan route). Steps 2 and 3 require at least one entry each
  (see `docs/DECISIONS.md` → Minimum Gym Configuration); covered by
  `__tests__/gym-setup.test.tsx` (2026-08-11). Responsive `adapt` pass 2026-08-11
  (Impeccable Phase 4): the wizard now draws its own header — the navigator's had
  no back target and sent a deep-linked owner to the athlete surface. The closing
  screen offers "Create Your First Class" (primary) and "Go to My Gym" (quiet):
  owners may coach their own classes, so a coachless new gym can schedule
  immediately (see `docs/DECISIONS.md` → Owners as Coaches)
- Dev bootstrap — three tappable user cards (Owner, Coach, Athlete) with instant login

## Local Environment

- Backend: NestJS on port 3000 (requires `JWT_SECRET` in `backend/.env`)
- Frontend: Expo web on port 8081
- Database: PostgreSQL (seeded with test users: owner@, coach@, athlete@example.com / password123)
  - Dev keeps `synchronize: true` (`NODE_ENV !== 'production'`); a schema change still needs a
    migration or `npm run schema:check` fails. `crossfit_box_e2e` is built from migrations.
- Env: copy `backend/.env.example` → `backend/.env` and `frontend/.env.example` → `frontend/.env`
- Designs: `/designs/auth-screens.pen`, `/designs/athlete-screens.pen`, `/designs/gym-owner-screens.pen`, `/designs/coach-screens.pen`

## Verified Working Flows (Athlete MVP)

✅ View class schedule (redesigned with Pencil specs: header, date separators, class cards, status badges)  
✅ View class details (redesigned: back nav, meta info with icons, capacity progress bar, programming section)  
✅ Book a class  
✅ View My Bookings (redesigned: toggle filters, booking cards, empty state with Browse Schedule button)  
✅ Cancel booking  
✅ State persists across reload (dev)  
✅ GymContext persists gym ID after login (fixed: athletes now see their gym's classes)

## Verified Working Flows (Gym Owner MVP)

✅ Schedule Dashboard loads with week view  
✅ Week navigation shows classes with correct times  
✅ Coaches screen loads coaches from API  
✅ Invite Coach modal submits and refreshes list  
✅ Sidebar navigation: Schedule ↔ Coaches  
✅ Disabled nav items are muted and non-interactive  

## Verified Working Flows (Coach MVP)

✅ My Assigned Classes screen loads with real coach-scoped data  
✅ Class Details & Programming screen renders class info and fetches existing WOD  
✅ WOD programming can be added and edited via POST  
✅ Mark Attendance screen loads real booked athletes from API  
✅ Navigation: My Classes → Class Details → Mark Attendance  
✅ All 3 CRITICAL cross-tenant class access bugs fixed (gymId scoping on programming, attendance, transition handlers)

## All Active Endpoints

✅ POST /api/auth/login (public — issues JWT)  
✅ POST /api/gyms (any authenticated user)  
✅ POST /gym-configuration/spaces (owner)  
✅ POST /gym-configuration/class-types (owner)  
✅ POST /api/gyms/:gymId/classes (owner)  
✅ POST /api/gyms/:gymId/classes/recurring (owner — generate a recurring class series)  
✅ POST /api/gyms/:gymId/configuration/coaches (owner)  
✅ GET /api/gyms/:gymId/configuration/coaches (owner)  
✅ GET /api/gyms/:gymId/schedule (owner)  
✅ GET /api/gyms/:gymId/coach/classes (coach)  
✅ GET /api/gyms/:gymId/classes/:classId/programming (athlete w/ active membership, coach, or owner)  
✅ POST /api/gyms/:gymId/classes/:classId/programming (coach)  
✅ GET /api/gyms/:gymId/classes/:classId/bookings (coach or owner)  
✅ POST /api/gyms/:gymId/classes/:classId/attendance (coach)  
✅ GET /api/gyms/:gymId/classes/:classId/results (coach or owner — full roster)  
✅ GET /api/gyms/:gymId/classes/:classId/results/me (athlete/coach/owner — caller's own result only)  
✅ POST /api/gyms/:gymId/classes/:classId/transition (coach or owner)  

## Invite Endpoints (Task #1 Complete)

✅ POST /api/gyms/:gymId/invites (owner/coach — creates invite, returns token + link; **emails the
   invite inline** and reports `delivery: 'sent' | 'failed'`, with the link as the fallback when a
   send fails — `docs/log/epics/EMAIL_SERVICE_EPIC.md`)
✅ GET /api/invites/:inviteToken (public — validates invite, returns gym name + status)
✅ POST /api/invites/:inviteToken/accept (public — creates membership, returns gym + athlete)

## Known Non-Goals (for now)

- No payments/billing
- No analytics dashboard
- No admin panel

## Deferred Follow-Ups (planned, not yet scheduled)

- **Recurring Class Series — B2 (Series Management):** edit/cancel a series,
  "this & following" cascade, and the UI for it. B1 (create-only) ships the
  `ClassSeries` breadcrumb so B2 needs no migration. See
  `docs/log/epics/RECURRING_CLASSES_EPIC.md` (Excluded section) — deferred until an owner
  asks for it.

## Verified Working Flows (Waitlist)

✅ Schedule — full class cards show "Full · Waitlist Open" in orange  
✅ Class Details — "JOIN WAITLIST" button at capacity (State A)  
✅ Class Details — "WAITLIST #N – You are #N in line" + "LEAVE WAITLIST" when on waitlist (State B)  
✅ My Bookings — waitlisted cards show "WAITLISTED #N" badge, cancel label shows "Leave Waitlist"  
✅ `waitlistPosition` returned by GET /api/me/bookings and wired into all UI states  

## Verification Complete (2026-05-03)

✅ All endpoints tested and working  
✅ Frontend auth flow works end-to-end  
✅ Dev bootstrap ready for quick testing  
✅ Session persistence working  

Test credentials:
- athlete@example.com / password123
- coach@example.com / password123
- owner@example.com / password123

Resume token: c157441a-ad5b-46b0-b7eb-a0df12c3d445
