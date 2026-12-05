> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Email verification (design)

Status: **approved by the owner 2026-12-05.** Part 1 of 2; part 2 is social login (Google), designed afterwards on top of this.

## Why

Registration takes an email address but never checks it belongs to the registrant. Anyone can register
`joao@gmail.com` with their own password. That is a spam and impersonation hole on its own, and it blocks
safe social login: merging a Google sign-in into an existing password account by email would otherwise
hand the account to whoever squatted the address first. The owner decided to fix this at the source
rather than defer it.

## Goals

- A new account cannot be used until its email address is proven by clicking a link sent to it.
- Existing users are not disturbed.
- Part 2 can treat "verified email" as a fact it can rely on.

## Non-goals

- Changing email address (no such feature exists).
- Limited access for unverified users (rejected: "blocked until verified", owner's call).
- Verification codes typed by hand, or a verification reminder schedule.
- Social login itself (part 2).

## Decided (by the owner)

- **Unverified = blocked.** Register creates the account and sends the email; it does not log the person
  in. Login with a correct password on an unverified account is refused with a clear, machine-readable
  "email not verified" response and the screen offers a resend.
- **Do it before social login**, not after.

## Approach

Mirror the password-reset feature, which already solved single-use hashed tokens, throttling, no
enumeration, translated mail and the log-driver dev recipe. Alternatives not taken: reusing the reset
table with a `purpose` column (couples two security flows; one bug touches both), and a signed stateless
token (cannot be single-use or revoked).

### Backend

- **Column** `users.emailVerifiedAt timestamp null`. Migration backfills every existing row to `now()`
  (grandfathered). Seed scripts and fixtures that create users set it (`scripts/sql/staging-seed.sql`,
  `scripts/dev-db-reset.sh`, `scripts/sql/populate-members.sql`, e2e helpers).
- **Table** `email_verification_tokens` (userId, tokenHash sha256, expiresAt, usedAt, createdAt set from
  the app clock, as the reset table does). Token: 32 random bytes, base64url, hashed at rest, 24 h TTL.
- **`EmailVerificationService`** (own file beside `password-reset.service.ts`): `sendFor(user)`,
  `resend(email)`, `verify(token)`.
- **`POST /api/auth/register`**: creates the user unverified, sends the email, returns **no token**
  (response body changes from `{accessToken}` to empty 200; Swagger and generated types follow). Existing
  duplicate-email behaviour (409 `Registration failed.`) is unchanged.
- **`POST /api/auth/login`**: password check first, then, if `emailVerifiedAt` is null, 403 with a code
  (`EMAIL_NOT_VERIFIED`). Checked after the password so the 403 never reveals that an address exists.
- **`POST /api/auth/verify-email {token}`**: marks the user verified and the token used in one
  transaction, returns a JWT through `AuthService.issueTokenForUser` (so the click also signs them in,
  as reset does). One indistinguishable error for unknown, expired and used tokens. It is a POST from
  the frontend page, not a GET from the email link, so mail scanners that prefetch links cannot consume
  the token.
- **`POST /api/auth/resend-verification {email}`**: returns void on every path (unknown address, already
  verified, throttled, sent). Throttle 2 minutes per user, counted from existing token rows (works across
  both Fly machines, no shared store).
- **Mail**: `EmailVerificationMailer` and a template in all 8 locales, rendered in `user.locale`.
- Other places that mint a JWT for a user keep working: `issueTokenForUser` is only called for users who
  are already past login or verify, so no extra guard is needed there. The builder confirms this by grep.

### Frontend

- `register.tsx`: on success, no auto-login; the form is replaced by a confirmation message ("We sent a
  verification link to <email>. Check your inbox.") with a resend action and a link back to login.
- **Native apps:** the verify screen is an Expo Router route, so it exists in native builds, but the email
  link is an `https` web URL (`FRONTEND_URL/verify-email/<token>`), like reset and invite links. With no
  universal links or Android intent filters configured (only the `boxops://` scheme), tapping it on a
  phone opens the browser, which verifies and signs in there. The user then logs in in the app with their
  password. Works, but does not hand off to the app; universal links are out of scope here.
- `login.tsx`: on 403 `EMAIL_NOT_VERIFIED`, show a notice and a resend action (quiet meta text for
  "sent", no green banner, per DESIGN.md).
- New route `verify-email/[token]` mirroring `reset-password/[token]`: POSTs the token, then logs in.
- The invite link still works unchanged: invites require an authenticated account whose email matches,
  so a new invitee registers, verifies, logs in and reopens the invite link from the original email.
  (Invite accept does **not** create accounts, so it needs no "counts as verified" rule.)
- Keys in all 8 `frontend/locales/*.json` with matching placeholders (parity test).

### Tests

- Unit: service (token issued, hashed, throttled, single-use, expired, unknown), login refusal order.
- Mutation-proof the two security properties: an unverified user cannot obtain a token by any path
  (login, register, resend, verify with a bad token), and a used token cannot be replayed.
- Existing suites that register and then use the returned `accessToken` need updating: backend e2e,
  the Playwright journeys harness and the login/register screen tests. This is the bulk of the churn.

## Constraints

- Tenant isolation is untouched (User is not gym-scoped).
- Clean Ink rules and `Text` primitive; no raw strings, all through `t()`.
- Swagger decorators updated; `npm run generate:api-types`.
- Docs on completion: `docs/log/LOG.md` entry, `docs/STATUS.md` auth row, a `docs/DECISIONS.md` entry
  (blocked until verified; existing users grandfathered), `PRE_PROD_CHECKLIST.md` if it applies.

## Left to the builder

Exact copy and email layout, the file layout for the new service and entity, throttle and TTL constants
(2 min, 24 h are my calls), error-code shape, and how the e2e helpers mark fixture users verified.

## Follow-up, when native apps exist: link hand-off to the app

Owner's wish: verification, reset and invite links should open the **native app**, not a browser. Not
built here, because no native app is built or distributed yet (no `eas.json`, no `ios/` or `android/`).
Verification uses the same `https://app.boxops.dev/<route>/<token>` link shape as reset and invite, so
once universal links are set up the emails and backend need no change. To do then, for all three links:
EAS builds and store distribution; `associatedDomains` (iOS) and `intentFilters` with `autoVerify`
(Android) in `app.json`; `apple-app-site-association` and `assetlinks.json` served from
`app.boxops.dev/.well-known/` (Apple Team ID and Android signing SHA-256 needed); test on real devices.

## Hand-off to part 2

Social login can rely on `emailVerifiedAt`. Planned rule for it: a Google sign-in with `email_verified`
links to the existing account by email and sets `emailVerifiedAt`; if that account was **unverified**,
the merge also clears its password hash so a squatter's password dies. Designed separately.
