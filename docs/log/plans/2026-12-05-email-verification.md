> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Email Verification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new account cannot be used until its email is proven by a link; existing users are grandfathered.

**Architecture:** Mirror `PasswordResetService`: a hashed, single-use token table, an `EmailVerificationService`, a mailer plus an 8-locale template, three auth endpoints (`verify-email`, `resend-verification`, and a changed `register`/`login`). The frontend gets a "check your inbox" state, a login notice with resend, and a `verify-email/[token]` route mirroring `reset-password/[token]`.

**Tech Stack:** NestJS, TypeORM migrations, Jest (+ supertest e2e), Expo Router, Playwright.

**Spec:** `docs/log/specs/2026-12-05-email-verification-design.md` (read it first).

## Global Constraints

- Token: 32 random bytes, base64url, sha256 hex at rest, TTL 24 h, single use. Resend throttle 2 minutes per user, counted from existing token rows (no in-memory state; staging runs two machines).
- `createdAt` and `emailVerifiedAt` are set from the app clock (`new Date()`), never `DEFAULT now()`: naive `timestamp` columns (see the reset service comment).
- Login refuses an unverified account only **after** the password checks out: `403`, body code `EMAIL_NOT_VERIFIED`.
- `register` returns an empty 200 and no token. Duplicate email stays `409 Registration failed.`.
- `verify-email`: one indistinguishable `400` for unknown, expired and used tokens. `resend-verification` returns void on every path.
- The verify link is `${FRONTEND_URL || 'http://localhost:8081'}/verify-email/<token>` (https web URL; native hand-off is out of scope).
- Every user-visible string in all 8 `frontend/locales/*.json` (same keys and `{{placeholders}}`) and all 8 email locales. Clean Ink rules: all text through `Text`, quiet meta text for "sent", no green success banner.
- Swagger decorators on every changed endpoint; regenerate `frontend/types/api.gen.ts` (`npm run generate:api-types`, backend on :3000).
- Gates at every task: `npx tsc --noEmit` clean; run the **full** jest suite of the touched workspace, not just new specs. No commits without the owner's go-ahead (CLAUDE.md); "Commit" steps below mean *stage and propose*.

## Review Focus

- A user who registers never obtains a JWT from register, login, resend, or a bad/replayed/expired verify token.
- Login on an unverified account with a **wrong** password returns the same `401` as any wrong password (never the 403).
- A verify token cannot be replayed (second use → 400) and a second resend inside 2 minutes sends nothing.
- Registering the email of an unverified account still gives `409`, and resend for an unknown or already-verified address returns the same empty 200.
- A user whose locale is `pt-PT` gets the email in `pt-PT`; a user with null locale gets the default.

## File Structure

- Create `backend/src/migrations/1788602400000-EmailVerification.ts`: column, backfill, token table.
- Create `backend/src/domain/auth/entities/email-verification-token.entity.ts`.
- Create `backend/src/domain/auth/email-verification.service.ts` (+ `.spec.ts`).
- Create `backend/src/infrastructure/mail/email-verification-mailer.ts`, `templates/email-verification-email.ts` (+ specs).
- Create `backend/src/api/auth/dto/verify-email.dto.ts`, `resend-verification.dto.ts`.
- Modify `user.entity.ts`, `auth.service.ts`, `auth.controller.ts`, `auth.module.ts`.
- Create `backend/test/email-verification.e2e-spec.ts`.
- Modify fixtures: `backend/test/{user-locale,change-password,password-reset,user-avatar}.e2e-spec.ts`, `scripts/dev-db-reset.sh`, `scripts/sql/staging-seed.sql`, `scripts/sql/populate-members.sql`.
- Frontend: modify `app/register.tsx`, `app/login.tsx`, `app/_layout.tsx`, `locales/*.json`; create `app/verify-email/[token].tsx`; modify `e2e/helpers/seed.ts` and journey 11; update `__tests__/register.test.tsx`, `invite-acceptance.test.tsx`; create `__tests__/verify-email.test.tsx`.

