> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Payment Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An owner records that a member paid (one tap, or several at once), the member's coverage moves one cycle, and every payment leaves a voidable record.

**Architecture:** A new append-only `membership_payments` table and a small domain service that moves a plan's expiry through the existing `billing-cycle.ts` arithmetic. Commands (mark paid, batch, void) and read endpoints follow the existing CQRS handler pattern under `gym-configuration`. The owner Members screen gains Overdue / Due soon filters, row selection, a batch bar and a payment history in the member panel.

**Tech Stack:** NestJS 11 + CQRS + TypeORM (PostgreSQL, hand-written migrations), Jest unit + e2e, Expo / React Native Web, generated OpenAPI types.

**Spec:** `docs/log/specs/2026-12-08-payment-tracking-design.md` (approved 2026-12-08). Read it first.

## Global Constraints

- Every query and mutation is bound to the route `:gymId`, and the caller must be that gym's **owner** (`GymStaffService.isGymOwner`). Cross-gym access is 403.
- Expiry arithmetic only through `backend/src/domain/athlete-membership-plan/billing-cycle.ts` (`addCycle`, UTC calendar, clamped). No second copy.
- `athlete_membership_plans.expiresAt` is a naive timestamp read by two clocks (UTC-calendar arithmetic, instant comparisons). Do not add a third reading.
- Money is integer cents, euro only. No currency column.
- `method` is one of `cash`, `mbway`, `revolut`, `transfer`, `other`. `source` is `manual`.
- BoxOps shows nothing that could be mistaken for an invoice or tax document.
- Swagger decorators on every endpoint and DTO property (`@ApiProperty`; a `T | null` property always gets an explicit `type:`). Frontend types come from `npm run generate:api-types`, never hand-written.
- Every new user-visible string goes into all eight files in `frontend/locales/` with identical keys and `{{placeholders}}` (parity test). Backend notification text, if any, gets all eight locales.
- Frontend follows `frontend/DESIGN.md`: tokens from `constants/design.ts`, primitives from `components/cleanink/`, one accent per view (per-row actions are `quiet`), no success banner, destructive uses `Status.danger`.
- Tests: red-first for the expiry logic and idempotency; mutation proof for tenant isolation (break the check, watch the test fail, restore it); no ceremony for UI glue.
- Commit per logical task, only after the user's go-ahead (repo rule). Commit messages end with the repo's `Co-Authored-By` line.
- Run the full jest suite (`cd backend && npm test`) at every backend gate, not just the new spec.

## Review Focus

Failure modes the spec implies that a user would hit. Each has a test in the owning task.

1. Paying on a month-end due date (31 Jan, 29 Feb) lands on a real date and never skips a month (Task 2).
2. Marking a member paid for a payment dated long ago whose cycle is still in the past: refused, never silently left expired (Task 2).
3. A member on an unlimited plan (`expiresAt` null): payment recorded, expiry untouched (Task 3).
4. Double tap or retry with the same key: one record, one cycle (Task 3).
5. A batch where one member belongs to another gym or has no plan: nothing is written (Task 4).
6. Void after a later payment has moved the expiry: refused, coverage untouched (Task 5).

## File Structure

