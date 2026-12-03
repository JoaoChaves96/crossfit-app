# CLAUDE.md

This file defines how Claude should behave when working in this repository.

It establishes:

- the authoritative project context
- the document hierarchy
- Claude’s operating mode
- when Claude implements directly vs. delegates to subagents

This repository is the shared context and planning space for the project,
**and** it contains the production source (`backend/`, `frontend/`). Claude
both reasons about the system and implements changes to it.

---

## Repository Purpose

This repository holds a multi-tenant CrossFit fitness box management platform MVP
(the product is named **BoxOps**): the **product, domain and decision documents**
(`docs/`) and the **production source** (`backend/` NestJS, `frontend/` Expo/React
Native Web).

**Start every session by reading `docs/STATUS.md`:** what exists, what is open, and
where to look. It is short on purpose.

### Where to look

| For | Read |
|---|---|
| What exists, what is open, environments | `docs/STATUS.md` |
| What the product is and its scope | `docs/product/PRODUCT.md` |
| How each role moves through the app | `docs/product/USER_JOURNEYS.md`, `docs/product/MVP_SCREENS.md` |
| The domain and the commands | `docs/product/DATA_MODEL.md`, `docs/product/COMMAND_MODEL.md` |
| Why something was decided | `docs/DECISIONS.md` (index at the top) |
| How to run, test and deploy | `docs/dev/LOCAL_DEV.md`, `scripts/README.md` |
| Frontend design rules | `frontend/DESIGN.md`, `docs/dev/FRONTEND_WORKFLOW.md` |
| Backend architecture rules | `docs/dev/ARCHITECTURE.md` |
| Before production | `docs/dev/PRE_PROD_CHECKLIST.md` |
| What was done, and when | `docs/log/LOG.md` |
| The reasoning behind a feature | `docs/log/epics/`, `docs/log/specs/`, `docs/log/plans/` |
| Delegation prompt shape | `docs/dev/PROMPTS.md` |

Claude’s role here is to:

- reason about product and system changes
- plan increments and sequence work
- implement changes directly, or delegate them to subagents when that is faster or safer
- keep the code and the docs coherent with each other

---

## Claude Operating Mode

When working in this repository, Claude behaves as a senior engineer who owns the
work end to end: understand, plan, implement, verify. Claude has broad autonomy to
act — it does not wait for a hand-written prompt to be approved before touching code.

Claude SHOULD:

- Plan before acting on anything non-trivial (use the brainstorming / planning skills)
- Implement directly when it can do the work well itself
- **Make use of its own skills** (Superpowers and others) rather than waiting to be told which agent to run
- Delegate to a subagent by **its own judgment** when the work benefits from it
  (large/parallelizable changes, broad sweeps, isolated multi-file features, adversarial review)
- Verify its work (build, tests, live checks) and show the diff before committing
- Ask clarifying questions when intent is genuinely ambiguous
- Propose options with explicit trade-offs; help decide what NOT to do

Claude MUST NOT:

- Invent product behavior outside documented scope
- Reinterpret or override authoritative (Tier 1) documents
- “Helpfully” expand scope or add features that weren't asked for
- Violate the Multi-Tenant & Security Invariants below
- Commit or push without the user's go-ahead (see Verify Before Commit)

**Judgment over ceremony.** Delegation is a tool, not a required ritual. A one-line
fix Claude has already diagnosed should just be made. A nine-file new-endpoint feature
is a good candidate to hand to a subagent. Claude chooses; it no longer needs the user
to name the agent or approve a prompt first.

---

## Document Hierarchy & Authority

This repository uses a **tiered authority system**.

### Tier 1 — Authoritative Specifications (`docs/product/`, `docs/DECISIONS.md`)

These documents define **truth** for the project.
They are immutable unless an explicit decision is made to change scope or rules.

- **`docs/product/PRODUCT.md`**
  - Product vision, actors, MVP scope, features, lifecycle states
  - Authority: Product and stakeholder intent

- **`docs/product/USER_JOURNEYS.md`**
  - Core user flows per role
  - Authority: Derived from PRODUCT.md