---

### Task 1: Schema (column, backfill, token table)

**Files:** create the migration and token entity above; modify `user.entity.ts`, `auth.module.ts` (`TypeOrmModule.forFeature`).

**Interfaces:**
- Produces: `UserEntity.emailVerifiedAt: Date | null` (`timestamp`, nullable); `EmailVerificationTokenEntity { id, userId, tokenHash (unique), expiresAt, usedAt: Date|null, createdAt }` on table `email_verification_tokens`, indexes on `userId` and unique `tokenHash`, modelled on `PasswordResetTokenEntity` and migration `1787350836334-PasswordResetTokens.ts`.

- [ ] **Step 1:** Write the migration `EmailVerification1788602400000`: add `"emailVerifiedAt" TIMESTAMP`, `UPDATE "users" SET "emailVerifiedAt" = now()` (backfill; the column is only ever null-checked, so the DB clock is fine here), create the token table and indexes; `down` reverses. Add the entity and the column.
- [ ] **Step 2:** Find how `crossfit_box_api_e2e` and dev get their schema (migration run vs synchronize; see `docs/dev/LOCAL_DEV.md`) and confirm both paths create the table and column. Run the migration on the dev DB; verify `\d users` shows the column and every existing row is non-null: `docker exec crossfit_postgres psql -U postgres -d crossfit_box_dev -c 'select count(*) from users where "emailVerifiedAt" is null'` → `0`.
- [ ] **Step 3:** `npx tsc --noEmit`; full backend unit suite green. Commit (propose): `feat(backend): email verification schema`.

### Task 2: Verification email (template + mailer, 8 locales)

**Files:** create the mailer and template with specs; copy the shape of `password-reset-mailer.ts` / `password-reset-email.ts`.

**Interfaces:**
- Produces: `renderEmailVerificationEmail({ locale, recipientName, verifyLink, expiresAt }): { subject, html, text }` and `EmailVerificationMailer.sendVerificationEmail({ email, recipientName, verifyLink, expiresAt, locale }): Promise<void>` (throws on failure; the service swallows). Register the mailer as a provider where `PasswordResetMailer` is provided (the mail module).

- [ ] **Step 1:** Write failing specs mirroring `password-reset-email.spec.ts`: link present in html and text; expiry stated as 24 hours; ignoring the mail changes nothing; accent colour used once; recipient name HTML-escaped; greeting without a name; **every one of the 8 locales** returns a non-empty subject and contains the link.
- [ ] **Step 2:** Run; expect FAIL (module missing).
- [ ] **Step 3:** Implement template (copy for all 8 locales; flag non-`en`/`pt-PT` as Claude-drafted per `docs/dev/TRANSLATIONS.md`) and mailer.
- [ ] **Step 4:** Run specs → PASS; full backend unit suite green. Commit (propose).

### Task 3: `EmailVerificationService`

**Files:** create `email-verification.service.ts` + spec in `backend/src/domain/auth/`; wire into `auth.module.ts` providers.

**Interfaces:**
- Consumes: `EmailVerificationMailer`, `AuthService.issueTokenForUser(userId): Promise<string>`.
- Produces:
  - `sendFor(user: UserEntity): Promise<void>`: creates the token row, delivers; **never throws** (failures logged with the address, never the token), like `PasswordResetService.deliver`.
  - `resend(email: string): Promise<void>`: void on every path; sends only for an existing, unverified user not inside the 2-minute throttle.
  - `verify(token: string): Promise<string>`: in one transaction sets `emailVerifiedAt = new Date()` and the token's `usedAt`; returns `issueTokenForUser(user.id)`; throws `BadRequestException('This verification link is no longer valid.')` for unknown, expired, used.
  - Build the link in a private `buildVerifyLink(token)` (same `FRONTEND_URL` rule as `buildResetLink`).

