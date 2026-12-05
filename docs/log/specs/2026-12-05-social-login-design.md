> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Social login: Google (design)

Status: **draft, awaiting owner approval.** Part 2 of 2; builds on `2026-12-05-email-verification-design.md` (shipped, `7dfee35`).

## Why

The owner expects people to register and log in more readily when it takes one click. The product docs
already scope social login for Register and Login. One rule is explicit: signing in with Google using an
address that already has a BoxOps account must **merge into that account, never create a second one**.

## Goals

- "Continue with Google" on Login and Register creates or finds the account and signs the user in.
- An existing email+password account with the same address is the same account afterwards.
- No new way into an account that the owner of the address could not already get.

## Non-goals

- Apple or any other provider (the endpoint takes a `provider` field so one can be added; only `google`
  is accepted now). Native iOS/Android sign-in (no native apps yet; the frontend hook is the seam).
- Unlinking, a "connected accounts" screen, linking while logged in.
- Google One Tap, extra Google scopes. Only `openid email profile`.

## Decided (by the owner)

- Google only, approach A: the web app obtains a Google **ID token** with Google's own sign-in button and
  sends it to the backend, which verifies it.
- Merge by email into the existing account.
- The owner creates the Google Cloud OAuth client; the client ID is the only config.

## Design

### Backend

- **`POST /api/auth/social`**, body `{ provider: 'google', idToken: string, locale?: string }`, returns
  `{ accessToken }` (the same JWT as login, minted by `AuthService.issueTokenForUser`).
- **Verification** in a small injectable `GoogleTokenVerifier` (`verify(idToken): Promise<{ sub, email,
  emailVerified, name | null }>`) wrapping `google-auth-library`'s `OAuth2Client.verifyIdToken` with
  `audience = GOOGLE_CLIENT_ID`. Wrapped so tests replace it; Google is never called in tests.
  Missing `GOOGLE_CLIENT_ID` makes the endpoint answer 503, not an accidental accept-all.
- **Refused with one indistinguishable `401`:** bad signature, expired, wrong audience, unverifiable, or
  `email_verified !== true`.
- **Resolution** (`SocialLoginService.signIn`), `socialLoginId` stored as `google:<sub>`:
  1. a user with that `socialLoginId` → sign in (an email changed at Google does not matter);
  2. else a user with that email (compared case-insensitively):
     - already linked to a **different** Google id → refuse (`409`, never overwrite);
     - **verified** account: link it (set `socialLoginId`), keep its password;
     - **unverified** account: link it, set `emailVerifiedAt`, and **clear `passwordHash`**, so a
       squatter's password dies. Google proved the address, the password did not;
  3. else create: `passwordHash` null, `name` from Google (fallback: the email's local part), `locale`
     from the request, `status` active, `emailVerifiedAt` now, no gym.
- **Unique index** on `users.socialLoginId` where not null (migration). A concurrent first sign-in that
  loses the race on email or id re-reads and signs in, never 500s.
- Social-only users have no password: password login already returns the plain 401 for them; "Forgot
  password" lets them set one.
- Config: `GOOGLE_CLIENT_ID` (backend; documented in `.env.example`, a Fly secret on staging).

### Frontend

- `useGoogleSignIn` hook and a `GoogleButton` component under `components/auth/`: loads Google's script
  on web, renders Google's button (its own localised text), and on a credential calls
  `POST /api/auth/social`, then logs in exactly as the login screen does (`auth.login`, gym context,
  `routeForRole`). Native renders nothing until native sign-in exists.
- Placed on `login.tsx` and `register.tsx` under an "or" divider. Hidden when
  `EXPO_PUBLIC_GOOGLE_CLIENT_ID` is unset, so no environment shows a broken button.
- On the invite register page the button shows too; if Google's address differs from the invited one,
  accepting later fails with the existing "not for you" error. Left as is.
- New strings (the divider, one error message) in all 8 locales. Errors are quiet meta text; no success
  banner. One accent per view: the Google button is not the accent.
- `EXPO_PUBLIC_GOOGLE_CLIENT_ID` is a build-time variable for the Cloudflare Pages build (CI) and
  `frontend/.env.local` locally.

### Tests

- Unit (mocked verifier, repos): each resolution branch; unverified-link clears the password, verified
  link keeps it; different-Google-id conflict; `email_verified: false` and bad token refused with the same
  401; missing client id → 503.
- Backend e2e (verifier overridden): new user can use the JWT and has no password; existing password
  user merges and still logs in with the password; unverified squatter's password stops working after
  the merge; second sign-in finds the same account; duplicate concurrent sign-ins yield one user.
- Mutation-proof the two security properties: password clearing on unverified merge, and the
  `email_verified` refusal.
- Frontend: component test with the Google global mocked (credential → post → login); button hidden
  without the client ID.
- Not testable here, checked by hand once: the real Google button and token against the real client ID.

## Constraints

Multi-tenant rules unchanged (User is not gym-scoped). Swagger decorators, `Text`-primitive and Clean
Ink rules, all strings translated. Docs on completion: LOG, STATUS (remove "Social login" from *Not
built*), a DECISIONS entry, `PRE_PROD_CHECKLIST` (production needs its own authorised origin and the
consent screen published).

## Accepted limits

No `nonce` on the Google credential, so a captured, still-valid ID token (about an hour) could be
replayed against `/social`. Capturing it needs the user's browser or network, the same position that
yields their session. Add a nonce if a stricter threat model appears.

## Follow-up, with the native apps

Native sign-in (`@react-native-google-signin` or equivalent) behind the same `useGoogleSignIn` hook and
the same endpoint; extra OAuth client IDs for iOS and Android; accept all of them as audiences.

## Left to the builder

File layout, exact copy, error codes, how the script load and button render are wired, the shape of the
race handling.
