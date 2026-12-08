# Pre-Production Checklist

Items that must be resolved before production deployment.
This is a living document — add items as they surface during MVP development.

---

## Authentication & Authorization

- [x] Replace `JwtAuthGuard` stub with real JWT validation ✅ Epic A (2026-05-03)
- [x] Add role guard to `POST /api/gyms` ✅ Epic A (2026-05-03)
- [x] Enforce `gyms.status` on gym-scoped mutations ✅ 2026-08-14 — `GymStatusGuard` on every
      `:gymId` route + a check in `InviteService` for invite acceptance. Suspension is a
      read-only freeze (`docs/DECISIONS.md`). Before this, three handlers out of ~40 mutations
      checked status, so the rule held only where someone had remembered it.
- [x] Make suspension **reachable** ✅ 2026-12-01 — `scripts/gym-status.sh`, run by the
      operator; no in-app admin actor (`docs/DECISIONS.md`).

## Data Safety

- [x] Auto-created users via coach invite should be set to `pending`, not `active` ✅ Epic A (2026-05-03)
- [x] User name must not default to email address — placeholder 'Coach' used until profile setup ✅ Epic A (2026-05-03)
- [x] Wrap user + staff creation in a single database transaction ✅ Epic A (2026-05-03)

## Staging Is Not Production (2026-08-21)

Staging is deployed and live — `https://api.boxops.dev` (Fly, `fra`) and
`https://app.boxops.dev` (Cloudflare Pages) against Neon `boxops_staging`. Everything below
deliberately does **not** exist yet. It is listed here so nobody mistakes a working staging
environment for a production-ready one.

- [ ] **Backups.** Neon's free tier retains a point-in-time window; nothing has been configured,
      and no retention period has been chosen against a stated recovery objective.
- [ ] **A *tested* restore.** Untested backups are not backups. Nobody has restored
      `boxops_staging` to a new branch and pointed an app at it.
- [ ] **Monitoring.** 🟡 Partly addressed 2026-11-28: `staging-smoke-scheduled.yml` re-runs the
      read-only smoke check, scheduled every 30 minutes but run by GitHub only about every 10 hours
      (21 runs in 9 days, 2026-12-08). Still no dashboard and no log retention beyond what
      Fly and Cloudflare keep by default, and the smoke test proves the app loads and the API
      answers, not that bookings work.
- [ ] **Alerting.** 🟡 Partly addressed 2026-11-28: a failed scheduled run emails the GitHub
      account that last edited the schedule. That is an email, not a page, and GitHub's cron can
      drift by several minutes and pauses after 60 days without repo activity.
- [x] **Decide whether production exposes `/api-docs`.** ✅ 2026-11-28 — decided: private. Swagger
      advertised every route and DTO on the public `api.boxops.dev`. `apiDocsEnabled()`
      (`backend/src/config/api-docs.config.ts`) now serves it only when `NODE_ENV` isn't
      `production`, or when `API_DOCS_ENABLED=true` is set. The deployed image sets
      `NODE_ENV=production`, so staging and production are both private. Type generation is
      unaffected: `npm run generate:api-types` reads the LOCAL backend. To inspect a deployed
      build, set the `API_DOCS_ENABLED=true` Fly secret temporarily.
- [ ] **Google sign-in on production.** The OAuth client needs the production web origin under
      "Authorised JavaScript origins", and the consent screen must be published ("In production"; it
      is in "Testing", which allows listed test users only). Set `GOOGLE_CLIENT_ID` on the production
      API and `EXPO_PUBLIC_GOOGLE_CLIENT_ID` in the production web build. Staging needs the same two:
      `fly secrets set GOOGLE_CLIENT_ID=<id> -a boxops-api-staging` and a GitHub Actions repository
      variable `GOOGLE_CLIENT_ID`.
