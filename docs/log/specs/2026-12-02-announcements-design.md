> **History, not authority.** This records the reasoning behind a past change. What is true now lives in `docs/STATUS.md` and `docs/product/`.

# Announcements (notification-only) — design

Status: awaiting approval. Size: small change (one endpoint, one owner screen, no new table).

## Intent

A gym owner needs to tell every member something in plain text, for example: "Open Box on Friday at noon: there is a bench press class at the same time, so the benches will not be available." Members should see it where they already look for gym news, their in-app notifications.

`PRODUCT.md` §5.2 lists "Post announcements visible to all gym members", but `MVP_SCREENS.md`, `DATA_MODEL.md` and `COMMAND_MODEL.md` deferred it to Phase 2. This pulls it forward in its smallest form. A `DECISIONS.md` entry records that.

## Goals

- Owner writes plain text and sends it; every active member of that gym gets a notification carrying the full text.
- Reuse the notification list members already have. No new member-facing screen.

## Non-goals

- No stored announcement entity or board. The only record of a post is the notifications it created.
- No edit, no delete, no retraction. A correction is a new announcement.
- No title field, rich text, images, links, scheduling, pinning, expiry or targeting by role or plan.
- No push delivery (still out of MVP scope; call the existing push service the way the other producers do, so it works the day push does).
- No coach posting.

## Anti-goals

- Must not leak across gyms: recipients come only from the route's `gymId`.
- Must not reach suspended or inactive members.
- Must not become a way for a non-owner to message a gym.

## Approaches considered

- **A. Notification only (chosen).** One post fans out into one notification per member. Smallest; reuses everything. Cost: no sent history for the owner; a wrong message stays in lists until a correction follows it.
- **B. Announcement record plus notifications.** Adds a table, list and delete endpoints and an owner history screen. Its main benefit was retraction. The owner judged that a follow-up announcement does the same job for members, so the extra weight was not worth it. If a sent history is wanted later it can be added; already-sent notifications would not link to it.
- **C. Board only, no notifications.** Rejected: nothing pings anyone, so a time-sensitive notice is easily missed.

## Design

**Endpoint:** `POST /api/gyms/:gymId/announcements`, body `{ message: string }` (trimmed, 1–1000 chars), response `{ recipientCount: number }`. Guards and `@Role('owner')` as on `GymMembersController`, including `GymStatusGuard`, so a suspended gym cannot post. Command-bus style like the sibling gym-configuration commands.

**Recipients:** active gym memberships of that gym (athletes) plus active coaches of that gym, excluding the author. Suspended and disabled people are excluded. Resolve the exact queries from `gym-membership` and `gym-staff`; both must be filtered by `gymId`.

**Notification:** add type `announcement` to `NotificationEntity`. `title` is the gym name, so a member of two gyms sees where it came from; `body` is the message; `data` is `{}`. Create all rows in one bulk save, not a per-member loop, and call the push service per recipient as the existing listener does.

**Preferences (my call):** announcements ignore `notificationPreferences`. Those four keys are per-feature opt-outs for automated events, and an owner's direct message is not one of them. Revisit if members complain.

**Frontend:** an owner-only screen with a multiline field, a character counter and a Send button. Because nothing can be retracted, Send opens a confirm step stating the recipient count ("Send to 42 members?"). After sending, confirm with quiet meta text, not a green banner (DESIGN.md has no success role). Build it from the `cleanink` primitives, following `components/gym-settings/*Tab` as the exemplar. The notifications list needs a label and icon for the new type. Where owners reach the screen from is the builder's call, following the existing owner navigation.

## Constraints

- Tenant isolation: every recipient query and the notification rows are bound to `gymId`.
- Swagger decorators on the endpoint and DTOs; regenerate frontend types with `npm run generate:api-types`; no hand-written API types.
- The `type` column is a varchar with a TypeScript union; confirm whether a migration is needed or only the union changes.

## Left to the builder

Exact query shape for recipients, DTO naming, the screen's route and entry point, and test layout. Tests should prove: a non-owner gets 403; a second gym's members receive nothing (needs a two-gym fixture); suspended and inactive members are skipped; an empty or 1001-character message is a 400.

## When done

Log line in `docs/log/LOG.md`; edit the "Not built" and "What exists" lines in `docs/STATUS.md`; append the decision to `docs/DECISIONS.md` and its index.
