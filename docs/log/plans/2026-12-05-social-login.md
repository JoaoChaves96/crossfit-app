> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Social Login (Google) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Continue with Google" on Login and Register signs a user in, merging into an existing account with the same email.

**Architecture:** The web app renders Google's own button and sends the resulting ID token to a new `POST /api/auth/social`. A `GoogleTokenVerifier` (wrapping `google-auth-library`) checks it; a `SocialLoginService` finds, links or creates the user and returns the normal JWT via `AuthService.issueTokenForUser`.

**Tech Stack:** NestJS, TypeORM, `google-auth-library` (new), Jest + supertest, Expo Router (web), Google Identity Services script.

**Spec:** `docs/log/specs/2026-12-05-social-login-design.md` (read it first). Part 1, email verification, is shipped; `users.emailVerifiedAt` exists.

## Global Constraints

- Google only: `provider` accepts exactly `'google'`. `socialLoginId` is stored as `google:<sub>`.
- Refuse with one indistinguishable `401 'Sign-in failed.'`: bad signature, expired, wrong audience, unverifiable token, or `email_verified !== true`. Missing `GOOGLE_CLIENT_ID` → `503`, never accept-all.
- Linking to an account that already holds a **different** `socialLoginId` → `409`, never overwrite.
- Linking an **unverified** account sets `emailVerifiedAt` and sets `passwordHash` to null; a verified account keeps its password.
- Email comparison is case-insensitive (`lower(email)`); emails are stored as typed.
- Creating a user: `passwordHash` null, `name` from Google (fallback: the email's local part), `locale` from the request, `status: 'active'`, `emailVerifiedAt` now, no gym.
- `createdAt`/timestamps set from the app clock, never SQL `NOW()` in tests that compare them (naive `timestamp` columns; the e2e zone is pinned to America/New_York).
- Every user-visible string in all 8 `frontend/locales/*.json` with identical keys. Clean Ink: one accent per view (the Google button is not the accent), errors as quiet meta text, no success banner.
- Swagger decorators on the new endpoint and DTO. `GOOGLE_CLIENT_ID` documented in `backend/.env.example`; the real value is already in the git-ignored `backend/.env` and `frontend/.env.local`. **Never write the OAuth client secret anywhere**: it is not used.
- Gates every task: `npx tsc --noEmit` clean, full jest of the touched workspace, Node 24 (`export PATH=$HOME/.nvm/versions/node/v24.8.0/bin:$PATH`). No commits without the owner's go-ahead.

## Review Focus

- A Google token whose `email_verified` is false, whose audience is another client, or that is expired never yields a JWT.
- The same Google person signing in twice gets one account, even if their Google email changed between visits.
- An existing password user (verified) who signs in with Google can still log in with the password afterwards; an unverified squatter's password stops working.
- Two simultaneous first sign-ins for one new Google account produce one user and two successes, not a 500.
- The Google button never renders when `EXPO_PUBLIC_GOOGLE_CLIENT_ID` is unset or on native, and a failed or cancelled Google flow shows a quiet error, not a crash.

## File Structure

- Create `backend/src/domain/auth/google-token-verifier.ts` (+ spec).
- Create `backend/src/domain/auth/social-login.service.ts` (+ spec).
- Create `backend/src/api/auth/dto/social-login.dto.ts`; modify `auth.controller.ts`, `auth.module.ts`, `user.entity.ts`.
- Create `backend/src/migrations/1788688800000-SocialLoginUniqueIndex.ts`; modify `backend/.env.example`; create `backend/test/social-login.e2e-spec.ts`.
- Frontend: create `components/auth/GoogleButton.tsx`, `utils/finishLogin.ts`; modify `app/login.tsx`, `app/register.tsx`; locales (8); tests `__tests__/google-button.test.tsx`.
- CI/docs: `.github/workflows/ci.yml` (frontend build env), docs.

---

### Task 1: `GoogleTokenVerifier`

**Files:** install `google-auth-library` in `backend/`; create the verifier and spec.

**Interfaces:**
- Produces: `interface GoogleIdentity { sub: string; email: string; emailVerified: boolean; name: string | null }` and `@Injectable() class GoogleTokenVerifier { verify(idToken: string): Promise<GoogleIdentity> }`. Throws `UnauthorizedException('Sign-in failed.')` for any verification failure; throws `ServiceUnavailableException` when `GOOGLE_CLIENT_ID` is unset.

- [ ] **Step 1:** `npm install google-auth-library` in `backend/`; confirm `package.json` and lockfile change only for it.
- [ ] **Step 2:** Write failing specs with `OAuth2Client.prototype.verifyIdToken` mocked: returns the mapped identity (`sub`, `email`, `email_verified`→`emailVerified`, `name`→`name ?? null`) and was called with `{ idToken, audience: <GOOGLE_CLIENT_ID> }`; a rejection (bad signature/expired/wrong audience) → the same `UnauthorizedException`; a payload without `sub` or `email` → same 401; unset `GOOGLE_CLIENT_ID` → `ServiceUnavailableException`.
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement (read `process.env.GOOGLE_CLIENT_ID` per call so tests can set it; one lazily created `OAuth2Client`). **Step 5:** Run → PASS; `tsc`; full backend jest.

### Task 2: Unique index on `socialLoginId`

**Files:** migration `1788688800000-SocialLoginUniqueIndex.ts`; `user.entity.ts`.

- [ ] **Step 1:** Add to `UserEntity`: `@Index('UQ_users_socialLoginId', ['socialLoginId'], { unique: true, where: '"socialLoginId" IS NOT NULL' })`.
- [ ] **Step 2:** Migration `up`: `CREATE UNIQUE INDEX "UQ_users_socialLoginId" ON "users" ("socialLoginId") WHERE "socialLoginId" IS NOT NULL`; `down` drops it.
- [ ] **Step 3:** On a scratch database (`CREATE DATABASE`, `DB_NAME=… npm run migration:run`, then `migration:revert`, then run again) confirm it applies and reverts; drop the scratch database. Full backend jest + e2e still green (the e2e database builds its own schema, so it picks up the index from the entity).

### Task 3: `SocialLoginService`, endpoint, tests

**Files:** `social-login.service.ts` + spec, `social-login.dto.ts`, `auth.controller.ts`, `auth.module.ts`, `.env.example`, `backend/test/social-login.e2e-spec.ts`.

**Interfaces:**
- Consumes: `GoogleTokenVerifier.verify`, `AuthService.issueTokenForUser(userId): Promise<string>`.
- Produces: `SocialLoginService.signIn(provider: 'google', idToken: string, locale?: string): Promise<string>` returning the JWT. `SocialLoginDto { provider: 'google'; idToken: string (non-empty); locale?: Locale }` with the same `locale` validation as `RegisterDto`. `POST /api/auth/social` → `LoginResponseDto`, 200; documented 400, 401, 409, 503.

- [ ] **Step 1:** Write failing unit specs (mocked verifier and user repository, in the style of `email-verification.service.spec.ts`): found by `socialLoginId` → signs in without touching email; email match + verified user → sets `socialLoginId`, keeps `passwordHash`; email match + unverified user → sets `socialLoginId`, sets `emailVerifiedAt`, sets `passwordHash` null; email match + different `socialLoginId` → `ConflictException`; no match → creates a user with the constraint-defined fields (name fallback to the email local part when Google gives none); `emailVerified: false` → `UnauthorizedException`; email match is case-insensitive; a unique-violation (`code '23505'`) on create or link is retried once by re-reading, and the second pass signs in.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `signIn` (resolution order exactly as in the spec; look up by `lower(email)` with a query builder or `ILike`-free `lower()` comparison). **Step 4:** Unit specs PASS.
- [ ] **Step 5:** Add the DTO, controller route, module providers (`GoogleTokenVerifier`, `SocialLoginService`), and the `.env.example` entry with a one-line comment (public client ID; no secret needed).
- [ ] **Step 6:** Write `social-login.e2e-spec.ts`: override `GoogleTokenVerifier` with a stub that decodes a JSON string `idToken` into a `GoogleIdentity` (or throws the 401 for `"bad"`). Cases: new Google user gets a working JWT and has no password and `emailVerifiedAt` set; existing verified password user merges and can still `POST /login` with the password; existing **unverified** user (register without verifying) merges and then `login` with the old password → 401; second sign-in with the same `sub` and a changed email returns the same user id; same email, different `sub` → 409; `email_verified: false` → 401; `Promise.all` of two first sign-ins for one new `sub` → both 200 and exactly one `users` row.
- [ ] **Step 7:** Mutation proof, reverting after each: (a) skip clearing `passwordHash` on unverified merge → the squatter test fails; (b) drop the `emailVerified` check → the 401 test fails; (c) drop the conflict check → the 409 test fails. Record in the ledger.
- [ ] **Step 8:** Full backend jest and e2e green.

### Task 4: Frontend button, hook and placement

**Files:** `components/auth/GoogleButton.tsx`, `utils/finishLogin.ts`, `app/login.tsx`, `app/register.tsx`, locales, `__tests__/google-button.test.tsx`.

**Interfaces:**
- Produces: `finishLogin(opts: { token: string; auth: AuthContextType; gym: GymContextType; router: Router }): Promise<void>`: what `login.tsx` does after it has a token (`auth.login`, decode `role` and `gymId`, `gym.setCurrentGymId` when present, `routeForRole`). `login.tsx` is refactored onto it and its private decoders removed.
- Produces: `GoogleButton({ onToken, onError }: { onToken: (accessToken: string) => Promise<void> | void; onError: (message: string) => void })`: on web with `EXPO_PUBLIC_GOOGLE_CLIENT_ID` set, loads `https://accounts.google.com/gsi/client` once, calls `google.accounts.id.initialize({ client_id, callback })`, renders Google's button (`type: 'standard'`, `theme: 'outline'`, `text: 'continue_with'`, `width` capped to the card) into its container, and on a credential posts `/api/auth/social` `{ provider: 'google', idToken, locale: detectDeviceLocale() }` then calls `onToken(accessToken)`. Renders `null` on native or when the client ID is unset. Errors map: `401` → `t('auth.social.error')`, `409` → `t('auth.social.conflict')`, other → `t('errors.generic')`.
- Locale keys, all 8 files: `auth.social.or` ("or"), `auth.social.error` ("We couldn't sign you in with Google. Please try again."), `auth.social.conflict` ("This email is linked to a different Google account.").

- [ ] **Step 1:** Write failing tests: `finishLogin` behaviour is covered by the existing login tests (they must stay green after the refactor); `google-button.test.tsx` with `Platform.OS = 'web'` and `window.google` mocked: renders nothing without the client ID; with it, `initialize` receives the client ID and a credential triggers the post with `{ provider: 'google', idToken, locale }` then `onToken('jwt')`; a 401 triggers `onError` with the `auth.social.error` text; renders nothing on `Platform.OS = 'ios'`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement the button, `finishLogin`, the refactor and the placement: below the card on `login.tsx` and `register.tsx` under an "or" divider (hairline + `auth.social.or` meta text). On register, `onToken` follows the register-from-invite rule: with an `inviteToken` param, `finishLogin` then `router.replace('/invite/<token>')`. Add the locale keys to all 8 files.
- [ ] **Step 4:** `tsc`, full frontend jest (parity test included) green.

### Task 5: Real-Google check, CI, docs

- [ ] **Step 1 (manual, owner present):** start the backend (`npm run start:dev`, port 3100) and web (:8081); on `/login` the Google button renders; sign in with a Google test user: a new account lands on the no-gym screen; sign out and in again: same account; register a password account with the **other** test user's address first, then sign in with Google: same account, and the password no longer logs in if that account was never verified. Record what was seen.
- [ ] **Step 2:** In `.github/workflows/ci.yml`, the "Build the web bundle" step: add `EXPO_PUBLIC_GOOGLE_CLIENT_ID: ${{ vars.GOOGLE_CLIENT_ID }}` beside `EXPO_PUBLIC_API_BASE_URL`. Hand the owner the two staging actions: `fly secrets set GOOGLE_CLIENT_ID=<id> -a boxops-api-staging` and a GitHub Actions repository variable `GOOGLE_CLIENT_ID`. (The client ID is public, so a variable, not a secret.)
- [ ] **Step 3:** Docs sync: `docs/log/LOG.md` entry; `docs/STATUS.md` (accounts row gains Google sign-in; remove the "Social login" line from *Not built*); `docs/DECISIONS.md` entry ("Google Sign-In Merges Into An Existing Account By Verified Email; Linking An Unverified Account Clears Its Password") plus index row; `docs/dev/PRE_PROD_CHECKLIST.md` item: production needs its origin on the OAuth client, the consent screen published ("In production"), `GOOGLE_CLIENT_ID` set on the production API and build; `docs/dev/TRANSLATIONS.md` review list gains the three keys; `bash scripts/check-doc-links.sh` exits 0.