| File | Responsibility |
|---|---|
| `backend/src/domain/athlete-membership-plan/billing-cycle.ts` (modify) | add `expiryAfterPayment` |
| `backend/src/domain/membership-payment/entities/membership-payment.entity.ts` (create) | the record |
| `backend/src/domain/membership-payment/membership-payment.service.ts` (create) | `markPaid` and `voidPayment` inside a caller's transaction; the only place that moves an expiry for a payment |
| `backend/src/migrations/<ts>-AutoRollDefaultOff.ts`, `<ts>-MembershipPayments.ts` (create) | schema |
| `backend/src/commands/gym-configuration/{mark-membership-paid,mark-memberships-paid,void-payment}.command.ts` + `handlers/` + `dto/` (create) | commands |
| `backend/src/queries/gym-configuration/membership-payments.service.ts` + `dto/` (create) | member history and monthly list |
| `backend/src/api/gym-configuration/gym-payments.controller.ts` (create) | `/api/gyms/:gymId/payments...` |
| `backend/src/api/gym-configuration/gym-members.controller.ts` (modify) | member-scoped POST and GET |
| `backend/test/membership-payments.e2e-spec.ts` (create) | tenant isolation, idempotency, atomic batch, void rules against a real database |
| `frontend/app/members.tsx`, `components/MemberDetailsPanel.tsx` (modify); `components/members/{MarkPaidBar,PaymentHistory,PaymentsMonth}.tsx` (create) | owner UI |

**One call to confirm:** the spec lists an `overdue` and a `due soon` endpoint. The existing `GET /api/gyms/:gymId/members` already returns `membershipStatus` (`expired` / `expiring` within 7 days, derived from the effective expiry, suspended members `inactive`). The plan therefore **filters that list on the client** and adds no overdue endpoint; the 7-day window stays where it already lives. Say if you want the endpoints anyway.

---

### Task 1: New plan assignments default to auto-renew off

**Files:**
- Modify: `backend/src/domain/athlete-membership-plan/entities/athlete-membership-plan.entity.ts` (`autoRoll` default `false`)
- Modify: the four creation sites: `commands/gym-configuration/handlers/assign-membership-plan.handler.ts:90`, `domain/invite/invite.service.ts:373`, `manually-add-member.handler.ts`, `purchase-membership-plan.handler.ts` (set `autoRoll = false` explicitly)
- Create: `backend/src/migrations/1789120800000-AutoRollDefaultOff.ts`
- Test: update the specs that assert `autoRoll: true` on creation (`assign-membership-plan.handler.spec.ts`, the invite plan e2e, `membership-renewal.e2e-spec.ts` fixtures)

**Interfaces:** Produces: every newly created `AthleteMembershipPlanEntity` has `autoRoll === false`. Existing rows are untouched.

- [ ] **Step 1: Write the failing tests.** In `assign-membership-plan.handler.spec.ts`, assert the saved row has `autoRoll: false`. In `invite-plan.e2e-spec.ts`, assert an invited athlete's plan row has `autoRoll = false`. Add the same assertion for manually-add and purchase if a spec exists for them.
- [ ] **Step 2:** `cd backend && npm test -- assign-membership-plan` and the e2e spec. Expected: FAIL (`true` received).
- [ ] **Step 3: Implement.** Entity default `false`; explicit `false` at all four sites (grep `new AthleteMembershipPlanEntity` to be sure none is missed). Migration: `ALTER TABLE "athlete_membership_plans" ALTER COLUMN "autoRoll" SET DEFAULT false` (down: `SET DEFAULT true`); it must not rewrite existing rows.
- [ ] **Step 4:** Fix any other spec or fixture that relied on the old default (renewal e2e seeds `autoRoll` explicitly; check). Run `npm test`, `npm run test:e2e -- membership-renewal invite-plan`, `npm run schema:check`. Expected: all pass, drift check clean.
- [ ] **Step 5: Commit** `feat(backend): new plan assignments default to auto-renew off`.

---

### Task 2: Expiry-after-payment arithmetic

**Files:**
- Modify: `backend/src/domain/athlete-membership-plan/billing-cycle.ts`
- Test: `backend/src/domain/athlete-membership-plan/billing-cycle.spec.ts`

**Interfaces:** Produces:
```ts
export function expiryAfterPayment(
  currentExpiry: Date | null,
  paidAt: Date,
  now: Date,
  billingCycle: BillingCycle,
): { outcome: 'moved'; next: Date } | { outcome: 'unlimited' } | { outcome: 'too_old' };
```
Rule: `null` current expiry gives `unlimited`. A current expiry still after `now` gives `addCycle(currentExpiry)` (due day preserved). Otherwise `addCycle(paidAt)`; if that is not after `now`, `too_old`.