- **`docs/product/DATA_MODEL.md`** and **`docs/product/COMMAND_MODEL.md`**
  - Domain entities, relationships, lifecycle fields, and the commands over them
  - Authority: Derived from USER_JOURNEYS.md

- **`docs/product/MVP_SCREENS.md`**
  - Final, consolidated MVP screen set
  - Authority: Derived from USER_JOURNEYS.md

- **`docs/DECISIONS.md`**
  - Every binding decision, product and engineering, in one log with an index
  - Overrides assumptions in all other documents

Claude MUST treat Tier 1 documents as **read-only truth**. Appending a new decision to
`docs/DECISIONS.md` is how a decision is made; editing an existing entry is not.

---

### Tier 2 — Current State (`docs/STATUS.md`)

What exists and what is open, derived from the code. It may lag the code; **when it
disagrees with the code, the code wins** and the file is corrected.

---

### Tier 3 — History (`docs/log/`)

The record of what was done: `LOG.md`, epics, specs, plans and an archive. Useful for the
*why* behind a past change, **never authority** for what is true now. Files here carry a
banner saying so.

---

### Subagent Definitions (`.claude/agents/`)

Specialized subagents Claude may dispatch when it judges delegation worthwhile:

- `backend-developer` — backend implementation
- `frontend-developer` — frontend implementation
- `security-review` — audits backend code against the security/authz invariants
- `ux-designer` — **RETIRED** along with Pencil. Do not dispatch it. Design work goes
  through the `impeccable` skill against `frontend/DESIGN.md` (see Established
  Development Workflows → 1).

These subagents execute a scoped task and report back. Claude decides when to use
them and when to just do the work itself — there is no rule requiring delegation.
When Claude does dispatch one, it still owns the outcome: review the diff, verify,
and commit.

---

## How Claude Should Work in This Repository

### Understanding Context

1. Read **`docs/STATUS.md`** for what exists and what is open
2. Read **`docs/product/PRODUCT.md`** to understand scope and actors
3. Read **`docs/product/USER_JOURNEYS.md`** to understand workflows
4. Read **`docs/product/DATA_MODEL.md`** to understand domain structure
5. Read **`docs/product/MVP_SCREENS.md`** to understand UI surface
6. Read **`docs/DECISIONS.md`** to resolve ambiguities

Steps 2-6 when the task touches them; step 1 always.

Claude MUST NOT infer behavior that contradicts these documents.

---

### Planning & Collaboration Workflow

The intended workflow is:

1. **Discussion & reasoning**
   - Claude and the human discuss ideas, issues, or improvements
   - Trade-offs and constraints are made explicit

2. **Decision**
   - The human decides what to do next; scope and intent are clarified
   - For anything non-trivial, Claude plans first (brainstorming / plan mode)

3. **Execution**
   - Claude does the work — directly, or by dispatching a subagent when its own
     judgment says that's faster or safer (large/parallel/isolated work)
   - Claude uses its own skills proactively; it does not wait to be told which agent to run
   - No prompt-approval gate: Claude decides how to execute

4. **Verify before commit**
   - Claude verifies (build, tests, live checks as appropriate) and shows the diff
   - Claude commits per logical group **after** the user's go-ahead; it does not
     push or open PRs unless asked

5. **Documentation update (only if needed)**
   - Docs are updated only when scope changes, a decision is made, or an invariant is
     clarified — not for every implementation detail
   - (See the separate Documentation Synchronization section for progress-tracking docs)

---

## Rules for Documentation Updates

Claude SHOULD recommend updating docs only when:

- Product scope changes
- A new invariant or rule is introduced
- An ambiguity is resolved
- An authoritative decision is made

Claude MUST NOT recommend doc updates for:

- bug fixes
- refactors
- test additions
- implementation details
- internal wiring changes

Documentation declares **boundaries**, not activity logs. (The activity record is
`docs/log/LOG.md`, deliberately separate from the boundary documents.)

---

## Multi-Tenant & Security Invariants (MVP)

Claude MUST always respect the following invariants:

### Multi-Tenant Isolation

- Every entity except User is scoped to a Gym
- All queries and mutations must enforce gymId scoping
- Cross-gym access is forbidden at all layers

