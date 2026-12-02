> **History, not authority.** This records how a past change was planned. What is true now lives in `docs/STATUS.md` and `docs/product/`.

# Announcements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A gym owner sends a plain-text message that lands as a notification for every active member and coach of that gym.

**Architecture:** One owner-only endpoint dispatches a `PostAnnouncementCommand` on the existing command bus. Its handler resolves recipients (active `gym_memberships` plus active coach `gym_staff`, author excluded), then bulk-inserts one `announcement` notification per recipient. No new table. The frontend adds one owner screen and a label for the new type in the existing notifications list.

**Tech Stack:** NestJS + CQRS + TypeORM (backend), Expo / React Native Web + Cleanink primitives (frontend), jest + supertest, `@testing-library/react-native`.

**Spec:** `docs/log/specs/2026-12-02-announcements-design.md`

## Global Constraints

- Every recipient query and every notification row is bound to the route's `gymId`.
- Owner only: `@Role('owner')` plus the guard stack `JwtAuthGuard, GymOwnershipGuard, RolesGuard, GymStatusGuard` (so a suspended gym cannot post).
- Message: plain text, trimmed, 1 to 1000 characters. No title field.
- Notification: `type: 'announcement'`, `title` = the gym's name, `body` = the message, `data` = `{}`.
- Announcements ignore `notificationPreferences`.
- Recipients exclude the author, suspended members (`gym_memberships.status = 'inactive'`) and disabled coaches (`gym_staff.status = 'inactive'`); a user who is both athlete and coach of the gym gets one notification.
- Swagger decorators on the endpoint and DTOs; frontend types come from `npm run generate:api-types` into `@/types/api.gen`, never hand-written.
- Frontend: tokens from `constants/design.ts` and primitives from `components/cleanink/` only. No success role: confirm with quiet meta text, not a green banner. One accent per view.
- Do not commit without the user's go-ahead (CLAUDE.md). Commit steps below are proposed commits to run after that go-ahead.

## Review Focus

- Member of gym B receives nothing when gym A's owner posts (needs a two-gym fixture; nothing compares the JWT `gymId` to the route `:gymId`, so use a real second gym).
- An owner of gym B posting to gym A's route gets 403.
- A person who is both an athlete member and an active coach of the gym gets exactly one notification.
- A gym with no other members: succeeds with `recipientCount: 0` and writes nothing.
- Whitespace-only and 1001-character messages are 400; a 1000-character message is accepted.
- A suspended gym (`GymStatusGuard`) cannot post.

---

### Task 1: Bulk notification creation and the new type

**Files:**
- Modify: `backend/src/domain/notification/entities/notification.entity.ts` (add `'announcement'` to both the `enum` array and the `type` union)
- Modify: `backend/src/domain/notification/notification.service.ts`
- Test: `backend/src/domain/notification/notification.service.spec.ts`

**Interfaces:**
- Produces: `NotificationService.createNotifications(params: CreateNotificationParams[]): Promise<NotificationEntity[]>`. Same fields as `createNotification`; returns `[]` without touching the repository for an empty array. `CreateNotificationParams['type']` now includes `'announcement'`.

- [ ] **Step 1: Write the failing tests** in `notification.service.spec.ts`, matching that file's existing mocking style: `createNotifications creates one row per param with read=false and a fresh uuid each`, `createNotifications([]) returns [] and never calls save`.
- [ ] **Step 2: Run** `cd backend && npx jest src/domain/notification/notification.service.spec.ts`. Expected: the two new tests FAIL (`createNotifications is not a function`).
- [ ] **Step 3: Implement** `createNotifications` with a single `repository.save(array)` call, and add the union member. Check whether the repo has a migrations folder that records enum values for `notifications.type` (`ls backend/src/migrations 2>/dev/null; grep -rn "class_reminder" backend/src --include=*.ts -l`). The column is a plain varchar, so a migration is expected to be unnecessary; if a CHECK constraint exists, add a migration following the newest one's shape.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): bulk notification creation and announcement type`.

### Task 2: PostAnnouncement command and handler

**Files:**
- Create: `backend/src/commands/gym-configuration/post-announcement.command.ts`
- Create: `backend/src/commands/gym-configuration/handlers/post-announcement.handler.ts`
- Create: `backend/src/commands/gym-configuration/dto/post-announcement-response.dto.ts`
- Modify: `backend/src/domain/gym-configuration/gym-configuration.module.ts` (import `NotificationModule`; add `GymEntity` to `TypeOrmModule.forFeature`; add `PostAnnouncementHandler` to providers)
- Test: `backend/src/commands/gym-configuration/handlers/post-announcement.handler.spec.ts`