- [ ] **Step 1: Write the failing tests** (one per case, dates relative to a fixed `now`): early payer from expiry 3 Dec paid 1 Dec moves to 3 Jan; lapsed member expired 3 Nov paid 10 Dec moves to 10 Jan; expiry 31 Jan monthly moves to 28 Feb (and 29 in a leap year); annual moves one year; `null` gives `unlimited`; lapsed member with `paidAt` 3 months ago gives `too_old`.
- [ ] **Step 2:** `npm test -- billing-cycle`. Expected: FAIL (not defined).
- [ ] **Step 3: Implement** `expiryAfterPayment` using `addCycle` only.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): expiry arithmetic for a recorded payment`.

---

### Task 3: Payment record and mark paid (single)

**Files:**
- Create: `membership-payment.entity.ts`, `membership-payment.service.ts` (paths above), migration `1789207200000-MembershipPayments.ts`, `mark-membership-paid.command.ts`, handler, `dto/mark-paid-request.dto.ts`, `dto/membership-payment-response.dto.ts`
- Modify: `config/database.config.ts` (register entity), `gym-configuration.module.ts` (provider + `TypeOrmModule.forFeature`), `gym-members.controller.ts` (`POST /:membershipId/payments`)
- Test: `membership-payment.service.spec.ts`, `mark-membership-paid.handler.spec.ts`

**Interfaces:**
- Produces entity `MembershipPaymentEntity` (table `membership_payments`): `id uuid`, `gymId uuid`, `gymMembershipId uuid`, `athleteMembershipPlanId uuid`, `membershipPlanId uuid`, `amountCents integer`, `method` enum above, `paidAt timestamp`, `periodStart timestamp null`, `periodEnd timestamp null`, `source varchar default 'manual'`, `recordedByUserId uuid`, `createdAt`, `idempotencyKey varchar`, `voidedAt timestamp null`, `voidedByUserId uuid null`, `voidReason varchar null`. Unique index `(gymId, idempotencyKey)`; index `(gymMembershipId)` and `(gymId, paidAt)`.
- Produces `MembershipPaymentService.markPaid(manager: EntityManager, input: { gymId; gymMembershipId; recordedByUserId; amountCents?: number; method; paidAt: Date; idempotencyKey: string }): Promise<MembershipPayment>` (returns the existing row unchanged when the key was already used). It throws `NotFoundException` (no membership, or no plan row), `ForbiddenException` (membership of another gym), `BadRequestException` (`paidAt` in the future; `too_old`). Default amount is the plan's `pricing`.
- Produces `MarkMembershipPaidCommand(userId, gymId, gymMembershipId, dto fields)` returning `MembershipPaymentResponseDto`.
- Consumes `expiryAfterPayment` (Task 2), `GymStaffService.isGymOwner`.

- [ ] **Step 1: Write the failing tests.** Service spec: lapsed member gets `status active`, new `expiresAt`, `autoRoll false`, `autoRollCount 0`, and a record with `periodStart`/`periodEnd` equal to old and new expiry; unlimited plan records a payment and leaves `expiresAt` null; the same `idempotencyKey` twice returns the first record and moves the expiry once; future `paidAt` is 400; member with no plan is 404; membership of another gym is 403. Handler spec: non-owner is 403 and nothing is written.
- [ ] **Step 2:** `npm test -- membership-payment mark-membership-paid`. Expected: FAIL.
- [ ] **Step 3: Implement** the entity, hand-written migration (table, indexes, FKs to `gyms` and `gym_memberships`), the service (load latest plan row for the membership like `ExtendMembershipHandler`, call `expiryAfterPayment`, update the plan row and insert the record in the caller's transaction), the handler (owner check, `dataSource.transaction`), the DTOs (`method` enum validated, `idempotencyKey` a UUID, `amountCents` optional integer 0 or more, `paidAt` optional ISO date) and the route.
- [ ] **Step 4:** Run the specs, then `npm run schema:check`. Expected: PASS, no drift.
- [ ] **Step 5: Commit** `feat(backend): record a member payment and move coverage`.

---

### Task 4: Mark several paid (batch)

**Files:**
- Create: `mark-memberships-paid.command.ts`, handler, `dto/mark-memberships-paid-request.dto.ts`, `api/gym-configuration/gym-payments.controller.ts`
- Modify: `gym-configuration.module.ts` (controller + handler)
- Test: `mark-memberships-paid.handler.spec.ts`

**Interfaces:** Produces `POST /api/gyms/:gymId/payments/batch` with body `{ membershipIds: string[] (1 to 200), method, paidAt?, idempotencyKey }`, returning `MembershipPaymentResponseDto[]`. Each member's key is `${idempotencyKey}:${membershipId}`. Consumes `MembershipPaymentService.markPaid` (Task 3).

- [ ] **Step 1: Write the failing tests:** three members all moved with one shared method and date; a membership id from another gym makes the whole batch fail with nothing written; one member without a plan makes the whole batch fail with nothing written; resubmitting the same batch key writes nothing new; 201 ids is 400; non-owner is 403.
- [ ] **Step 2:** `npm test -- mark-memberships-paid`. Expected: FAIL.
- [ ] **Step 3: Implement** the handler as one `dataSource.transaction` calling `markPaid` per id.
- [ ] **Step 4:** Run the spec. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): mark several members paid in one request`.

