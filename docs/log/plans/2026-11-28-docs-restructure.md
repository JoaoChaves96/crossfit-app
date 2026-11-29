# Docs Restructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganise the 79 tracked markdown files into a front door (`docs/STATUS.md`), an authoritative layer, and a log layer, with a CI link-check and a cheaper sync rule in `CLAUDE.md`.

**Architecture:** Three stages, one commit each, each ending with the link-check reporting zero broken references. Files move with `git mv` so history is kept. `docs/STATUS.md` and `docs/log/LOG.md` are written fresh, never cut from the old diary.

**Tech Stack:** bash, git, GitHub Actions. No product code changes; only doc-path references in comments.

**Spec:** `docs/superpowers/specs/2026-11-28-docs-restructure-design.md` (approved). Read it first; the file-by-file table there is the destination map.

## Global Constraints

- Tier 1 *content* (`PRODUCT`, `DATA_MODEL`, `DECISIONS` text) stays verbatim. No decision is edited, reworded or re-ordered within its own entry.
- Every move is `git mv`. Nothing else is deleted except: `context/CURRENT_PHASE.md`, `QUICKSTART.md`, `SETUP_SUMMARY.md`, `docs/COMMAND_STATUS.md` (after folding), and the merged-away `context/DECISION_LOG.md`.
- Banner, exact text, first line of every file moved into `docs/log/archive/` or `docs/log/epics/`: `> History. Not authoritative. Current truth: docs/STATUS.md and docs/DECISIONS.md.` The Pencil doc also gets `> RETIRED: Pencil is no longer used, see DECISIONS.md.`
- `docs/STATUS.md` is at most 150 lines and starts with `Last verified: YYYY-MM-DD`.
- Run Node tooling with Node 24: `export PATH=~/.nvm/versions/node/v24.8.0/bin:$PATH` (or `nvm use`; `.nvmrc` is 24).
- **Never commit or push without the owner's go-ahead.** Each stage ends with a gate: show `git diff --stat` and wait.
- Scratch files go in the session scratchpad, not the repo.

## Review Focus

- A moved doc cited under a spelling the script does not match (relative link, bare filename, `context/` or `epics/` prefix) so a stale reference survives a "clean" check.
- The decision merge dropping or duplicating text, or tagging a live rule *superseded* when its own text does not say so.
- Individual memory notes still citing old paths after stage 3.
- A doc-path edit in a source comment breaking `tsc` or a test.
- The superpowers skills recreating `docs/superpowers/` on their next use because `CLAUDE.md` does not override the default path.

---

## Stage 1: Stop the bleeding

### Task 1: The link-check script

**Files:**
- Create: `scripts/check-doc-links.sh`, `scripts/check-doc-links.test.sh`, `scripts/doc-links.ignore`

**Interfaces:**
- Produces: `scripts/check-doc-links.sh [repo-root]`. Scans only `git ls-files` (so `node_modules` and untracked local settings are excluded). Exit 0 if clean; otherwise exit 1 and print one line per problem: `BROKEN <path> (cited in <file>:<line>)`. `scripts/doc-links.ignore` holds exact paths to skip, one per line, each with a `# reason` comment.
- What it checks, in every tracked file outside `docs/log/`: (a) any `docs/|epics/|context/|explore/|frontend/|backend/|scripts/` path ending `.md`; (b) relative links `](…md)` resolved against the citing file; (c) bare tokens `NAME.md` (upper-case, digits, underscore) that match no tracked file's basename. Inside `docs/log/` it checks only (a) for the prefixes `docs/ epics/ context/ explore/` (history may mention deleted files by name; it must not point into the doc tree wrongly).

- [ ] **Step 1: Write `check-doc-links.test.sh`.** It builds a temp git repo with: a good path citation, a broken path citation, a good and a broken relative link, a bare filename that exists, a bare filename that does not, and a broken path inside `docs/log/` and a missing bare name inside `docs/log/`. Assertions: exit status 1; output contains exactly `BROKEN docs/missing.md (cited in README.md:3)` for the path case, the matching lines for the relative and bare cases, the `docs/log/` path case, and **no** line for the `docs/log/` bare-name case; a second fixture with only good links exits 0.
- [ ] **Step 2: Run it, expect FAIL** (script does not exist): `bash scripts/check-doc-links.test.sh`.
- [ ] **Step 3: Implement `check-doc-links.sh`** per the interface above. Use `git ls-files` plus `grep -n -oE`; no dependencies beyond bash, git and grep.
- [ ] **Step 4: Run the test, expect PASS.**
- [ ] **Step 5: Mutation proof.** Comment out the bare-filename check, run the test, expect it to FAIL; restore. Repeat for the relative-link check.
- [ ] **Step 6: Baseline on the real repo:** `bash scripts/check-doc-links.sh`. Expected: the two known `BROKEN` lines (`context/GYM_OWNER_EPIC.md`, `epics/INVITE_EPIC.md`). Anything else is either a real stale reference (fix it) or a false positive (add to `doc-links.ignore` with a reason). Record the list in the stage 1 commit message.