**Interfaces:**
- Consumes: `NotificationService.createNotifications` and `PushService.sendPushToUser(userId, title, body, data)` (both exported by `NotificationModule`); `GymStaffService.isGymOwner(userId, gymId)`.
- Produces:
  - `PostAnnouncementCommand(userId: string, gymId: string, message: string)`
  - `PostAnnouncementResponseDto { recipientCount: number }`
  - `PostAnnouncementHandler.execute(command): Promise<PostAnnouncementResponseDto>`

- [ ] **Step 1: Write the failing handler spec**, following `set-gym-membership-status.handler.spec.ts`'s mocking style. Test names and key assertions:
  - `rejects a non-owner with ForbiddenException` and never reads recipients.
  - `notifies active members and active coaches of that gym only`: repositories return mixed rows, and `createNotifications` receives exactly the active ones, each with `type: 'announcement'`, `title` equal to the gym name, `body` equal to the message, `data: {}`, `gymId` equal to the command's.
  - `excludes the author`.
  - `de-duplicates a user who is both a member and a coach`.
  - `returns recipientCount 0 and skips createNotifications when nobody else is in the gym`.
  - `a push failure for one recipient does not fail the post`.
  - `throws NotFoundException when the gym does not exist`.
- [ ] **Step 2: Run** `cd backend && npx jest src/commands/gym-configuration/handlers/post-announcement.handler.spec.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the command, response DTO (with `@ApiProperty`) and handler. Read recipient ids from `GymMembershipEntity` (`gymId`, `status: 'active'`) and `GymStaffEntity` (`gymId`, `role: 'coach'`, `status: 'active'`) via `@InjectRepository`; read the gym name from `GymEntity`. Merge into a `Set<string>` minus the author. Push with `Promise.allSettled` after the bulk insert so a bad push token cannot fail the post.
- [ ] **Step 4: Run** the spec. Expected: PASS.
- [ ] **Step 5: Mutation check** (project policy for tenant/security code): temporarily drop the `gymId` filter from the membership query and confirm the cross-gym test fails; restore it.
- [ ] **Step 6: Commit** `feat(backend): PostAnnouncement command and handler`.

### Task 3: HTTP endpoint and end-to-end tests

**Files:**
- Create: `backend/src/api/gym-configuration/announcements.controller.ts`
- Create: `backend/src/api/gym-configuration/dto/post-announcement-request.dto.ts`
- Modify: `backend/src/http/http.module.ts` (register the controller beside `GymMembersController`)
- Test: `backend/test/announcements.e2e-spec.ts`

**Interfaces:**
- Consumes: `PostAnnouncementCommand`, `PostAnnouncementResponseDto` (Task 2).
- Produces: `POST /api/gyms/:gymId/announcements`, body `PostAnnouncementRequestDto { message: string }`, 201 with `PostAnnouncementResponseDto`. The DTO uses `@Transform` to trim, `@IsString`, `@MinLength(1)`, `@MaxLength(1000)`, with `@ApiProperty` carrying the same bounds and an example. The controller uses `@Controller('/api/gyms/:gymId/announcements')`, the same guard stack as `GymMembersController`, `@Role('owner')`, and `@ApiResponse` for 201, 400, 403.

- [ ] **Step 1: Write the failing e2e spec**, modelled on `backend/test/change-coach-status.e2e-spec.ts` (own database via the existing helpers, `generateTestToken`, two gyms). Fixture: gym A with an owner, an active athlete, an inactive athlete, an active coach, a disabled coach, and a user who is both athlete and coach; gym B with an owner and an athlete. Tests:
  - `201 and notifies exactly the active members and coaches of the gym`: asserts `recipientCount` and the `notifications` rows by `userId`, each with `type 'announcement'`, `title` = gym name, `body` = message.
  - `does not notify the author, inactive members, disabled coaches, or the other gym`.
  - `a dual athlete-coach gets one notification`.
  - `403 for an athlete`, `403 for a coach`, `403 for gym B's owner posting to gym A`.
  - `400 for empty, whitespace-only and 1001-character messages; 201 for exactly 1000`.
  - `403 when the gym is suspended` (see `gym-suspension.e2e-spec.ts` for how to suspend).
  - `201 with recipientCount 0 and no rows in a gym with only its owner`.
