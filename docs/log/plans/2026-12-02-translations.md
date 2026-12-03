> **History, not authority.** This records the reasoning behind a past change. What is true now lives in `docs/STATUS.md` and `docs/product/`.

# Translations (stage 1: en + pt-PT) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every person reads BoxOps (screens, in-app notifications, the three emails, dates) in their own language, English and European Portuguese first, with the other six languages addable as data.

**Architecture:** `users.locale` (nullable) is set through the existing `PATCH /api/me`. The frontend uses `i18next` with one JSON file per locale. The backend has no library: a typed `Locale` list, a dictionary per locale, notifications rendered when read, emails rendered when sent. One list of enabled locales per side; a locale is enabled only when fully translated, and anything missing falls back to English.

**Tech Stack:** NestJS + TypeORM migration; Expo / React Native Web; `i18next`, `react-i18next`, `expo-localization`; `Intl`.

**Spec:** `docs/log/specs/2026-12-02-translations-design.md`

## Global Constraints

- Locales: `en`, `pt-PT`, `pt-BR`, `de`, `es`, `fr`, `it`, `nl`. **Enabled in this plan: `en`, `pt-PT` only.** Stage 2 (not here) adds the rest as files plus one list entry per side.
- `users.locale` is nullable; `null` means unchosen. The API rejects any value not in the enabled list (400).
- Never translated: gym names, class type and plan names, programming, result notes, announcements (stored text is returned as written), movement and benchmark names.
- Keep in English inside pt-PT: WOD, box, RX, Scaled, PR, 1RM to 10RM, AMRAP, EMOM.
- pt-PT, never pt-BR vocabulary: "Palavra-passe" (not senha), "Iniciar sessão" / "Terminar sessão" (not login/logout), "Registar", "Treinador", "Ecrã", "Utilizador", and the infinitive for progress ("A carregar…", not "Carregando").
- Existing English behaviour must not change: the English JSON reproduces today's strings exactly; English dates keep each call site's current tag (`en-US` or `en-GB`). Timezone rules are untouched (expiry dates in UTC, class times in the gym's timezone).
- A raw key is never shown: `fallbackLng: 'en'`, and `returnNull: false`.
- Repo rules: Swagger decorators on every endpoint and DTO property, then `npm run generate:api-types`; a nullable DTO property needs an explicit `type:`; request bodies are DTO classes, never inline literals; all frontend text goes through the `Text` primitive.
- Verification traps: run the **full** jest suite at each gate, not the touched files; do not run `npm run lint` (it is a repo-wide `eslint --fix`), use `npx eslint <files>`; port 3000 may be taken by Grafana.
- Commits: build and verify, show the diff, and commit per logical group only after the user's go-ahead (CLAUDE.md). The "Checkpoint" step ends each task; it is not a commit.

## Review Focus

1. A notification row with missing or partial `data` (every pre-existing row): returns its stored text, never "undefined" or an empty string. (Task 2)
2. An unsupported or malformed locale: `de` while disabled, `xx`, `""`, `null` through the API, and any such value already stored when read back: 400 on write, `en` on read. (Tasks 1, 4)
3. Odd device language tags: `pt`, `pt_PT`, `pt-AO`, `zh-Hans-CN`, `EN`, an empty list: resolves to an enabled locale and never throws. (Task 5)
4. A key present in `en` but absent in pt-PT at runtime shows the English text, not the key. (Task 5)
5. User-authored text containing `{{x}}`, `$t(common.save)` or `<b>` (a gym or class name) renders literally in the app and escaped in emails. (Tasks 3, 5)

---

## Backend

### Task 1: Locale list, `users.locale`, and the profile API

**Files:**
- Create: `backend/src/infrastructure/i18n/locales.ts`, `backend/src/infrastructure/i18n/locales.spec.ts`
- Create: `backend/src/migrations/1788516000000-UserLocale.ts` (mirror `1788429600000-UserAvatarKey.ts`)
- Modify: `backend/src/domain/user/entities/user.entity.ts`, `backend/src/api/auth/dto/register.dto.ts`, the register service, `UserController` (`PATCH /api/me`, `GET /api/me`) and its profile DTOs and handler under `src/commands/user` / `src/queries/user`
- Test: the user e2e spec beside the existing `/api/me` ones

**Interfaces:**
- Produces, in `locales.ts`: `ENABLED_LOCALES = ['en','pt-PT'] as const`; `type Locale`; `DEFAULT_LOCALE: Locale = 'en'`; `isEnabledLocale(v: unknown): v is Locale`; `resolveLocale(v: string | null | undefined): Locale` (anything not enabled becomes `'en'`).
- Produces: `GET /api/me` returns `locale: Locale | null`; `PATCH /api/me` accepts `locale?: Locale`; `RegisterDto` accepts optional `locale`.

- [ ] **Step 1: Failing unit tests** in `locales.spec.ts`: `resolveLocale('pt-PT')==='pt-PT'`, `resolveLocale('de')==='en'`, `resolveLocale('')==='en'`, `resolveLocale(null)==='en'`, `isEnabledLocale('xx')===false`.
- [ ] **Step 2: Failing e2e tests:** `PATCH /api/me {locale:'pt-PT'}` then `GET /api/me` returns `pt-PT`; `{locale:'de'}` and `{locale:''}` return 400; with two users, user A's patch leaves user B's `locale` `null`; register with `locale:'pt-PT'` stores it, register without it stores `null`, register with `locale:'xx'` returns 400.
- [ ] **Step 3:** Run both; expect FAIL.
- [ ] **Step 4: Implement** `locales.ts`; nullable `locale` varchar column and the migration; `@IsOptional() @IsIn([...ENABLED_LOCALES])` on both DTOs; thread it through the update-profile command and the profile query. The `@ApiProperty` is `{ type: String, nullable: true, enum: ENABLED_LOCALES }` on the response.
- [ ] **Step 5:** Run the new tests, then the full backend unit and e2e suites; expect PASS. Open `/api-docs` and confirm `locale` appears on `PATCH /api/me`, `GET /api/me` and register.
- [ ] **Step 6: Checkpoint.** Show the diff.

### Task 2: Notifications rendered in the reader's language

**Files:**
- Create: `backend/src/domain/notification/notification-copy.ts`, `notification-copy.spec.ts`
- Modify: `notification.listener.ts`, `notification-reminder.scheduler.ts`, `events/class-modified.event.ts`, `commands/class/handlers/edit-class.handler.ts` (~line 195), `commands/class/handlers/update-class-structure.handler.ts` (~line 100), `NotificationController.getNotifications`, `NotificationService` (user locale lookup)
- Test: `notification-copy.spec.ts`, the listener and scheduler specs, the notification e2e spec

**Interfaces:**
- Consumes: `Locale`, `resolveLocale` (Task 1).
- Produces: `renderNotification(n: { type: NotificationEntity['type']; title: string; body: string; data: Record<string, string> }, locale: Locale): { title: string; body: string }`.
- Produces, `data` keys (flat strings): `classTypeName`, `scheduledDate` (`YYYY-MM-DD`), `scheduledTime` (`HH:mm`) for booking, waitlist and cancel; `classTypeName` + `minutes` for reminders; `classTypeName` + optional `movedToDate`, `movedToTime`, `relocated: 'true'` for class changes. `ClassModifiedEvent.changes: string` becomes `changes: { movedTo?: { date: string; time: string }; relocated?: boolean }`.

- [ ] **Step 1: Failing tests** in `notification-copy.spec.ts`, exact copy per type in `en` (today's strings: "Booking Confirmed", "You're In!", "Class Cancelled", "Class Updated", "Starting Soon") and pt-PT; the `class_changed` body joins moved and relocated parts; the date renders with `Intl` for the locale. **Review Focus 1:** a row whose `data` has only `classId` returns its stored `title`/`body` for every type, and an `announcement` row always returns stored text even in pt-PT.
- [ ] **Step 2:** Failing listener, scheduler and e2e assertions: new rows carry the keys above; `GET /api/notifications` for a pt-PT user returns Portuguese text and for a `null`-locale user returns English; the response shape is unchanged.
- [ ] **Step 3:** Run; expect FAIL.
- [ ] **Step 4: Implement** `renderNotification` with a `Record<Locale, …>` dictionary (a locale missing from it falls back to `en`); change the event shape and its two emitters; add `data` to each producer while still storing today's English `title`/`body` (legacy readers and the not-yet-built push keep working); render in the controller using the requester's `resolveLocale(user.locale)`.
- [ ] **Step 5:** Full backend unit and e2e suites; expect PASS.
- [ ] **Step 6: Checkpoint.**

### Task 3: Email templates in two languages

**Files:**
- Modify: `backend/src/infrastructure/mail/templates/invite-email.ts`, `password-reset-email.ts`, `password-changed-email.ts` and their `.spec.ts`
- Test: the three spec files

**Interfaces:**
- Consumes: `Locale`.
- Produces: each template's input gains `locale: Locale`; the render functions still return `{ subject, html, text }`. The invite date uses `toLocaleDateString(locale, …, timeZone: 'UTC')` (English keeps `en-GB`).

- [ ] **Step 1: Failing tests:** each template, rendered with `locale: 'pt-PT'`, has a Portuguese subject and body; with `'en'` the output is byte-identical to today's snapshot. **Review Focus 5:** a gym name `<b>x</b> {{y}}` is HTML-escaped in `html` and unchanged in `text`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3: Implement** by turning each template's copy into a `Record<Locale, Copy>`; keep the layout and `escapeHtml` as they are.
- [ ] **Step 4:** Run the three specs and the full backend suite; expect PASS.
- [ ] **Step 5: Checkpoint.**

### Task 4: Send each email in the right language

**Files:**
- Modify: `invite-mailer.ts`, `password-reset-mailer.ts`, `password-changed-mailer.ts`, `domain/invite/invite.service.ts` (`announceInviteLink`, ~line 431), `domain/auth/password-reset.service.ts` (~line 132), the change-password service, `api/invite/dto/create-invite.dto.ts`, the invite controller
- Test: the three mailer specs, the invite and password-reset service specs, the invite e2e spec

**Interfaces:**
- Consumes: Task 3 templates; `resolveLocale`.
- Produces: `CreateInviteDto.locale?: Locale` (`@IsOptional() @IsIn(ENABLED_LOCALES)`); the invite email uses it, else the inviter's `resolveLocale(user.locale)`; password reset and changed use the recipient's `resolveLocale(user.locale)`.

- [ ] **Step 1: Failing tests:** an invite with `locale:'pt-PT'` sends a Portuguese email; an invite without it from a pt-PT inviter sends Portuguese; from a `null`-locale inviter sends English; `locale:'de'` returns 400. Password reset and changed for a pt-PT user send Portuguese. **Review Focus 2:** a user row with a stored `locale` of `'xx'` still gets an English email.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3: Implement** the DTO property, controller passthrough and the three call sites. The invited person's account does **not** inherit the invite language: registration sends the device locale (decision: not worth a column in stage 1).
- [ ] **Step 4:** Full backend unit and e2e suites; expect PASS. Regenerate Swagger types later in Task 6.
- [ ] **Step 5: Checkpoint.**

---

## Frontend

### Task 5: i18n core, device mapping, formatter, error copy

**Files:**
- Modify: `frontend/package.json` (`npx expo install expo-localization`; `npm i i18next react-i18next`), `frontend/jest-setup.ts`, `frontend/utils/api-client.ts`
- Create: `frontend/i18n/index.ts`, `frontend/i18n/locales.ts`, `frontend/locales/en.json`, `frontend/locales/pt-PT.json`, `frontend/utils/format-date.ts`, `frontend/test-utils/renderWithLocale.tsx`
- Test: `frontend/__tests__/i18n/locales.parity.test.ts`, `resolveDeviceLocale.test.ts`, `format-date.test.ts`, `i18n-rendering.test.tsx`, the api-client test

**Interfaces:**
- Produces (`i18n/locales.ts`): `ENABLED_LOCALES = ['en','pt-PT'] as const`; `type Locale`; `LOCALE_LABELS: Record<Locale,string>` (`English`, `Português (Portugal)`); `resolveDeviceLocale(tags: readonly string[]): Locale`, which takes the first tag that exactly matches an enabled locale, else the first enabled locale with the same language subtag (list order decides), else `'en'`; it normalises `_` to `-` and case, and never throws.
- Produces (`i18n/index.ts`): the initialised `i18n` singleton (synchronous init, `fallbackLng: 'en'`, `returnNull: false`, `interpolation.escapeValue: false`, `skipOnVariables` left on); `setActiveLocale(l: Locale): Promise<void>`.
- Produces (`utils/format-date.ts`): `formatDate(value: Date | string, options: Intl.DateTimeFormatOptions, englishTag?: string): string`, using `englishTag` when the active locale is `en` (so each call site keeps today's English) and the active locale otherwise.
- Produces: `renderWithLocale(ui, locale)` test helper. `jest-setup.ts` imports `@/i18n` and mocks `expo-localization` (`getLocales: () => [{ languageTag: 'en-US' }]`) so every existing test runs in `en`.

- [ ] **Step 1: Failing tests.** `resolveDeviceLocale`: `['pt-PT']`→`pt-PT`, `['pt-BR']`→`pt-PT`, `['pt']`→`pt-PT`, `['pt_PT']`→`pt-PT`, `['en-GB']`→`en`, `['de-DE']`→`en`, `['EN']`→`en`, `['zh-Hans-CN']`→`en`, `[]`→`en`. Parity: every enabled locale has exactly the key set and the `{{placeholder}}` set of `en`, no empty values. `formatDate`: in `en` with `'en-GB'` returns today's text, in `pt-PT` returns the Portuguese month. Rendering, **Review Focus 4 and 5:** with a key deleted from the pt-PT resources, `t(key)` returns the English text; `t('x', { name: '$t(common.save) {{y}} <b>' })` returns the name literally. api-client: `new ApiError(403, '').message` is today's English in `en` and Portuguese after `setActiveLocale('pt-PT')`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3: Implement** the files above. Move the api-client status copy (`MESSAGE_BY_STATUS`, server and generic messages) into the JSON files under `errors.*` and resolve it with `i18n.t` inside `userMessageForStatus`. `utils/datetime.ts:118` stays unless it turns out to be display text rather than numeric-part extraction.
- [ ] **Step 4:** Full frontend jest suite and `npx tsc --noEmit`; expect PASS.
- [ ] **Step 5: Checkpoint.**

### Task 6: Locale context, sync, register, and the profile picker

**Files:**
- Create: `frontend/context/LocaleContext.tsx`, `frontend/hooks/useLocale.ts`
- Modify: `frontend/app/_layout.tsx` (provider), `frontend/context/AuthContext.tsx` (clear the cached locale on logout), `frontend/app/register.tsx`, `frontend/app/(tabs)/profile.tsx`, `frontend/types/api.gen.ts` (regenerated)
- Test: `frontend/__tests__/context/LocaleContext.test.tsx`, the register and profile screen tests

**Interfaces:**
- Consumes: Task 1 API, Task 5 `setActiveLocale`, `resolveDeviceLocale`, `LOCALE_LABELS`, `storage`.
- Produces: `useLocale(): { locale: Locale; setLocale(l: Locale): Promise<void> }`. `setLocale` applies it, caches it under the storage key `locale`, and `PATCH`es `/api/me` when authenticated.

- [ ] **Step 1:** Start the backend, run `npm run generate:api-types`, confirm `locale` in `api.gen.ts`.
- [ ] **Step 2: Failing tests.** Logged out: the device language is applied (the cached value is used on a cold start only if present). After login with `GET /api/me` → `locale: 'pt-PT'`: the UI switches to Portuguese. After login with `locale: null`: the client sends exactly one `PATCH /api/me` with the detected locale and applies it; with a non-null value it sends none. A `GET /api/me` locale that is not enabled falls back to the device mapping. Register sends the detected locale in the body. Profile shows a "Language" `SelectField` listing `LOCALE_LABELS`; choosing Português changes the screen text and sends the `PATCH`. Logout clears the cached key.
- [ ] **Step 3:** Run; expect FAIL.
- [ ] **Step 4: Implement** the provider and wire it inside the auth provider so it can read the user. Profile picker uses the existing `SelectField`; no new primitive.
- [ ] **Step 5:** Full frontend jest suite and `tsc`; expect PASS. Live check on web: switch the language on the profile screen and reload.
- [ ] **Step 6: Checkpoint.**

### Task 7: Dates and numbers

**Files:**
- Modify: the 20 call sites that hardcode a locale (find them with `grep -rn "toLocale\|Intl\." frontend/app frontend/components frontend/utils | grep -v test`): `coach-class-details`, `members`, `invites`, `notifications`, `coaches` (two), `schedule-dashboard`, `(tabs)/profile`, `(tabs)/schedule` (two), `invite/[inviteToken]`, `(tabs)/training-history`, `records/ResultHistory`, `class-management/ClassHeader`, `gym-settings/ProfileTab`, `class-management/ProgrammingPanel`, `utils/personal-records.ts` (two)
- Test: the existing tests of those files, plus `format-date.test.ts`

**Interfaces:**
- Consumes: `formatDate(value, options, englishTag?)` (Task 5). Each site passes its current tag as `englishTag` (`'en-US'`, `'en-GB'`, or none for the device-default sites).

- [ ] **Step 1: Failing tests:** for `training-history` and `schedule`, render in pt-PT and assert a Portuguese weekday or month; the same render in `en` matches today's text.
- [ ] **Step 2:** Run; expect FAIL on pt-PT only.
- [ ] **Step 3: Implement** the replacement. Keep every `timeZone: 'UTC'` and every gym-timezone path exactly as is.
- [ ] **Step 4:** Full frontend suite and `tsc`; expect PASS with no English assertion changed.
- [ ] **Step 5: Checkpoint.**

### Tasks 8 to 13: Convert the screens

One task per area. Same recipe for each: move every visible string into `t('<area>.<key>')` via `useTranslation()`, add the key to `en.json` with today's exact text and to `pt-PT.json` with a draft Portuguese translation following the Global Constraints, leave gym- and user-authored text alone, and keep `Text` as the only text component. Each task has the same three steps:

- [ ] **Step A: Failing test.** Render one representative screen of the area with `renderWithLocale(…, 'pt-PT')` and assert one Portuguese string and one interpolated string (for example a count or a name). The parity test must stay green.
- [ ] **Step B: Convert** the area's files, then run the full frontend suite and `tsc`. No existing English assertion may change. Fix a failing existing test only if the string it asserts differs from what `en.json` now returns.
- [ ] **Step C: Checkpoint.** Show the diff and the list of new keys for the Portuguese review.

| Task | Area | Files |
|---|---|---|
| 8 | Auth and onboarding | `login`, `register`, `forgot-password`, `reset-password/*`, `invite/[inviteToken]`, `gym-setup`, `no-gym`, `index`, `dev-bootstrap` |
| 9 | Navigation, athlete tabs, profile | `(tabs)/_layout`, `schedule`, `my-bookings`, `training-history`, `records`, `profile`, `ChangePasswordSection`, `DesktopTopNav`, `OwnerSidebar`, `OwnerNavDrawer`, `CoachSidebar`, `GymMenu`, `GymSuspendedBanner`, `NotificationBell` |
| 10 | Classes (athlete and coach) | `class-details`, `coach-classes`, `coach-class-details`, `coach-mark-attendance`, `log-results`, `create-class`, `edit-class`, `components/class-management/*` |
| 11 | Owner screens | `schedule-dashboard`, `members`, `MemberDetailsPanel`, `coaches`, `invites` (adds the invite language `SelectField`, defaulting to the user's locale, sent as `locale`), `announcements`, `gym-settings/*`, `components/gym-settings/*` |
| 12 | Records and notifications | `movements`, `record-detail`, `components/records/*`, `notifications` (renders the server's `title` and `body` as received), `utils/personal-records.ts`, `utils/result-format.ts`, `utils/membership-chip.ts` |
| 13 | Shared leftovers | `components/cleanink/*`, `components/ui/*`, `SafeScreen`, `+not-found`, `modal`, `utils/alert.ts`, any string the sweep below finds |

- [ ] **Step 13.1: Sweep.** Run `grep -rnE ">[A-Z][a-z]+( [a-z]+)*<|\"[A-Z][a-z]+ [a-z]+" frontend/app frontend/components | grep -v "test\|import\|className"` and confirm each remaining hit is gym- or user-authored, a code identifier, or an allow-listed English term.

### Task 14: How to add a language

**Files:**
- Create: `docs/dev/TRANSLATIONS.md`
- Modify: `docs/STATUS.md` (the Where-to-look table), `CLAUDE.md` is **not** edited

- [ ] **Step 1:** Write the short guide: add `frontend/locales/<tag>.json`, the backend dictionaries (`notification-copy.ts` and the three email templates), then one entry in each `ENABLED_LOCALES`; the parity tests tell you what is missing; the pt-PT glossary and the keep-in-English list; the rule that a locale is enabled only when complete.
- [ ] **Step 2:** `bash scripts/check-doc-links.sh` exits 0.
- [ ] **Step 3: Checkpoint.**

### Task 15: Verify, then record

**Files:**
- Modify: `docs/DECISIONS.md` (three entries plus index rows), `docs/STATUS.md`, `docs/log/LOG.md`, `docs/dev/PRE_PROD_CHECKLIST.md` only if an item closes

- [ ] **Step 1: Gates.** Full backend unit and e2e suites, full frontend jest, `tsc` on both, the Playwright journeys in English (`npm run test:e2e` in `frontend`), `bash scripts/check-doc-links.sh`. All green.
- [ ] **Step 2: Live pass in pt-PT** at 1280×832 and 390×844 over every screen, plus a notification and each email (use the log-driver `MAIL_PREVIEW_DIR` recipe) in Portuguese. Also confirm an English account on an English device sees no change.
- [ ] **Step 3: Portuguese review.** Give the user the new `pt-PT.json` and the email and notification text for review; apply their corrections.
- [ ] **Step 4: Record.** `DECISIONS.md`: language is per person not per gym; gym- and user-authored text, including announcements, is not translated; locale `null` means unchosen and the client syncs the device language once. `STATUS.md`: add a Translations row, and put "Remaining six languages (pt-BR, de, es, fr, it, nl)" first in Open as the next piece of work. `LOG.md`: a dated entry of at most three lines with the commit references.
- [ ] **Step 5: Checkpoint.** Show the full diff; commit per group only after the user's go-ahead.

---

## Self-review

- **Spec coverage:** account field and API (1), notifications (2), emails (3, 4), invite picker (4, 11), device mapping and one-time sync (5, 6), picker (6), dates (7), screens and error copy (5, 8 to 13), parity tests (5, 2, 3), terminology and guide (14), decisions and stage 2 (15). The spec's "invitee inherits the invite language" was settled as not built, in Task 4.
- **Types:** `Locale`, `ENABLED_LOCALES`, `resolveLocale` (backend) and `resolveDeviceLocale` (frontend) are named once and used by those names; `renderNotification` and `formatDate` signatures match their consumers.
- **Proportion:** screens are one recipe, not 35 transcripts.