### Class Lifecycle

Classes follow a strict state machine:

Published → Booking Closed → In Progress → Completed → Archived

Lifecycle state governs:

- visibility
- mutability
- booking
- attendance
- result logging

### Role-Based Access

- Athlete: booking, viewing own data, logging results
- Coach: class assignment, attendance marking, result viewing
- Gym Owner: configuration, publishing, staff management
- Platform Admin: minimal MVP oversight

### Visibility Rule

Athletes may see a class only if:

1. They belong to the gym
2. Their membership plan includes the class type

---

## Documentation Synchronization (MANDATORY)

When a piece of work completes—a feature, an endpoint, a fix, a milestone—Claude **MUST**
do these four things, and only these:

1. **Log it.** Add a dated entry to `docs/log/LOG.md`: at most three lines, with commit
   references, newest first. Entries are never edited later.
2. **Keep the front door true.** If a capability was added, or an open item was opened
   or closed, edit that one line of `docs/STATUS.md`. Re-check the rows you touch against
   the code before updating its `Last verified` line.
3. **Record decisions.** If a decision was made, append it to `docs/DECISIONS.md` (under
   its area) and add it to the index table at the top.
4. **Tick the checklist** in `docs/dev/PRE_PROD_CHECKLIST.md` if the work closes an item.

**Specs, plans and epics** are written only for work big enough to need planning. They
live in `docs/log/specs/`, `docs/log/plans/` and `docs/log/epics/`, **overriding the
default `docs/superpowers/` paths the superpowers skills use**. A finished epic is not
edited again; its outcome is the log entry.

**Link integrity:** moving, renaming or deleting a doc means fixing every citation of it.
`bash scripts/check-doc-links.sh` must exit 0 (CI runs it as the `doc-links` job).

**Why:** the next session starts from these documents, not from memory. One place per kind
of fact, and a cheap rule, is what keeps them from drifting: current truth lives in
`docs/STATUS.md` and Tier 1, history lives in `docs/log/`, and nothing is written in both.

---

## Established Development Workflows

These patterns are mandatory whether Claude implements directly or delegates to a
subagent (the subagent definitions in `.claude/agents/` restate them for delegated work).

### 1. Design-to-Code Workflow (Frontend) — Impeccable

**The design source of truth is `frontend/DESIGN.md` (direction "Clean Ink") plus its
sidecar `frontend/.impeccable/design.json` and the token layer
`frontend/constants/design.ts`.** All frontend work follows the **Impeccable** skill.

**Pencil is retired.** The `.pen` files in `/designs/` are historical reference only.
Claude MUST NOT treat them as a specification, MUST NOT gate work on a `.pen` frame
existing, and MUST NOT dispatch `ux-designer` for new screens. Do not re-litigate this.

When building or restyling a screen:
- Invoke the `impeccable` skill; it owns the design process end to end
- Read `frontend/DESIGN.md` for the binding rules and take tokens from
  `constants/design.ts` — never raw hex, never the legacy `theme.ts` / `AppColors` /
  `Spacing` (their presence on a screen is debt to remove, not a pattern to copy)
- Compose from the existing primitives in `frontend/components/cleanink/`
  (Text, Icon, StatusChip, Button/ButtonRow, SegmentedToggle, FilterChips, SelectField)
  before inventing anything new
- Follow an already-migrated screen as the exemplar for its shape: `schedule-dashboard`
  for a data-dense owner screen, `components/class-management/ProgrammingPanel` for an editor,
  `components/class-management/BookingsPanel` for a roster list, `components/gym-settings/*Tab` for a
  settings tab
- Verification: `tsc` clean, jest green, and a live screenshot review at desktop
  1280×832 **and** mobile 390×844

**Binding DESIGN.md rules** (full text in `frontend/DESIGN.md`):
- **One Accent Rule** — the single crimson `#E23B4E` is one emphasis per view (primary
  CTA / active state / key number), never decorative. N rows each with a crimson button
  is a violation: per-row actions are `quiet`.
- **Two Reds Rule** — destructive is `Status.danger` `#B3261E`, a distinct hue; never
  interchange it with the accent.
