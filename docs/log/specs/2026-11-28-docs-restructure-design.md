# Docs restructure: three layers, one front door

Status: **proposed, awaiting approval.** Nothing in this document has been done yet.

## Intent

The docs are used for two things: a **log of what was done**, and **context for Claude** at the start of
a session. The owner rarely opens them directly. They have drifted: 79 tracked markdown files in nine
places, two decision logs, four setup guides, several docs that are plainly out of date, and a
1,145-line status diary. Stale text is the worst failure here, because Claude treats a line such as
"New features are not allowed" (`context/CURRENT_PHASE.md`) as a rule.

The goal is that a new session can find the current truth in one hop, the history is kept but
clearly labelled as history, and keeping the docs current costs one or two small edits per piece
of work instead of five or six.

## Goals

- One **front door** (`docs/STATUS.md`) that tells a session what exists, what is open, and where to look.
- One **authoritative layer** for current truth: product spec, domain model, one decision log, dev guides.
- One **log layer** for the record of what was done, append-only and labelled "not authority".
- Nothing of value deleted: history moves, it is not rewritten. Exceptions are listed below.
- A **link-check script** so a move can never silently break a reference.
- A **cheaper sync rule** in `CLAUDE.md`, so the structure does not drift again.

## Non-goals

- No rewriting of specs, epics or plans beyond a one-line banner on moved files.
- No change to any product decision or to the Tier 1 *content* (`PRODUCT`, `DATA_MODEL`, `DECISIONS` text stays verbatim).
- No code behaviour change. The only code edits are doc-path references in comments.
- No change to `frontend/DESIGN.md`, the READMEs next to code, `scripts/README.md` or `.claude/agents/*` content (apart from path references).

## Anti-goals (a failure even if it technically works)

- A tidy structure that has drifted again within a month.
- `STATUS.md` growing into another diary. It states what is true now; the log records what happened.
- A move that breaks references without anyone noticing.

## Constraints

- `CLAUDE.md` says Tier 1 documents are read-only "unless an explicit decision is made". Merging
  `DECISIONS.md` with `DECISION_LOG.md` and moving the specs is that decision; the owner makes it by
  approving this document, and it is recorded in `DECISIONS.md` as its first merged entry.
- 47 markdown files cite other markdown paths; about a dozen source files and two agent files cite
  `docs/DECISIONS.md`, `docs/FRONTEND_WORKFLOW.md`, `epics/*.md` or `context/DECISION_LOG.md` (the last from `ci.yml`).
- Two references are already broken today: `context/GYM_OWNER_EPIC.md` and `epics/INVITE_EPIC.md`.
- The superpowers skills write specs and plans to `docs/superpowers/...` by default; `CLAUDE.md` must
  override that path, because the owner's preferences take precedence over the skills' defaults.
- `git mv` is used for every move so file history is preserved.

## Approaches considered

- **A. Tidy in place.** Cheapest, but epics, plans and specs stay mixed with live docs, and without a rule change it drifts again.
- **B. Three layers (chosen).** Front door, authoritative layer, log. Fixes both problems; costs a one-off move plus link fixes.
- **C. Delete history, rely on git and Trello.** Smallest tree, but contradicts how the docs are used (as a log) and hides the reasoning behind decisions.

The owner chose **B**.

## Target structure

```
CLAUDE.md                  rules + "where to look" table (the instruction layer)
README.md                  short: what BoxOps is, how to run it, link to docs/STATUS.md
docs/
  STATUS.md                the front door, <= 150 lines, "last verified <date>" at the top
  DECISIONS.md             ONE decision log (merged), with an index table at the top
  product/                 PRODUCT, USER_JOURNEYS, MVP_SCREENS, DATA_MODEL, COMMAND_MODEL
  dev/                     LOCAL_DEV, FRONTEND_WORKFLOW, ARCHITECTURE (from ARCHITECTURE_RULES),
                           PRE_PROD_CHECKLIST, PROMPTS
  log/                     LOG.md (append-only), epics/, specs/, plans/, archive/
frontend/DESIGN.md         unchanged (design contract, sits next to the code)
```

`context/`, `epics/`, `explore/` and `docs/superpowers/` stop existing as top-level homes.

## Where every existing file goes

