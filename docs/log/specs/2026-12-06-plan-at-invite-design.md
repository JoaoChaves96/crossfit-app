> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Plan at invite time (design)

Status: **scope approved by the owner 2026-12-06** (optional picker, owner-only). Small change.

## Why

An invited athlete joins with no plan, so the schedule shows "No plan yet" until the owner
opens Members and assigns one. The owner already knows the plan when inviting; asking again
afterwards is a second trip for the same decision.

## Goals

- The owner can pick an active membership plan in the invite form. The athlete who accepts
  joins with that plan active and sees the schedule at once.

## Non-goals

- Coach invites (no plan, unchanged). Coaches inviting an athlete cannot pick a plan.
- Showing the chosen plan in the invite list, changing the plan on a pending invite.
- Requiring a plan: "No plan" stays valid and the "No plan yet" notice still covers it.

## Approaches

1. **Store `planId` on the invite, assign at acceptance (chosen).** Billing starts when the
   athlete joins, and a plan archived in the meantime cannot block joining.
2. Assign the plan when the invite is created. Rejected: there is no membership yet, and the
   cycle would run while the invite sits unopened.
3. Owner assigns after joining (today). Rejected: it is the problem.

## Decisions

- **Owner-only.** Matches the existing rule that only the owner assigns plans. A coach sending
  `membershipPlanId` gets 403; the form hides the picker for coaches.
- **Validated twice.** At creation the plan must exist, be active and belong to the gym (400/404
  style as the assign handler). At acceptance it is re-checked; if it is now archived or gone the
  athlete still joins, with no plan.
- **Starts at acceptance.** `startedAt = now`, `expiresAt = addCycle(startedAt, plan.billingCycle)`,
  `autoRoll = true`, `autoRollCount = 0`: identical to `AssignMembershipPlanHandler`.
- **Same transaction** as the membership insert, so a member never exists half-assigned.
- One nullable column `invites.membershipPlanId` (uuid, no FK: a deleted plan must not break a pending
  invite). Coach invites ignore it.

## Left to the builder

Where the frontend learns the caller is an owner; the picker's exact labels; migration name.