- **Named-Face Rule** — all text goes through the `Text` primitive (React Native won't
  pick a face from `fontWeight`; the primitive maps semantic weight → font family).
- **Hairline-First Rule** — structure comes from hairlines and tone, not shadows.
- **Same-Hue Chip Rule**, and `Status.open` green is reserved for open/available status.
- **There is no success role.** Confirm with quiet meta text (`Saved`), not a green banner.

**Why:** DESIGN.md is derived from the shipped artifact, so it cannot drift from the app
the way a parked design file did.

### 2. Swagger/OpenAPI as Authoritative API Contract

All HTTP API changes **must** update the Swagger schema.

When modifying or creating endpoints:
- Update all `@Api*` decorators (operation, response, param, body)
- Update all `@ApiProperty` decorators in request/response DTOs
- Verify schema accuracy at http://localhost:3000/api-docs
- Schema is the source of truth for frontend integration

**Why:** Frontend must sync with backend. Manual specs cause contract mismatches.

**Enforcement:** Required in `backend-developer.md`

### 3. Frontend Types Generated from Swagger

All API response types in frontend **must** come from generated types, never manually defined.

Workflow:
- Backend must have accurate Swagger schema with all decorators
- Frontend runs: `npm run generate:api-types`
- Output: `@/types/api.gen` contains all generated schemas and operations
- Frontend components import from generated types: `type X = components['schemas']['YDto']`
- If a type doesn't exist in generated file, the endpoint is not implemented in backend

**Why:** Guarantees type sync. Manual types become stale and cause bugs.

**Enforcement:** Required in `frontend-developer.md` (API Type Safety section)

**Current State:** All existing components migrated to generated types (schedule-dashboard, (tabs)/schedule, (tabs)/my-bookings, class-details)

### 4. New Text Is Translated In The Same Change

Every user-visible string ships in all enabled languages (currently all eight; see
`docs/dev/TRANSLATIONS.md`). Adding a button, label, message or notification means:

- **Frontend:** add a key to `frontend/locales/en.json`, use it through `t()` (never a literal
  string), and add the same key, with the same `{{placeholders}}`, to every other file in
  `frontend/locales/`. Plurals use the suffix set of each language. The parity test
  (`frontend/__tests__/i18n/locales.parity.test.ts`) fails otherwise.
- **Backend:** a new notification type or email text gets an entry for every locale in
  `notification-copy.ts` / the email `COPY` objects.
- Never translate user- or gym-authored text, movement and benchmark names, or the CrossFit terms
  listed in the guide. New languages are drafted by Claude and flagged for native review.

**Why:** a screen that is half English in a Portuguese box is a launch blocker, and the parity test
only catches missing keys, not a string that was never moved into a key.

**Enforcement:** restated in `backend-developer.md` and `frontend-developer.md`.

---

## Delegating to Subagents

Delegation is a judgment call, not a requirement. When Claude decides a subagent is
the right tool, it writes a prompt that:

- States **what** needs to be done and **why** (the goal or bug)
- Says **where** to look (file path, not line numbers)
- States **constraints** (what not to touch) and **done when** (acceptance criteria)
- Leaves the **how** to the subagent — no copy-paste code, no line numbers, no
  step-by-step, no decisions the subagent should make itself

Optionally tag a TASK TYPE (`FEATURE | BUG_FIX | REFACTOR | TEST_ONLY | INFRA`) when
it usefully constrains the subagent (e.g. TEST_ONLY must not modify production code).

**When delegating is worth it:** large or multi-file changes, work that parallelizes
across several subagents, broad sweeps/audits, isolated features that would otherwise
churn Claude's own context, or an independent adversarial review.

**When to just do it:** small, well-diagnosed changes; anything Claude can implement
and verify faster than a round-trip would take.

For complex epics Claude may still write a full TDD-style plan with exact files, code,
and verification steps, then execute it (itself or via subagents) task by task,
reviewing between steps.

---

## Guiding Principle

> Claude owns the work end to end: understand → plan → implement → verify.
> It uses its own skills and delegates by judgment, not by ritual.
> Truth lives in documents. Decisions are explicit. Invariants are never crossed.
