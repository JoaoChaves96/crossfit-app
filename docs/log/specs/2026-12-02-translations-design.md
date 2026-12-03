> **History, not authority.** This records the reasoning behind a past change. What is true now lives in `docs/STATUS.md` and `docs/product/`.

# Translations (i18n) — design

Status: awaiting approval. Size: project, delivered in two stages.

## Intent

BoxOps launches in Portugal. At the owner's own box most members, and the owners and coaches too, do not read much English. Today every screen, notification and email is English, so the people who run the box cannot use it. This makes the app speak each person's language.

Why now: overall launch readiness, with Portugal first.

## Languages

Eight locales: `en`, `pt-PT`, `pt-BR`, `de`, `es`, `fr`, `it`, `nl`.

- **Stage 1 (this project): `en` and `pt-PT`.** Enough to launch in Portugal. All the machinery is built in this stage.
- **Stage 2 (committed as the very next piece of work):** `pt-BR`, `de`, `es`, `fr`, `it`, `nl`. Translation files plus switching each locale on. No new code. Written up as a short follow-up once stage 1 ships.

A locale is **enabled** when its translation is complete. Only enabled locales appear in the picker and are accepted by the API. Anything untranslated falls back to English, never to a raw key.

## Goals

- Language is **per person**, stored on the account, and follows them across gyms and devices.
- Everything a person reads is in their language: screens, in-app notifications, the three emails, dates and numbers.
- A Portuguese owner can invite a Portuguese athlete and the whole path (email, sign-up, booking, notifications) stays in Portuguese.
- Adding a language later is a data change: a translation file and one line to enable it.

## Non-goals

- User- and gym-authored text is never translated: gym names, class type and plan names, programming, result notes, and **announcements** (an owner writes one in their language and members read it as written).
- Movement and benchmark names (Back Squat, Fran, Murph) stay as they are.
- No right-to-left support, no machine translation at runtime, no translation-management service.
- No language picker on the pre-login screens. They follow the device language.
- Server error text is not translated. It never reaches users; the frontend shows status-derived copy (`frontend/utils/api-client.ts`), and that copy is translated on the frontend.
- No push notification work (still out of MVP scope). The renderer is built so push can reuse it.

## Anti-goals

- No raw translation key ever shown to a user.
- No change in behaviour for users whose device is set to English. (A user with an English account on a Portuguese device flips to Portuguese once, on the first login after the update, and the profile picker is the way back. My call.)
- No second place for a fact: one list of enabled locales per side, one renderer per side.
- Locale must never be a way to touch another user: the setting changes only the caller's own account.

## Constraints from the code (checked 2026-12-02)

- **No i18n exists.** About 35 frontend files hold literal English; about 20 call sites format dates with hardcoded `en-US` / `en-GB` (`toLocaleDateString`, `utils/datetime.ts`).
- **Notifications store finished English sentences** (`title`, `body` in `notifications`, with a `type` and a `data` jsonb). Producers: `notification.listener.ts` (four), `notification-reminder.scheduler.ts`, `post-announcement.handler.ts`. Recipient language is unknown when they are written.
- **Emails are English only** (`infrastructure/mail/templates/`, invite and password reset/changed; the invite date is formatted `en-GB`). The invite goes to someone who may have no account yet.
- `UserEntity` has no locale field. The frontend already has `utils/storage.ts` for device-local settings.
- Existing decisions to keep: expiry dates render in UTC; class times use the gym's timezone. Only the *locale* argument changes, never the timezone logic.
- Existing tests and Playwright journeys assert English text. They must keep passing with English as the default locale.

## Approaches considered

1. **Screens only.** Frontend library, backend stays English. Cheapest, but notifications and emails stay English, so it does not solve the stated problem. Rejected.
2. **Full, all eight languages at once.** Complete but nothing ships until all eight are translated and reviewed. Rejected as the first step.
3. **Same machinery, two stages (chosen).** Build everything once; translate `en` + `pt-PT` first; the rest follows as data.

Sub-decision, how notifications get translated:

- *Render on the frontend from `type` + `data`.* The backend would still need its own dictionary for emails and a future push, so there would be two.
- *Store one copy per language.* Wasteful and wrong when a user changes language.
- ***Render on the backend when the list is read, in the reader's language (chosen).*** One renderer, shared by in-app list, and later push. The response shape does not change. Old rows (and every announcement) keep their stored text.

## Design

**Account.** `users.locale`, nullable. `null` means "not chosen yet". Validated against the enabled list. The user changes it from the profile screen through an authenticated "set my locale" endpoint that can only write the caller's own row. Swagger decorators and generated frontend types updated per the repo rules.

**Choosing and syncing.**
- Logged out: the device language, mapped to an enabled locale (exact match, else same language, else `en`; any `pt` that is not `pt-BR` maps to `pt-PT`; until `pt-BR` is enabled, Brazilian devices get `pt-PT`).
- Register: the client sends the detected locale; the account stores it.
- Existing accounts have `null`. After login the client sends the detected locale once, silently, so the UI and the backend agree. After that the account value wins on every device.

**Frontend.** `i18next` + `react-i18next` + `expo-localization` (my call: the standard Expo pairing; none is installed yet). Translation files live under `frontend/locales/`, one per locale. Plurals and interpolation use the library. All visible strings move into the files, including the status-derived error copy and the Clean Ink primitives' labels. Dates and numbers go through one shared formatter that takes the active locale (`Intl`, no new date library) and replaces the 20 hardcoded call sites. A parity test fails if an enabled locale lacks a key that `en` has.

**Backend.** No library. A small typed dictionary per locale and a `render(type, data, locale)` for notifications, plus the email copy per locale. New notifications carry the data needed to render them (class name, time, and so on) so the sentence can be built at read time in the reader's locale, with class times formatted in the gym's timezone. A row without that data (every pre-existing row, and announcements) returns its stored text unchanged. A parity test mirrors the frontend's.

**Emails.** Password reset and password changed: the user's own locale (`en` if `null`). Invite: the invite form gets a language choice defaulting to the inviter's language; the email is rendered in it. If cheap, the invited person's account inherits it on accept (my call, confirm in the plan).

**Terminology.** CrossFit vocabulary mostly stays in English in Portugal. Proposed to keep as-is: WOD, box, RX, Scaled, PR, 1RM…10RM, AMRAP, EMOM. The pt-PT glossary is reviewed by the owner before launch; a native reader is the quality gate for the Portuguese text, not a test.

## Left to the builder

File layout and key naming, the exact endpoint path and payload, how `data` is shaped per notification type, the migration, and the order screens are converted in. Build in this order: account + client plumbing + picker, then screens by area, then backend notifications, then emails, then the pt-PT review.

## Calls I made (mark for review)

- I draft the pt-PT text; the owner reviews it, with the glossary, before launch. If the owner would rather supply translations, stage 1 is scheduled differently.
- `i18next` + `react-i18next` + `expo-localization` for the frontend; no backend library.
- Read-time rendering of notifications on the backend; old rows and announcements keep stored text.
- Invite language picker defaults to the inviter's language; inheriting it on accept only if cheap.
- Until `pt-BR` is enabled, Brazilian devices get `pt-PT`.

## Decisions to record on approval

- Language is a per-person setting, not per gym.
- Gym- and user-authored text, including announcements, is not translated.
- Locale `null` means unchosen; the client syncs the device language once.

## Verification

`tsc` clean, jest green, backend unit and e2e green, Playwright journeys green in English. A live pass in pt-PT at 1280×832 and 390×844 over every screen, a notification and each email in Portuguese, and a check that an English user sees no difference.