### Task 2: Delete the stale and duplicate setup docs

**Files:**
- Delete: `context/CURRENT_PHASE.md`, `QUICKSTART.md`, `SETUP_SUMMARY.md`
- Modify: `README.md` (cites the two setup docs), `docs/LOCAL_DEV.md` (only if a command is added)

- [ ] **Step 1: Command diff.** Extract every fenced shell command from `QUICKSTART.md` and `SETUP_SUMMARY.md`; for each, check it appears (modulo whitespace) in `README.md` or `docs/LOCAL_DEV.md`. For each command that is still valid and missing, add one line to `docs/LOCAL_DEV.md` where it belongs. A command that is no longer valid (old names, removed scripts) is dropped. List additions and drops in the commit message.
- [ ] **Step 2:** `git rm` the three files. Repoint `README.md` links to `docs/LOCAL_DEV.md`.
- [ ] **Step 3:** `bash scripts/check-doc-links.sh`; expect only the two known broken lines.

### Task 3: Merge the two decision logs

**Files:**
- Modify: `docs/DECISIONS.md`
- Delete: `context/DECISION_LOG.md` (after the check passes)

**Interfaces:**
- Produces: one `docs/DECISIONS.md` = existing preamble + an **index table** (columns: Decision, Area, Date, Status = `active` or `superseded`) + entries grouped under four area headings in this order: **Product and domain**, **Auth and security**, **Infrastructure and staging**, **Frontend and design**. Entry text is copied verbatim, heading line included. Status is `superseded` only for entries whose own title or text says so (today: "Staging TLS Is Encrypted But Not Yet Authenticated"). Date is taken from the entry title when present, otherwise `-`.
- Area assignment: every `DECISIONS.md` entry is **Product and domain** except "Impeccable Is the Design Source of Truth (Pencil Retired)" (**Frontend and design**) and "Schema Changes Travel With A Migration" (**Infrastructure and staging**). From `DECISION_LOG.md`: **Auth and security** = "Auth Model", "Security Audit Results", the two password-reset entries, "A Wrong Current Password Is 400", "The 'Your Password Was Changed' Email Carries No Link", "Reset Tokens Are Stored Hashed"; **Product and domain** = "Booking State", "Cancel Booking", "Alerts", "Next Feature Phase: Minimal Gym Owner", "The Product Is Named BoxOps"; **Infrastructure and staging** = all `Staging…`, Neon, `api.boxops.dev`, `node_modules`, post-deploy smoke, Resend and invite-delivery entries. An entry fitting none gets a fifth area named by the builder.

- [ ] **Step 1: Write a one-off merge script in the scratchpad** (not committed) that slices both files on `^## ` headings and reassembles them per the interface.
- [ ] **Step 2: Verify nothing was lost or duplicated.** Every `^## ` heading from both originals appears exactly once in the result; and `comm -23 <(sort -u originals) <(sort -u merged)` is empty except for the lines that were genuinely rewritten (index table, area headings, the old preambles).
- [ ] **Step 3: Contradictions.** Read the index; any two entries covering the same topic with different answers stay as they are and are listed in the commit message for the owner to rule on.
- [ ] **Step 4:** `git rm context/DECISION_LOG.md`. Repoint citations of it (`.github/workflows/ci.yml` comment, markdown files) to `docs/DECISIONS.md`.

### Task 4: Fix the broken references and close stage 1

- [ ] **Step 1:** Repoint `context/GYM_OWNER_EPIC.md` to `epics/GYM_OWNER_EPIC.md`, and `epics/INVITE_EPIC.md` to `epics/INVITE_ONBOARDING_EPIC.md` (the files have not moved yet in this stage).
- [ ] **Step 2:** `bash scripts/check-doc-links.sh` exits 0.
- [ ] **Step 3: Gate.** Show `git status` and `git diff --stat`. Wait for the owner's go-ahead, then commit: `docs: stage 1, delete stale docs, merge the decision logs, add the link-check`. Include the Pencil-skill deletion that is already staged, and `git add` the spec and this plan (both are untracked today, and Task 5 cannot `git mv` an untracked file).