- [ ] **Step 2: Run** `cd backend && npm run test:e2e -- announcements` (use the script name from `backend/package.json`). Expected: FAIL (404 on the route).
- [ ] **Step 3: Implement** the controller and DTO; register the controller in `http.module.ts`.
- [ ] **Step 4: Run** the e2e spec, then the **full** backend unit and e2e suites (a sibling spec has hidden red before). Expected: all PASS.
- [ ] **Step 5: Verify Swagger** against a running backend at `/api-docs`: the route, body bounds and the 201/400/403 responses appear.
- [ ] **Step 6: Commit** `feat(backend): POST /api/gyms/:gymId/announcements`.

### Task 4: Frontend screen, nav entry and notification label

**Files:**
- Create: `frontend/app/announcements.tsx`
- Create: `frontend/screen-styles/announcements.styles.ts`
- Modify: `frontend/components/OwnerSidebar.tsx` (`OWNER_NAV_ITEMS`: add `{ label: 'Announcements', key: 'announcements', enabled: true, route: '/announcements', icon: 'mail' }` after `invites`)
- Modify: `frontend/context/NotificationsContext.tsx` (add `'announcement'` to `NotificationType`)
- Modify: `frontend/app/notifications.tsx` (`NOTIFICATION_ICONS`: `announcement: 'mail'`)
- Modify: `frontend/__tests__/OwnerSidebar.test.tsx` (expected key list)
- Regenerate: `frontend/types/api.gen.ts` via `cd frontend && npm run generate:api-types` with the backend running
- Test: `frontend/__tests__/AnnouncementsScreen.test.tsx`

**Interfaces:**
- Consumes: `POST /api/gyms/:gymId/announcements` via `createApiClient`, typed from `components['schemas']['PostAnnouncementRequestDto']` and `['PostAnnouncementResponseDto']`; `showConfirm` from `@/utils/alert`; `useGym().currentGymId`.
- Produces: route `/announcements`, owner-only like `app/invites.tsx` (copy its sidebar, drawer, bell and responsive scaffold and its owner-only handling).

- [ ] **Step 1: Write the failing screen test**, following `MemberDetailsPanel.test.tsx` for the api-client mock and pinning the responsive register (jsdom is 750px, so unpinned suites test mobile only). Tests: `Send is disabled for empty or whitespace-only text`; `shows a live character count and blocks input beyond 1000`; `Send opens a confirm and posts only after the owner confirms`; `Cancel in the confirm sends nothing`; `after a successful post the field clears and quiet meta text reports "Sent to N members"`; `a failed post shows the error and keeps the text`. Add the nav expectation to `OwnerSidebar.test.tsx` and a notifications-list test that an `announcement` item renders its title and body.
- [ ] **Step 2: Run** `cd frontend && npx jest __tests__/AnnouncementsScreen.test.tsx __tests__/OwnerSidebar.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the screen: a multiline `TextInput` (restyle per `DESIGN.md`; first check whether a text-field primitive exists in `components/cleanink/` and use it), a `{n}/1000` counter in meta text, and a primary `Button` (the one accent) labelled Send. Send calls `showConfirm` (never `Alert.alert`, a no-op on web) with a message naming the audience. The member count shown in the confirm is not available before posting, so word the confirm as "Send this to every active member and coach of this gym? It can't be taken back." and report the real count after sending. This replaces the spec's "Send to N members?" wording because no endpoint returns the count in advance; note it in the log entry. Use a quiet `Text` for the post-send message.
- [ ] **Step 4: Run** `cd frontend && npx tsc --noEmit && npx jest`. Expected: tsc clean, all green.
- [ ] **Step 5: Live check**: backend on :3000 and web on :8081, owner login (`scripts/dev-token.sh` or a seeded owner, password `password123`), post a message, then log in as an athlete of that gym and confirm it appears in notifications. Screenshot at 1280×832 and 390×844. Mind the stale LAN IP in `frontend/.env.local` if browser login fails.
- [ ] **Step 6: Commit** `feat(frontend): owner announcements screen and notification type`.

### Task 5: Documentation sync

**Files:**
- Modify: `docs/DECISIONS.md` (append the decision under its area and add it to the index table: announcements pulled forward from Phase 2 in notification-only form; owner-only; no edit or delete; ignores notification preferences)
- Modify: `docs/STATUS.md` (add an "Announcements" row to What exists; remove it from Not built; re-check touched rows against the code before updating `Last verified`)
- Modify: `docs/log/LOG.md` (dated entry, at most three lines, with commit refs, newest first; mention the confirm-wording change)
- Modify: `docs/dev/PRE_PROD_CHECKLIST.md` only if an item is closed (none expected)

- [ ] **Step 1: Make the edits above.**
- [ ] **Step 2: Run** `bash scripts/check-doc-links.sh`. Expected: exit 0.
- [ ] **Step 3: Commit** `docs: announcements (decision, status, log)`.
