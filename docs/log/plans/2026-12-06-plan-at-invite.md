> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Plan at invite time Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An owner can pick a membership plan when inviting an athlete; accepting the invite activates it.

**Architecture:** Nullable `membershipPlanId` on `invites`; `InviteService.createInvite` validates it (owner-only, active plan of this gym); `acceptInvite` creates the `AthleteMembershipPlanEntity` inside the existing transaction. The shared `CreateInviteModal` shows a plan picker to owners.

**Tech Stack:** NestJS + TypeORM (migration), Expo/React Native Web, jest, Playwright.

**Spec:** `docs/log/specs/2026-12-06-plan-at-invite-design.md`

## Global Constraints

- Tenant scoping: the plan lookup always filters `gymId`.
- Swagger: update `@ApiProperty`/`@ApiResponse` on every touched DTO and endpoint, then `npm run generate:api-types` in `frontend/` (needs a running backend).
- Every new string in all 8 `frontend/locales/*.json` (parity test); `t()` only, Clean Ink primitives, no raw hex.
- Coach invites and `InviteCoachHandler` are untouched.
- Do not commit or push without the owner's go-ahead.

## Review Focus

- A coach sends `membershipPlanId`: 403, no invite row written.
- A plan id from another gym: rejected like a missing plan (tenant isolation).
- Plan archived between invite and accept: athlete joins, no plan row, no error.
- Accept fails midway: no membership and no plan row (one transaction).
- Invite with no `membershipPlanId`: behaves exactly as today.

---

### Task 1: Backend — store, validate, assign

**Files:**
- Modify: `backend/src/domain/invite/entities/invite.entity.ts`, `domain/invite/invite.service.ts`, `domain/invite/invite.errors.ts`, `api/invite/dto/create-invite.dto.ts`, `api/invite/invite.controller.ts`
- Create: `backend/src/migrations/<timestamp>-InvitePlan.ts` (timestamp after `1788688800000`; follow `SocialLoginUniqueIndex` style)
- Test: `backend/src/domain/invite/invite.service.spec.ts`; add an e2e case beside the existing invite e2e spec

**Interfaces:**
- Produces: `CreateInviteDto.membershipPlanId?: string` (`@IsOptional() @IsUUID()`); `InviteEntity.membershipPlanId: string | null`; `createInvite(gymId, createdByUserId, inviteeEmail, role?, locale?, membershipPlanId?)`; error `InvitePlanNotAllowedError` (inviter not owner) and `InvitePlanNotFoundError` (plan missing, archived or other gym), mapped in the controller to 403 and 404.

- [ ] **Step 1: Write failing specs** in `invite.service.spec.ts` (mirror its existing mock setup):
  `persists membershipPlanId for an owner inviting with an active plan of this gym`;
  `rejects with InvitePlanNotAllowedError when the inviter is a coach, and saves nothing`;
  `rejects with InvitePlanNotFoundError for an archived plan`;
  `rejects with InvitePlanNotFoundError for a plan of another gym`;
  `acceptInvite creates an active athlete plan (startedAt now, expiresAt addCycle, autoRoll true) in the same transaction`;
  `acceptInvite joins without a plan row when the plan is now archived`;
  `acceptInvite without a plan is unchanged`.
- [ ] **Step 2:** Run `cd backend && npx jest src/domain/invite/invite.service.spec.ts`. Expected: the new cases FAIL.
- [ ] **Step 3: Implement.** Column + migration (`ALTER TABLE "invites" ADD "membershipPlanId" uuid`, down drops it). In `createInvite`, when `membershipPlanId` is given and role is athlete: inviter must be owner (query `GymStaffEntity` for `{gymId, userId, role:'owner', status:'active'}`), plan must match `{id, gymId, status:'active'}`; else throw the errors above before saving. In `acceptInvite`'s athlete branch, after saving the membership, re-read the plan with `manager.findOne(MembershipPlanEntity, {where:{id, gymId, status:'active'}})` and, if found, save an `AthleteMembershipPlanEntity` copying the field values from `AssignMembershipPlanHandler` (reuse `addCycle`). Controller passes `dto.membershipPlanId` and maps the two errors.
- [ ] **Step 4:** Re-run the spec. Expected: PASS. Then the full backend suite `npx jest` and the e2e (`npm run test:e2e`, see `docs/dev/LOCAL_DEV.md`). Expected: green. Add one e2e case: owner invites with a plan, athlete accepts, `GET` schedule returns 200 not 403.
- [ ] **Step 5:** Mutation check: remove the owner check, confirm the coach spec fails; remove the `gymId` filter, confirm the other-gym spec fails; restore both.
- [ ] **Step 6:** Swagger: describe `membershipPlanId` (owner only, optional, starts when accepted) and the new 403/404 responses.

### Task 2: Frontend — owner picks a plan

**Files:**
- Modify: `frontend/components/CreateInviteModal.tsx`, `frontend/types/api.gen.ts` (regenerate), `frontend/locales/*.json` (8 files)
- Test: `frontend/__tests__/members.test.tsx` and/or a new `create-invite-modal.test.tsx`

**Interfaces:**
- Consumes: `CreateInviteDto.membershipPlanId` from Task 1; `GET /api/gyms/:gymId/configuration/membership-plans` (as `PlansTab` calls it).
- Produces: `CreateInviteModal` gains `canPickPlan?: boolean` (default false). When true it loads the gym's active plans and renders a `SelectField` (`testID="invite-plan-select"`, first option "No plan" selected by default); the chosen id is sent as `membershipPlanId` only when not "No plan".

- [ ] **Step 1: Write failing tests**: owner modal shows the picker with the gym's active plans only; choosing a plan sends `membershipPlanId` in the POST; leaving "No plan" omits the field; `canPickPlan` false shows no picker and never fetches plans.
- [ ] **Step 2:** Run `cd frontend && npx jest __tests__/create-invite-modal.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the picker. Decide `canPickPlan` at each call site from whatever the app already uses to know the caller is the owner (grep AuthContext/GymContext for the role; Members is owner-only so it passes true). Add keys `owner.invites.plan` and `owner.invites.noPlan` to all 8 locales (same placeholders; native-review flag for de, es, fr, it, nl per `docs/dev/TRANSLATIONS.md`).
- [ ] **Step 4:** Run `npx jest`, `npx tsc --noEmit`. Expected: green, 0 errors. Regenerate api types with a backend on :3000.
- [ ] **Step 5:** Playwright (Node 24): update journey 3 (invite, accept, schedule) or add a case where the owner invites with a plan and the athlete lands on a schedule with no `no-plan-notice`. Expected: green.
- [ ] **Step 6:** Live check at 1280×832 and 390×844: modal with the picker, owner and coach views.

### Task 3: Docs

- [ ] `docs/log/LOG.md`: dated entry (≤3 lines, commit refs). `docs/STATUS.md`: delete the "Plan at invite time" Not-built line and mention it in the Accounts row. `docs/DECISIONS.md`: append "A plan chosen at invite time starts when the invite is accepted; only the owner can choose it" and its index row. `docs/product/DATA_MODEL.md`: add the invite's optional plan. Tick any matching `PRE_PROD_CHECKLIST` item. Run `bash scripts/check-doc-links.sh`. Expected: exit 0.
- [ ] Show the diff and wait for the owner's go-ahead to commit.
