> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Payment tracking for members (design)

Status: **draft, awaiting the owner's approval.** First of three payment projects (order agreed
2026-12-08): 1. this one, 2. owner billing (BoxOps charges each box), 3. online member payments
(Stripe Connect). A project, not a small change.

## Why

Boxes in Portugal commonly collect fees outside any app (cash, MB WAY, Revolut). The incumbent
(Regybox) ties a member's access to a paid-until date that the owner moves by marking a payment.
BoxOps already has the access half: a plan expiry gates which classes a member sees. It has no
payment half: nothing records that a member paid, nothing lists who is late, and the only way to
move an expiry is the free-form Extend action.

The product owner's reason for the feature is twofold: BoxOps must be easy to adopt next to
Regybox (the pain there is look and feel, not features), and it must work for boxes that never
take payments in the app. The record built here is also the foundation of every later payment
(drop-ins, class packs, online payments), so it is designed to be created by any of them.

## Goals

- An owner records that a member paid, in one tap, and the member's coverage moves on one cycle.
- An owner sees who is overdue and can mark several members paid at once.
- Every payment leaves a record: who, how much, how (method), when, what period it covers, who
  recorded it.
- No change to what a member can see beyond what a coverage change already causes.

## Non-goals

- **Online payments** and anything that moves money through BoxOps (project 3).
- **Invoices, receipts or tax documents.** BoxOps issues none (option 2, decided 2026-12-08);
  the box issues its own. The UI must never present a payment record as a tax document.
- **Drop-ins and class packs** (Trello Backlog: "Drop-ins", "Class packs"). They will create the
  same payment record later.
- **Members reporting "I paid"**, bank-statement import, reminders to members, revenue
  summaries beyond a simple per-month total (each can follow).
- **A grace-period feature.** The existing Extend action covers an owner being lenient.
- **Coaches marking payments.** `PRODUCT.md` has coaches not managing billing: owner only.

## Anti-goals

- Marking paid must never extend a member beyond what was paid for, or twice by accident (a
  double tap or a retried request is one payment, not two).
- A payment record is never silently edited or deleted: a mistake is voided, and the void is
  visible.
- No cross-gym leakage: every read and write is bound to the owner's `gymId`.

## Constraints

- Tenant isolation and role rules in `CLAUDE.md`; owner-only, enforced like the other
  `GymMembersController` actions.
- Plan time arithmetic goes through `domain/athlete-membership-plan/billing-cycle.ts`
  (`addCycle`, UTC calendar, clamped). No second copy of that arithmetic.
- `athlete_membership_plans.expiresAt` is a naive timestamp column; two clocks read it (cycle
  arithmetic on the UTC calendar, expiry-vs-now as instants). Follow `billing-cycle.ts` and its
  spec; do not introduce a third reading.
- Swagger decorators on every new endpoint; frontend types generated, never hand-written.
- All new text in all eight languages; Clean Ink design system and primitives; money shown with
  the locale's currency format.
- Current data model: `MembershipPlan.pricing` is an integer in cents, with no currency field
  ("currency inferred from gym" in `DATA_MODEL.md`, but the gym has none). Boxes are euro-only
  for now; see "Left to the builder".

## Approaches considered

How an owner marks several members paid:

- **A. One at a time only.** Least to build, but 100 taps a month for a large box.
- **B. Select several and mark them paid together.** Chosen. Small step on top of A; one
  payment record per member, same method and date for the batch.
- **C. Members tap "I paid", the owner confirms.** Deferred: adds a member screen, a pending
  state and notifications, and invites false claims.
- **D. Import a bank statement and match by name or reference.** Rejected for now: fuzzy
  matching on money data.

The owner picked B (2026-12-08); C may follow once real use is seen.

## Design

### The payment record

A new tenant-scoped table (working name `membership_payments`), append-only:

| Field | Meaning |
|---|---|
| `id`, `gymId` | identity and tenant |
| `gymMembershipId`, `athleteMembershipPlanId`, `membershipPlanId` | whose payment, for which plan row and plan |
| `amountCents` | what was paid; defaults to the plan's `pricing`, editable |
| `method` | `cash`, `mbway`, `revolut`, `transfer`, `other` |
| `paidAt` | when the member paid (owner may set a past date; not in the future) |
| `periodStart`, `periodEnd` | the coverage the payment bought: the expiry before and after |
| `source` | `manual` now; later `stripe`, `drop_in`, `class_pack` |
| `recordedByUserId`, `createdAt` | who recorded it and when |
| `voidedAt`, `voidedByUserId`, `voidReason` | set only by a void; the row is never deleted |