---

### Task 5: Void a payment

**Files:**
- Create: `void-payment.command.ts`, handler, `dto/void-payment-request.dto.ts`
- Modify: `membership-payment.service.ts` (`voidPayment`), `gym-payments.controller.ts` (`POST /:paymentId/void`), module
- Test: `membership-payment.service.spec.ts` (extend), `void-payment.handler.spec.ts`

**Interfaces:** Produces `MembershipPaymentService.voidPayment(manager, { gymId, paymentId, voidedByUserId, reason?: string }): Promise<MembershipPayment>`. Sets `voidedAt`, `voidedByUserId`, `voidReason`. If the plan row's `expiresAt` still equals the record's `periodEnd`, set it back to `periodStart` and `status` to `active` when that is after now, else `expired`; if it differs, throw `ConflictException` (409) and change nothing. Voiding twice is 409. `autoRoll` is not touched. A record of another gym is 404.

- [ ] **Step 1: Write the failing tests:** void restores expiry and flips status correctly in both directions; void after a later payment moved the expiry is 409 with plan and record untouched; double void is 409; record of another gym is 404; non-owner is 403.
- [ ] **Step 2:** `npm test -- membership-payment void-payment`. Expected: FAIL.
- [ ] **Step 3: Implement** service method, handler, DTO (`reason` optional, max 200 chars), route.
- [ ] **Step 4:** Run the specs. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): void a recorded payment`.

---

### Task 6: Payment history reads

**Files:**
- Create: `queries/gym-configuration/membership-payments.service.ts`, `dto/membership-payment-item.dto.ts`, `dto/gym-payments-month-response.dto.ts`
- Modify: `gym-members.controller.ts` (`GET /:membershipId/payments`), `gym-payments.controller.ts` (`GET /?month=YYYY-MM`), module
- Test: `membership-payments.service.spec.ts`

**Interfaces:** Produces
`getMemberPayments(gymId, membershipId): Promise<MembershipPaymentItemDto[]>` (newest first, voided included, 404 if the membership is not in this gym) and
`getMonth(gymId, month: string): Promise<{ month: string; totalCents: number; payments: MembershipPaymentItemDto[] }>` where the total excludes voided rows and `month` is validated as `YYYY-MM` (regex and a real month, else 400; the month is the gym's own timezone calendar month of `paidAt`). Item fields: id, member name and id, plan name, `amountCents`, `method`, `paidAt`, `periodStart`, `periodEnd`, `voidedAt`, `recordedByName`.

- [ ] **Step 1: Write the failing tests:** history lists voided rows; the month total excludes voided rows; a payment late on 31 Dec in the gym's timezone lands in December; `month=2026-13` is 400; another gym's membership is 404.
- [ ] **Step 2:** `npm test -- membership-payments.service`. Expected: FAIL.
- [ ] **Step 3: Implement** with explicit `gymId` filters, month bounds computed with `domain/shared/zoned-time.ts` as strings into the query (the same trap the schedule date-range work documents).
- [ ] **Step 4:** Run the spec. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): member and monthly payment reads`.

