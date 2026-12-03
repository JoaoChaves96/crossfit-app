# Translations

How the app is localised and how to add or review a language.

## What exists

- Eight planned locales: `en`, `pt-PT`, `pt-BR`, `de`, `es`, `fr`, `it`, `nl`. Only `en` and `pt-PT` are **enabled**.
- A locale is enabled only when its translation is complete. Everything else is planned, not shipped.
- Missing keys fall back to English.
- Locale is per person: `users.locale` (nullable), set via `PATCH /api/me`. The device language is synced once on first login.
- The server renders notifications and emails in the reader's language; the client renders everything else.

## Add a language

`Locale` is derived from `ENABLED_LOCALES` on each side, so a `Record<Locale, ...>` dictionary with a new key fails `tsc` until the tag is enabled. The build is therefore red between drafting the dictionaries and enabling the tag. Draft everything, enable the tag on both sides in the same change, and only then run the checks.

1. `frontend/locales/<tag>.json`: translate every key of `frontend/locales/en.json`.
2. `frontend/i18n/index.ts`: import the file and add it to `resources`.
3. `backend/src/domain/notification/notification-copy.ts`: add the locale to `DICTIONARY`.
4. `backend/src/infrastructure/mail/templates/invite-email.ts`, `password-reset-email.ts`, `password-changed-email.ts`: add the locale to each `COPY`.
5. `frontend/__tests__/i18n/locales.parity.test.ts`: add the new JSON to the `byLocale` map (line 5). If the test crashes on an undefined entry, this step was skipped.
6. Enable the tag **on both sides in the same change**:
   - `frontend/i18n/locales.ts`: add it to `ENABLED_LOCALES` and write its `LOCALE_LABELS` entry in the language's own name (e.g. "Português (Portugal)"); `SUPPORTED_LOCALES` already lists all eight.
   - `backend/src/infrastructure/i18n/locales.ts`: add it to `ENABLED_LOCALES`.
7. Run the checks below.

## How you know it is complete

Only after step 6.

- Frontend (automated): `frontend/__tests__/i18n/locales.parity.test.ts` checks identical key sets, identical `{{placeholder}}` sets, non-empty values and per-locale plural suffix sets from `Intl.PluralRules`. It is the only automated check for empty values and placeholders.
- Backend (partly manual): `tsc` only proves the locale key exists in each `Record<Locale, ...>`. `DICTIONARY` is `Record<Locale, Partial<Record<Type, Fmt>>>`, so a missing notification type silently falls back to English, and `backend/src/domain/notification/notification-copy.spec.ts` only exercises pt-PT output and the fallback. Types do not catch empty strings or wrong placeholders in the email `COPY` objects. Review by hand: the five notification types (`booking_confirmed`, `waitlist_promoted`, `class_cancelled`, `class_changed`, `class_reminder`) and the three emails (invite, password reset, password changed).

```
cd frontend && npx jest __tests__/i18n
cd backend && npx tsc --noEmit && npx jest src/domain/notification/notification-copy.spec.ts src/infrastructure/mail/templates src/infrastructure/i18n
```

## Never translated

- Text authored by people: gym, plan, class-type, space and user names and text.
- Movement and benchmark names.
- Notifications are rendered in the reader's language at read time. Old rows and announcements keep their stored text.

## pt-PT style and glossary

- European Portuguese, not Brazilian: "Palavra-passe", "Iniciar sessão", "Terminar sessão", "Registar", "Treinador", "Ecrã", "Utilizador". Progress uses the infinitive: "A carregar…".
- Never an article or contraction before a user-typed value: "em {{gymName}}", not "no {{gymName}}".
- Keep in English: WOD, box, RX, Scaled, PR, 1RM to 10RM, AMRAP, EMOM.
- Tone: "tu" in sentences, infinitive/neutral on buttons.

Open for owner review (not decided):

- Gender-neutral wording for "Foste convidado" / "Bem-vindo".
- "Rondas" vs "rounds".
- Girls/Heroes labels.
- "Informação" tab width.

## Gotchas

- Interpolate user-typed values through variables only; the default `skipOnVariables` keeps a value like `$t(...)` literal.
- Plural suffix sets differ by language (pt has `one/many/other`, en `one/other`); the parity test checks per locale.
- Module-level constants must hold keys, not translated strings (they are evaluated before the language is set).
- `formatDate` (`frontend/utils/format-date.ts`) takes the English tag per call site so English output stays identical, and guards invalid dates.
- `frontend/jest-setup.ts` pins tests to English; pin another language inside the test that needs it.