| Today | Action | Destination / reason |
|---|---|---|
| `docs/PRODUCT.md`, `USER_JOURNEYS.md`, `MVP_SCREENS.md`, `DATA_MODEL.md`, `COMMAND_MODEL.md` | move | `docs/product/` (content unchanged) |
| `docs/COMMAND_STATUS.md` | fold, then remove | its checklist becomes a capability table in `STATUS.md`; Phase 4 (platform admin, unbuilt) is kept |
| `docs/DECISIONS.md` + `context/DECISION_LOG.md` | merge | one `docs/DECISIONS.md`, entries verbatim, grouped by area (Product, Auth and security, Infra and staging, Frontend), index table on top with date and active or superseded |
| `docs/LOCAL_DEV.md`, `FRONTEND_WORKFLOW.md` | move | `docs/dev/` |
| `context/ARCHITECTURE_RULES.md` | move and rename | `docs/dev/ARCHITECTURE.md` |
| `context/PRE_PROD_CHECKLIST.md` | move | `docs/dev/PRE_PROD_CHECKLIST.md` |
| `PROMPTS.md` | move and fix | `docs/dev/PROMPTS.md`; remove its reference to the retired `ux-designer` |
| `QUICKSTART.md`, `SETUP_SUMMARY.md` | delete after a diff | superseded by `README.md` plus `LOCAL_DEV.md`; confirm no command is lost first |
| `context/CURRENT_PHASE.md` | delete | its "no new features" rule is out of date and misleading; recoverable from git |
| `context/PRODUCT_INTENT.md` | move | `docs/log/archive/` with a banner (original MVP intent, now superseded) |
| `context/AUTH_INFRASTRUCTURE.md` | move | `docs/log/archive/` (its own header says it is history) |
| `context/PROJECT_STATE.md` | freeze and move | `docs/log/archive/PROJECT_STATE-through-2026-11.md`; `STATUS.md` is written fresh and verified, **not** cut from it |
| `docs/PENCIL_DESIGN_CODE.md` | move | `docs/log/archive/` with a "RETIRED" banner (Pencil is retired, see `DECISIONS.md`) |
| `explore/SCREENS_INVENTORY.md` | move | `docs/log/archive/` |
| `epics/*.md` (29 files) | move | `docs/log/epics/` |
| `docs/superpowers/specs/*`, `plans/*` | move | `docs/log/specs/`, `docs/log/plans/` |
| `backend/src/commands/class/README_REFACTORED.md` | move | `docs/log/archive/` (a refactor changelog, not a README) |
| `.claude/skills/pencil-design/SKILL.md` | **removed** (owner approved) | stale skill for the retired Pencil tool; only file in the skill, nothing referenced it; staged for deletion, recoverable from git |

Every file moved into `archive/` or `epics/` gets one banner line at the top:
`> History. Not authoritative. Current truth: docs/STATUS.md and docs/DECISIONS.md.`

## STATUS.md (the front door)

At most 150 lines, written fresh and checked against the code at the time of writing, with a
`Last verified: <date>` line. Sections: what the product is (three lines); what exists, as a capability
table by area with pointers; what is open (Trello board, pre-production checklist, deferred follow-ups);
a file map ("for X, read Y"); environments (local ports, staging URLs). It never holds history.

## The new sync rule (replaces "Documentation Synchronization (MANDATORY)" in CLAUDE.md)

When a piece of work completes:
1. Add a dated entry to `docs/log/LOG.md`: at most three lines, with commit references.
2. If a capability was added or an open item opened or closed, edit that one line in `docs/STATUS.md`.
3. If a decision was made, append it to `docs/DECISIONS.md` and update its index.
4. Tick `docs/dev/PRE_PROD_CHECKLIST.md` if it applies.

Epics, specs and plans are written only for work big enough to need planning, and live in `docs/log/`.
Finished epics are not edited again. `CLAUDE.md` also gets a "where to look" table (question, file) and
a revised tier list: Tier 1 is `docs/product/*` and `docs/DECISIONS.md`; Tier 2 is `docs/STATUS.md`
(derived, and the code wins if they disagree); Tier 3 is `docs/log/` (history).

## Link integrity