- [ ] **Step 1:** Write failing specs (mocked repos, as `password-reset.service.spec.ts`): `sendFor` stores sha256 of the token, never the plaintext, expiry ≈ now+24 h, and still resolves when the mailer rejects; `resend` sends nothing for unknown email, for a verified user, and inside the throttle, sends once otherwise; `verify` sets both writes in one transaction, returns the JWT, rejects unknown/expired/used with the **same** message; a second `verify` of the same token rejects.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement, following `password-reset.service.ts` (token generation, hashing, `findUsableRow`, transaction).
- [ ] **Step 4:** Specs PASS; full backend unit suite green. Commit (propose).

### Task 4: Register/login behaviour, endpoints, fixtures

**Files:** modify `auth.service.ts`, `auth.controller.ts`, add the two DTOs; update the fixtures listed in File Structure; update `auth.service.spec.ts` and the controller specs.

**Interfaces:**
- Consumes: Task 3 service.
- Produces:
  - `AuthService.register(email, password, name, locale?): Promise<UserEntity>`: creates the user with `emailVerifiedAt: null`, returns it, **signs no token** (the controller then calls `emailVerificationService.sendFor(user)`; this avoids a circular dependency since the service depends on `AuthService`).
  - `AuthService.login`: after a correct password, `throw new ForbiddenException({ code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' })` when `emailVerifiedAt` is null.
  - `POST /api/auth/register` → 200 empty; `POST /api/auth/verify-email` (`VerifyEmailDto { token: string }`) → `LoginResponseDto`; `POST /api/auth/resend-verification` (`ResendVerificationDto { email: string }`) → 200 empty. Full `@Api*` decorators, 403 documented on login.

- [ ] **Step 1:** Write failing unit specs: register returns the user with null `emailVerifiedAt` and no token; login with right password + unverified → 403 with `code: 'EMAIL_NOT_VERIFIED'`; login with **wrong** password + unverified → 401; login verified → token.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement the service and controller changes.
- [ ] **Step 4:** Fix the fixtures so the whole suite stays green: set `emailVerifiedAt` in the four backend e2e specs that insert users and then log in (`user-locale` also registers through the API: its registered users are intentionally unverified, adjust its assertions), and in the three SQL seed/reset scripts (`emailVerifiedAt = NOW()` for every seeded user). `scripts/dev-token.sh` needs no change once seeds are verified.
- [ ] **Step 5:** Run the **full** backend unit and e2e suites (`crossfit_box_api_e2e`; see `docs/dev/LOCAL_DEV.md`) → green. Commit (propose).

### Task 5: Backend e2e for the verification flow (mutation-proved)

**Files:** create `backend/test/email-verification.e2e-spec.ts`, modelled on `password-reset.e2e-spec.ts` (log driver / spy on the mailer to read the token).

**Interfaces:** Consumes the three endpoints above.

- [ ] **Step 1:** Write the e2e: register → 200 empty, login → 403 `EMAIL_NOT_VERIFIED`; read the token from the captured mail; `verify-email` → 200 with a JWT that works on an authenticated route; login now 200; second `verify-email` with the same token → 400; wrong-password login on an unverified account → 401; duplicate register → 409; resend twice inside 2 minutes sends one mail; resend for unknown and verified emails → identical empty 200; a `pt-PT` user gets the `pt-PT` subject.
- [ ] **Step 2:** Run → PASS.
- [ ] **Step 3:** Mutation proof (revert after each): (a) remove the `emailVerifiedAt` check from `login` → the 403 test fails; (b) skip setting `usedAt` in `verify` → the replay test fails; (c) move the verified check before the password check → the wrong-password 401 test fails. Record the three in the commit message.
- [ ] **Step 4:** Full backend suites green. Commit (propose).

### Task 6: Frontend, register and login