- [x] **Find a box map on staging.** ✅ 2026-12-07 — Mapbox card on file; `GEOCODER_DRIVER=mapbox`
      and `MAPBOX_ACCESS_TOKEN` set as API secrets (`fly secrets set ... -a boxops-api-staging`);
      GitHub Actions variable `MAPBOX_PUBLIC_TOKEN` feeds the web build. The public token is
      URL-restricted to `https://app.boxops.dev` and `http://localhost:8081`. Check it with a tile
      request (`/v4/mapbox.mapbox-streets-v8/1/0/0.vector.pbf`) and a foreign `Referer`: it returns 403.
      The styles endpoint answers 200 for any origin, so it proves nothing.
- [ ] **Find a box map on production.** Same setup with its own tokens: `GEOCODER_DRIVER=mapbox` and
      `MAPBOX_ACCESS_TOKEN` as API secrets, `MAPBOX_PUBLIC_TOKEN` for the production web build, and
      the public token URL-restricted to the production web origin only (an open token lets anyone
      who reads the bundle spend its map loads: 50,000 free a month, then $5 per 1,000). Geocoding
      is $5 per 1,000 requests with no free allowance, only on an owner's save. Re-read Mapbox's
      terms before production: geocoding results may only be shown on a Mapbox map and the permanent
      tier is for our own use, not redistribution. Boxes listed before the pin existed get a pin the
      next time their owner saves the profile.
- [ ] **Turn the Cloudflare proxy on for `api.boxops.dev`, with SSL mode Full (strict).**
      Deferred from Task 3: the record is a grey cloud today because Fly terminates TLS itself
      and proxying it without Full (strict) would have downgraded the hop. Doing it properly
      buys DDoS absorption and hides the origin address.
- [x] **R2 bucket for profile photos, dev and staging.** ✅ 2026-12-02 — profile photos
      (`docs/DECISIONS.md`, "A Profile Photo Belongs To The User And Lives In Public R2") need
      `STORAGE_DRIVER=r2` and: a bucket with a public URL, an API token scoped to that bucket, and a
      CORS rule allowing `PUT` from the web origin. The five `R2_*` values are Fly secrets on staging
      and `backend/.env` locally. If the bucket was created with the EU jurisdiction (not just the
      location hint), also set `R2_JURISDICTION=eu`: without it every upload is a 403 that looks like
      a bad token. Both environments were verified by a real upload, replace and remove.
- [ ] **R2 bucket for profile photos and box avatars, production.** Production has no name, domain or
      Fly app yet, so its bucket, public domain (a custom domain, not the rate-limited `r2.dev` URL),
      token, CORS rule and secrets are created when it does, with its own token (never the staging
      one). Box avatars (`gym-logos/` keys, added 2026-12-08) share this bucket, so the CORS rule and
      the public domain must cover them too, and a box avatar is public the way a profile photo is.
- [x] **The class lifecycle state machine was enforced by the application alone.** ✅ 2026-11-28 —
      `classes.state` is a plain `varchar` (TypeORM's `enum:` is metadata only), so any direct SQL
      write could put a class into a state the state machine forbids. `CK_classes_state` now makes
      Postgres refuse anything outside `CLASS_STATES`: declared with `@Check` on `ClassEntity` (dev
      and e2e sync from entities) and added by migration `ClassStateCheck1788084000000`
      (staging/production). The migration validates existing rows, so a stray value fails the Fly
      release instead of being grandfathered. Covered by `test/class-state-constraint.e2e-spec.ts`.

---

## Notes

- Header-based auth (`x-user-id`, `x-gym-id`) is **gone** as of 2026-08-14. It was
  intentional for early MVP/dev, then survived as a `NODE_ENV=development` bypass in
  `JwtAuthGuard` after JWT landed. Removed: it let the caller choose their own identity
  and gym, so every downstream identity and tenant check ran on caller-supplied values.
- JWT and role guards are now the only mechanism, dev included. Mint a dev token with
  `scripts/dev-token.sh <email>`.
- Security audit conducted 2026-04-21 — full findings in `docs/DECISIONS.md`