A small script `scripts/check-doc-links.sh` fails on any cited markdown path that does not exist. It
scans markdown, source, config, scripts and workflows (not `node_modules`, `dist` or local
`settings.local.json`) for: paths under `docs/`, `epics/`, `context/`, `explore/`, `frontend/`,
`backend/`, `scripts/`; the root names `PROMPTS.md`, `QUICKSTART.md`, `SETUP_SUMMARY.md`; relative
links (`../epics/X.md`), resolved against the citing file; and bare filenames of any moved document
(for example "see DECISIONS.md"). It runs after each stage and must report zero broken references
(starting from the two already broken). Nothing cites a section anchor today (checked), so anchors
are not checked.

## Memory

`MEMORY.md` (Claude's own notes, outside the repo) gets a first line pointing at `docs/STATUS.md`, and
any note that cites an old path is updated to the new one.

## Staging of the work (one commit per stage, each reviewable and revertable)

1. **Stop the bleeding:** delete the stale and duplicate files; merge the two decision logs; add the link-check script and fix the two broken refs.
2. **Move the history and the specs:** `git mv` into `docs/log/` and `docs/product/` and `docs/dev/`; add banners; fix every path reference, including the paths cited in `CLAUDE.md` and `.claude/agents/*` (path-only edits, so the repo is consistent at this commit); link-check clean; `tsc` and the jest suites still pass.
3. **Front door and rule:** write `STATUS.md` and `LOG.md`; rewrite the *content* of the sync rule, tier list and where-to-look table in `CLAUDE.md`; update `MEMORY.md` and every individual memory note that cites an old path.

Precondition: the working tree is clean before stage 1 starts, so no unrelated change is mixed into a
restructure commit. (Today `ci.yml` carries an uncommitted flyctl pin, and this design document is uncommitted.)

## Decisions I made (marked as my calls)

- `COMMAND_STATUS.md` is folded into `STATUS.md` rather than kept, because a second status file is the same drift problem.
- `PROJECT_STATE.md` is frozen whole, not trimmed, so the log stays complete and `STATUS.md` cannot inherit its staleness.
- The log folder is named `log/` because that is how the owner uses it.
- `CURRENT_PHASE.md` is deleted outright, not archived: archiving a rule that is no longer in force would keep it findable.

## Calls made after the reviewer's questions (my calls, not the owner's)

- **Decision merge rules.** Entries stay verbatim. An entry is tagged *superseded* only if its own title
  or text says so (today: one, "Staging TLS Is Encrypted But Not Yet Authenticated"); I never infer
  it. If two entries overlap or contradict each other, both stay and the conflict is listed in the
  stage 1 commit message for the owner to rule on. Grouping is by area, and the area list may grow
  by one if an entry fits none of the four.
- **Clearing `QUICKSTART.md` and `SETUP_SUMMARY.md` for deletion.** Every shell command in them is
  compared with `README.md` and `docs/LOCAL_DEV.md`. A command that is still valid and missing is
  added to `LOCAL_DEV.md` as one line; the list of what was added goes in the commit message.
- **Already-broken references.** `context/GYM_OWNER_EPIC.md` is repointed to
  `docs/log/epics/GYM_OWNER_EPIC.md`. `epics/INVITE_EPIC.md` was renamed to `INVITE_ONBOARDING_EPIC.md`
  (recorded in my notes), so it is repointed to `docs/log/epics/INVITE_ONBOARDING_EPIC.md`.
- **Phase 4 (platform admin).** `STATUS.md` carries one block naming the four unbuilt commands
  (ApproveGymRegistration, RequestGymInfo, SuspendGym, UnsuspendGym) and pointing at `COMMAND_MODEL.md`
  for their definitions. The full original text stays recoverable from git.
- **Memory.** Stage 3 updates the index and every individual memory note that cites an old path.

## Decided by the owner

- The Pencil skill is removed (done in the working tree, staged, not yet committed).
- The link-check runs in CI "if it is a small thing". It is: a bash script of about forty lines plus one
  small job (`doc-links`: checkout and run the script, around fifteen seconds). My call on the shape:
  it is its own job and is **not** in `deploy`'s `needs`, so a broken doc link turns the run red but
  never blocks a staging deploy.

## Left to the builder

The exact wording of banners, the layout of the decision index table, the format of `LOG.md` entries
(within "at most three lines, with commit references"), and the order of fixes within a stage.