### Mark paid (single)

`POST /api/gyms/:gymId/members/:membershipId/payments`, owner only. It, in one transaction:

1. loads the member's latest plan row for this gym (tenant-checked);
2. computes the new expiry: if the current expiry is still in the future, **one cycle from that
   expiry** (so the due day stays the due day for an early payer); otherwise **one cycle from the
   payment's `paidAt`, or now** (a lapsed member's cycle starts when they pay);
3. sets the plan row `status = active`, the new `expiresAt`, and `autoRollCount = 0` (the same
   things Extend does), and **turns auto-renew off** (an owner marking payments is confirming
   them; auto-renew would otherwise renew them again for free);
4. inserts the payment record with the old and new expiry as its period.

An unlimited plan (`expiresAt` null) has nothing to move: marking paid records the payment only.
A member with no plan row at all is refused (404), as Extend does: assign a plan first. One
payment moves exactly one cycle; a member who pays several cycles upfront is marked once per
cycle. A member on an **archived** plan can still be marked paid (the archived plan stays in
force for those who hold it), using that plan's own cycle. Voiding does not turn auto-renew back
on.
Idempotent: the request carries a client-generated key; a repeat of the same key returns the
original result and writes nothing.

### Mark several paid

`POST /api/gyms/:gymId/payments/batch`: a list of membership ids plus one method and `paidAt`;
amounts default per plan. All-or-nothing in one transaction, so an owner never has to guess which
half went through. Capped at a sensible batch size (the builder picks it).

### Void

`POST /api/gyms/:gymId/payments/:paymentId/void` with an optional reason. Marks the record
voided and **restores the plan's expiry to the record's `periodStart`**, but only if the plan's
current expiry still equals the record's `periodEnd` (nothing has happened since). If it has
moved on, the void is refused with a clear message and the owner uses Extend. This keeps a void
from silently shortening coverage that a later payment paid for.

### Overdue and due soon

`GET /api/gyms/:gymId/payments/overdue`: members whose latest plan is expired (or whose
`expiresAt` has passed with auto-renew off), with plan name, price, when it expired and the last
payment. A second list, "due soon" (expiring within a window the builder picks, 7 days as a
starting point), lets an owner batch-mark early payers. Ordered by how long overdue. Suspended
gym memberships and disabled coaches do not appear. Paged.

### History

`GET /api/gyms/:gymId/members/:membershipId/payments` (a member's history, for the owner) and a
gym-wide list by month with a total. Voided rows show struck through and are excluded from the
total.

### Screens

Reuses the Members area; no new top-level screen.

```
Members   [All] [Overdue 3] [Due soon 5]

[ ] Ana Silva     Monthly Unlimited   expired 3 Dec   EUR 45   [Mark paid]
[ ] Rui Costa     Monthly Unlimited   expired 3 Dec   EUR 45   [Mark paid]
...
2 selected   Method [MB WAY v]   Date [today]   [Mark 2 paid]
```

Per DESIGN.md: one accent per view (the batch button when something is selected; the per-row
button is `quiet`), no success banner (confirm with quiet meta text), destructive void uses the
`danger` red.

### What the member sees

Nothing new. Their plan note shows the new expiry. They get an in-app notification
"payment recorded, covered until <date>" (builder's call whether it is in v1).

## Left to the builder

- Table and index names, the batch cap, the due-soon window, the exact idempotency mechanism.
- Where the handlers live (follow `commands/gym-configuration/` and its `*.handler.spec.ts`
  pattern) and the Swagger DTOs.
- The currency display (euro) and how to prepare for a gym currency later.
- Tests: mutation-proof tenant isolation (a second gym's owner cannot read or write), double-tap
  idempotency, the expiry arithmetic around month ends, void refusal after a later payment.

## Decisions to record in `DECISIONS.md` when approved

- Payment tracking is manual and owner-only, with an append-only payment record and void.
- Mark paid turns auto-renew off for that member, and new plan assignments default to auto-renew off.
- BoxOps issues no tax documents.

## Decided by the owner (2026-12-08)

- **Auto-renew defaults to off** for every new plan assignment (including a plan attached to an
  invite), so a member is covered only while payments are marked. Auto-renew can still be turned
  on per member. This changes the `DATA_MODEL.md` default (`auto_roll` true); record it in
  `DECISIONS.md` when approved.
- **No "start tracking" migration step.** No real box exists yet, so every real member starts on
  the new default. Existing staging test users get their auto-renew turned off by a one-off
  command when testing.