---

### Task 7: End-to-end proof against a real database

**Files:**
- Create: `backend/test/membership-payments.e2e-spec.ts` (follow `test/membership-renewal.e2e-spec.ts` for setup and `test/helpers/jwt.helper.ts` for tokens)

**Interfaces:** Consumes every endpoint from Tasks 3 to 6.

- [ ] **Step 1: Write the tests** with two gyms and their owners: owner of gym B gets 403 on mark paid, batch, void, history and monthly list for gym A (use a fixture where a person belongs to both gyms, since nothing compares the token's `gymId` to the route); double tap with the same key creates one row; a batch with one foreign id writes nothing; void refused after a later payment; mark paid on a lapsed auto-renew-off member makes the schedule visible again for that athlete; the renewal scheduler does not roll a member this flow marked paid (auto-renew off).
- [ ] **Step 2:** `cd backend && npm run test:e2e -- membership-payments`. Expected: PASS (e2e runs only against `crossfit_box_api_e2e`; CI does not run it, so run it here).
- [ ] **Step 3: Mutation proof.** Temporarily remove the owner check in `MarkMembershipPaidHandler` and the gym filter in `voidPayment`; confirm the matching tests fail; restore both.
- [ ] **Step 4:** Full `npm test` and `npm run test:e2e`. Expected: all green.
- [ ] **Step 5: Commit** `test(backend): payment tracking end to end`.

---

### Task 8: Members screen: filters, mark paid, batch

**Files:**
- Modify: `frontend/types/api.gen.ts` (via `npm run generate:api-types` with the backend running), `frontend/app/members.tsx`, `frontend/screen-styles/members.styles.ts`, `frontend/locales/*.json` (all eight)
- Create: `frontend/components/members/MarkPaidBar.tsx`
- Test: `frontend/__tests__/members-payments.test.tsx`

**Interfaces:** Consumes `POST /api/gyms/:gymId/members/:membershipId/payments` and `POST /api/gyms/:gymId/payments/batch` via `createApiClient`. Produces filter chips `All / Overdue (n) / Due soon (n)` (Overdue = `membershipStatus === 'expired'` with a plan, Due soon = `'expiring'`), a quiet per-row "Mark paid" on those rows, row selection, and `MarkPaidBar` (selected count, method `SelectField`, date, primary button "Mark N paid", the screen's one accent). A new idempotency key is generated once per submit attempt and reused on retry of the same attempt.

- [ ] **Step 1: Write the failing test:** with a mocked list, the Overdue chip shows only expired members; tapping a row's Mark paid posts once and refetches; selecting two rows and submitting posts one batch with both ids and the chosen method; the confirmation is quiet meta text, not a banner.
- [ ] **Step 2:** `cd frontend && npx jest members-payments`. Expected: FAIL.
- [ ] **Step 3: Implement** with the existing `FilterChips`, `SelectField`, `Button`, `Text` primitives and tokens only; strings via `t()` with keys in all eight locale files.
- [ ] **Step 4:** `npx tsc --noEmit`, `npx jest` (includes the locale parity test). Expected: clean and green.
- [ ] **Step 5: Commit** `feat(frontend): mark members paid from the Members screen`.

---

### Task 9: Member panel history, void, and the monthly view

**Files:**
- Modify: `frontend/components/MemberDetailsPanel.tsx`, `frontend/app/members.tsx` (fourth chip `Payments`), locales (all eight)
- Create: `frontend/components/members/PaymentHistory.tsx`, `frontend/components/members/PaymentsMonth.tsx`
- Test: `frontend/__tests__/payment-history.test.tsx`

**Interfaces:** Consumes the Task 6 reads and `POST /api/gyms/:gymId/payments/:paymentId/void`. `PaymentHistory` shows a member's payments (voided struck through) with a quiet Void action that asks for confirmation in the destructive style and surfaces a 409 as an inline message pointing to Extend. `PaymentsMonth` shows a month stepper, the total, and the list; nothing in either component is labelled receipt or invoice.

- [ ] **Step 1: Write the failing tests:** history renders voided rows struck through and excludes them from nothing else; Void confirms, posts, and refetches; a 409 shows the Extend hint; the month view totals exclude voided rows and the stepper refetches.
- [ ] **Step 2:** `npx jest payment-history`. Expected: FAIL.
- [ ] **Step 3: Implement** the two components and wire them in.
- [ ] **Step 4:** `npx tsc --noEmit`, `npx jest`. Expected: clean and green.
- [ ] **Step 5: Commit** `feat(frontend): payment history, void and the monthly view`.

---

### Task 10: Live check, docs, decisions

**Files:**
- Modify: `docs/DECISIONS.md` (append and index), `docs/log/LOG.md`, `docs/STATUS.md` (the Payments line under "Not built" and a row under "Members and plans"), `docs/dev/TRANSLATIONS.md` only if its rules changed

- [ ] **Step 1: Live walk.** Dev stack up (`scripts/dev-up.sh`, backend on :3000, web on :8081). As an owner token from `scripts/dev-token.sh`, mark a lapsed seeded member paid, then check in SQL (`crossfit_postgres`, `crossfit_box_dev`) that `expiresAt` moved one cycle, `autoRoll` is false, and one record exists; repeat the call with the same key and confirm nothing changed; void it and confirm the expiry returned. Screenshot the Members screen at 1280x832 and 390x844 (filters, selection bar, panel history).
- [ ] **Step 2: Staging test users.** After a staging deploy, turn auto-renew off for the demo members through the API only (`PATCH /api/gyms/:gymId/members/:membershipId/membership/auto-roll` with `{ "autoRoll": false }`); never psql.
- [ ] **Step 3: Docs.** Append to `DECISIONS.md`: payment tracking is manual, owner-only, append-only with void; Mark paid turns auto-renew off; new assignments default to auto-renew off (supersedes the `DATA_MODEL.md` default); BoxOps issues no tax documents. Add the index rows. One dated three-line `LOG.md` entry with commit refs. Edit the `STATUS.md` lines and re-check the rows you touch against the code. Run `bash scripts/check-doc-links.sh` (exit 0).
- [ ] **Step 4: Trello.** Note the finished work on a card per the board's lifecycle (To Verify with the commit ref).
- [ ] **Step 5: Commit** `docs: log payment tracking and record its decisions`.

---

## Self-review

- **Spec coverage:** record (T3); mark paid and rules (T2, T3); batch (T4); void and its refusal rule (T5); history and monthly list (T6); overdue / due soon (T8, by the confirmed client-side filter); screens (T8, T9); auto-renew default (T1); decisions to record (T10); non-goals untouched. The one deviation (no overdue endpoint) is flagged under File Structure.
- **Types:** `expiryAfterPayment` (T2) is consumed in T3; `markPaid` / `voidPayment` (T3, T5) are consumed by the batch and void handlers; endpoint paths match across T3 to T9.
- **Proportion:** tasks give signatures, test cases and values, not bodies.