---

## Stage 2: Move the history, specs and guides

### Task 5: Move the files

**Files:** see the table in the spec. Create `docs/product/`, `docs/dev/`, `docs/log/{epics,specs,plans,archive}/`.

- [ ] **Step 1: Read the rest of this plan first.** This file itself is moved in Step 4.
- [ ] **Step 2: `git mv`** in this order, one command per line: the five product docs to `docs/product/`; `docs/LOCAL_DEV.md`, `docs/FRONTEND_WORKFLOW.md`, `PROMPTS.md` to `docs/dev/`; `context/ARCHITECTURE_RULES.md` to `docs/dev/ARCHITECTURE.md`; `context/PRE_PROD_CHECKLIST.md` to `docs/dev/`; `epics/*.md` to `docs/log/epics/`; `context/PRODUCT_INTENT.md`, `context/AUTH_INFRASTRUCTURE.md`, `docs/PENCIL_DESIGN_CODE.md`, `explore/SCREENS_INVENTORY.md`, `backend/src/commands/class/README_REFACTORED.md` to `docs/log/archive/`; `context/PROJECT_STATE.md` to `docs/log/archive/PROJECT_STATE-through-2026-11.md`.
- [ ] **Step 3: Fold `docs/COMMAND_STATUS.md`** into a capability table (done in Task 8), then `git rm` it. Until Task 8 it stays; do not remove it in this stage.
- [ ] **Step 4: Last, move the spec and plan:** `docs/superpowers/specs/*` to `docs/log/specs/`, `docs/superpowers/plans/*` to `docs/log/plans/`. Remove the now-empty `docs/superpowers/`, `context/`, `epics/`, `explore/`.
- [ ] **Step 5: Banners.** Insert the exact banner as the first line of every file now in `docs/log/archive/` and `docs/log/epics/`, and the RETIRED line on the Pencil doc. Do not touch any other line.

### Task 6: Rewrite every reference

**Interfaces:**
- Consumes: the move map from Task 5. Rewrite rules, old to new: `docs/<product doc>` to `docs/product/<doc>`; `docs/LOCAL_DEV.md` and `docs/FRONTEND_WORKFLOW.md` to `docs/dev/`; `epics/` to `docs/log/epics/`; `docs/superpowers/specs` to `docs/log/specs`; `docs/superpowers/plans` to `docs/log/plans`; `context/PRE_PROD_CHECKLIST.md` to `docs/dev/PRE_PROD_CHECKLIST.md`; `context/PROJECT_STATE.md` to `docs/STATUS.md` when the citing text means "current state", otherwise to the archive file; `PROMPTS.md` to `docs/dev/PROMPTS.md`.

- [ ] **Step 1:** Run the link-check to get the list; fix every file it names, including `CLAUDE.md` and `.claude/agents/*` (path-only edits; their content is rewritten in Task 9), `scripts/validate-setup.sh`, `.github/workflows/ci.yml`, and the source comments (about a dozen files).
- [ ] **Step 2:** `bash scripts/check-doc-links.sh` exits 0.
- [ ] **Step 3: Code still builds.** Backend: `npx tsc --noEmit` and `npx jest`; frontend: `npx tsc --noEmit` and `npx jest`. All pass (comment-only edits).
- [ ] **Step 4:** Remove the reference to the retired `ux-designer` from `docs/dev/PROMPTS.md`.

### Task 7: The CI job and the stage 2 gate

**Files:** Modify `.github/workflows/ci.yml`

- [ ] **Step 1:** Add a job `doc-links`: `runs-on: ubuntu-24.04`, `timeout-minutes: 5`, steps `actions/checkout@v7` then `bash scripts/check-doc-links.sh`. Do **not** add it to `deploy`'s `needs`. Validate the YAML parses.
- [ ] **Step 2: Gate.** Show `git diff --stat`. On the owner's go-ahead, commit: `docs: stage 2, move specs, history and guides into the three-layer layout`. Push only if asked; the CI run is the proof that `doc-links` passes and nothing else broke.

---

## Stage 3: Front door and rule

### Task 8: STATUS.md and LOG.md