**Files:** regenerate `types/api.gen.ts`; modify `app/register.tsx`, `app/login.tsx`, `locales/*.json`; update `__tests__/register.test.tsx` and `invite-acceptance.test.tsx`.

**Interfaces:**
- Produces locale keys (en shown; all 8 files, same placeholders): `auth.register.checkInboxTitle` ("Check your inbox"), `auth.register.checkInboxBody` ("We sent a verification link to {{email}}. Open it to activate your account."), `auth.verify.resend` ("Resend email"), `auth.verify.resent` ("Email sent."), `auth.login.notVerified` ("Verify your email to sign in. We sent you a link.").

- [ ] **Step 1:** Update tests first: register test now mocks an empty-200 post and asserts the confirmation text (with the email) is shown, `auth.login` is **not** called, and a resend press posts `/api/auth/resend-verification`; add a login test: a 403 whose `detail` contains `EMAIL_NOT_VERIFIED` shows the notice and the resend action, a plain 401 still shows the wrong-credentials message. Run → FAIL.
- [ ] **Step 2:** Implement. `register.tsx`: on success replace the form with the confirmation (no `auth.login`, no redirect; keep the "Log in" link; keep carrying `inviteToken` to the login link if `fromInvite`). `login.tsx`: detect `err instanceof ApiError && err.status === 403 && err.detail.includes('EMAIL_NOT_VERIFIED')`. Resend feedback is quiet meta text. Add the keys to all 8 locale files.
- [ ] **Step 3:** `tsc`, full jest (parity test included) green. Commit (propose).

### Task 7: Frontend, `verify-email/[token]` route

**Files:** create `app/verify-email/[token].tsx` (shape of `reset-password/[token].tsx`); modify `app/_layout.tsx` (add `pathname.startsWith('/verify-email/')` to `isPublicRoute` and a `Stack.Screen`); create `__tests__/verify-email.test.tsx`; add locale keys `auth.verify.verifying`, `auth.verify.invalidTitle`, `auth.verify.invalid`, `auth.verify.requestNew` to all 8 files.

- [ ] **Step 1:** Write the failing test: on mount the screen POSTs `/api/auth/verify-email` with the route token, on success calls `auth.login(accessToken)` and routes to the app; on 400 shows the invalid state with a link to the login screen (where the resend lives).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (POST once on mount; guard against double-fire in React strict mode). **Step 4:** `tsc`, full jest green. Commit (propose).

### Task 8: Playwright harness, live check, docs

**Files:** `frontend/e2e/helpers/seed.ts` (`registerUser`: after the register call, `withDb` `UPDATE users SET "emailVerifiedAt" = NOW() WHERE email = $1 RETURNING id` and return that id instead of decoding a token; drop `userIdFromToken` if unused); journey `11-invites-bring-people-in.spec.ts` (the UI register step now ends at the confirmation: mark the user verified through `withDb`, then continue via login and the invite link); docs.

- [ ] **Step 1:** Update the seed and journey 11; run the full Playwright suite (journeys 1–15) → green.
- [ ] **Step 2:** Live check on dev (backend :3000 with `MAIL_PREVIEW_DIR` set, web :8081): register in the browser at 1280×832 and 390×844, see the confirmation, open the previewed mail's link, land signed in; confirm login is refused before verifying. Screenshot both viewports.
- [ ] **Step 3:** Docs (mandatory sync): `docs/log/LOG.md` entry (≤3 lines, commit refs); `docs/STATUS.md` accounts row (email verification, existing users grandfathered) and re-verify the rows touched; `docs/DECISIONS.md` entry + index row ("Accounts Must Verify Their Email Before First Login"; existing users grandfathered; invites need no special case); tick `docs/dev/PRE_PROD_CHECKLIST.md` if an item applies; `docs/dev/TRANSLATIONS.md` review list gains the new email and keys; `bash scripts/check-doc-links.sh` exits 0. Propose the final commit.
