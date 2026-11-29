# Log

Append-only, newest first: one dated entry per piece of work, at most three lines, with commit
references. Entries are never edited later. For what is true now read `docs/STATUS.md`; for the older
history (up to 2026-11) read `docs/log/archive/PROJECT_STATE-through-2026-11.md`.

## 2026-11-29

- **Two decisions logged:** API docs private in production; the renewal scheduler stays server-local (won't-fix). Both in `docs/DECISIONS.md`.
- **Docs restructure.** Three layers: `docs/STATUS.md` (front door), `docs/product/` + `docs/DECISIONS.md` + `docs/dev/` (current truth), `docs/log/` (this log, epics, specs, plans, archive). One decision log, a link-check script and CI job, a cheaper sync rule in `CLAUDE.md`. `d9c02fa`, `2f351f6`; spec `docs/log/specs/2026-11-28-docs-restructure-design.md`.

## 2026-11-28

- **Per-gym timezone, closed.** A gym has an IANA timezone and a class's start is an instant resolved at write time; both schedulers compare instants. Follow-ups: the athlete schedule picks "today" in the gym's zone (`18a15b7`, live-verified); the renewal scheduler staying server-local was decided won't-fix.
- **Class states enforced by Postgres.** `CK_classes_state` rejects any state outside the lifecycle, declared on the entity and added by migration `ClassStateCheck`. `c7c57dc`.
- **CI recovered.** `ubuntu-latest` became Ubuntu 26.04, where Playwright cannot install Chromium, so every push was red and nothing deployed: pinned to `ubuntu-24.04` (`b5c1b83`). That exposed three raw class inserts missing `startsAt` (e2e seed helper, dev reset, staging seed), fixed in `26ef13f`. Actions moved to their Node 24 versions (`64aa5b4`), flyctl setup pinned (`e0dcdb1`).
- **API docs private in production, scheduled staging smoke check.** `/api-docs` returns 404 unless `API_DOCS_ENABLED=true`; a workflow re-runs the read-only smoke test every 30 minutes (`cecb060`, `d1057cb`).
- **Smaller.** Shared owner sidebar on gym settings (`37d01ad`); web branch of the alert shim covered (`fe20366`); dev reset aborts and rolls back on error (`069093b`); Node 24 pinned and the `.env.local` override trap documented (`5825676`).