**Files:** Create `docs/STATUS.md`, `docs/log/LOG.md`; delete `docs/COMMAND_STATUS.md`.

- [ ] **Step 1: Write `docs/STATUS.md`** (at most 150 lines, `Last verified:` first line) with these sections: what the product is; capability table by area built from the old `COMMAND_STATUS.md` plus the archived project state, each row naming where it lives in the code; **Not built**: the four platform-admin commands (ApproveGymRegistration, RequestGymInfo, SuspendGym, UnsuspendGym) pointing at `docs/product/COMMAND_MODEL.md`; what is open (Trello board `https://trello.com/b/Za3LFnL0`, the unchecked items in `docs/dev/PRE_PROD_CHECKLIST.md`, Recurring Class Series B2); a file map "for X read Y"; environments (local ports; staging `https://app.boxops.dev` and `https://api.boxops.dev`, whose API docs are private). Verify every capability row by locating its controller or screen with grep before writing it.
- [ ] **Step 2: Check:** `wc -l docs/STATUS.md` is 150 or fewer; `bash scripts/check-doc-links.sh` exits 0.
- [ ] **Step 3: Write `docs/log/LOG.md`:** newest first, each entry at most three lines with commit references, no entry edited later. First entries: this restructure, then a summary of 2026-11-28's work (timezone follow-ups, CI runner pin and `startsAt` seed fixes, private API docs, scheduled smoke check, dev-reset hardening, Actions bumps) using the commits in `git log`.
- [ ] **Step 4:** `git rm docs/COMMAND_STATUS.md`.

### Task 9: CLAUDE.md

**Files:** Modify `CLAUDE.md`

- [ ] **Step 1:** Replace the "Document Hierarchy & Authority" tiers with: Tier 1 `docs/product/*` and `docs/DECISIONS.md` (read-only truth); Tier 2 `docs/STATUS.md` (derived; the code wins if they disagree); Tier 3 `docs/log/` (history, never authority). Drop the `explore/` tier.
- [ ] **Step 2:** Add a **Where to look** table directly after the repository purpose: what exists or is open → `docs/STATUS.md`; what the product is → `docs/product/PRODUCT.md`; why something was decided → `docs/DECISIONS.md`; how to run it → `docs/dev/LOCAL_DEV.md`; design rules → `frontend/DESIGN.md`; what was done and when → `docs/log/LOG.md`; open work → Trello. Say a session starts by reading `docs/STATUS.md`.
- [ ] **Step 3:** Replace "Documentation Synchronization (MANDATORY)" with the four-step rule from the spec (log entry; STATUS line; decision to `DECISIONS.md`; tick the pre-production checklist), plus: specs, plans and epics are written only for work big enough to need planning, and live in `docs/log/specs/`, `docs/log/plans/`, `docs/log/epics/`, **overriding the superpowers skills' default `docs/superpowers/` paths**; finished epics are not edited again.
- [ ] **Step 4:** Remove stale mentions (the `ux-designer` tier entry is already marked retired; leave it). `bash scripts/check-doc-links.sh` exits 0, and `grep -n "docs/log/specs" CLAUDE.md` finds the path override (Review Focus item 5), while `grep -n "docs/superpowers" CLAUDE.md` finds only that override's mention of the old default.

### Task 10: Memory

**Files:** `~/.claude/projects/-Users-joao-chaves-Documents-crossfit-app/memory/*.md`

- [ ] **Step 1:** Add as the first line of `MEMORY.md`: a pointer to `docs/STATUS.md` as the start-of-session read.
- [ ] **Step 2:** `grep -l -E "(epics|context|explore)/|docs/(PRODUCT|DATA_MODEL|COMMAND|USER_J|MVP_S|LOCAL_DEV|FRONTEND_W|superpowers)|PROMPTS.md|DECISION_LOG|PROJECT_STATE"` over the memory directory; update each hit to the new path using the Task 6 rules. Leave `archive/` memory notes alone.
- [ ] **Step 3:** The same grep over the directory returns no live note with an old path.

### Task 11: Close stage 3

- [ ] **Step 1:** `bash scripts/check-doc-links.sh` exits 0 and `scripts/check-doc-links.test.sh` passes.
- [ ] **Step 2: Gate.** Show `git diff --stat`. On the owner's go-ahead, commit: `docs: stage 3, add the status front door, the log and the cheaper sync rule`. Push only if asked, then confirm CI is green including `doc-links`.
