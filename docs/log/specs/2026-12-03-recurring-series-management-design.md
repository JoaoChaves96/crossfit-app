> **History, not authority.** This is the design as agreed on 2026-12-03. What is true now lives in
> `docs/STATUS.md` and `docs/DECISIONS.md`; the code wins if they disagree.

# Recurring series management (B2): design

Status: **draft, awaiting owner approval.** Nothing is built.
Follows B1 (`docs/log/epics/RECURRING_CLASSES_EPIC.md`), which made series create-only.

## Intent

An owner who created a weekly series today has to cancel or change each class by hand, one at a
time. They want to act on "this class and every later one in its series" in one step: cancel a run
(holiday, a coach leaving) or change the coach, space, time, duration or capacity going forward.

## Goals

- Cancel "this and following" from any series class.
- Edit "this and following" from any series class.
- Show that a class belongs to a series, so the owner can find these actions.
- Tell waitlisted athletes when a class is cancelled (booked athletes already are).

## Non-goals

- Editing the series' stored rule (`ClassSeries`) or regenerating classes. The cascade changes
  concrete classes only; the `ClassSeries` row stays as the original rule.
- Adding or extending a series, changing a series' weekdays, or moving the date of a cascade.
- Cancelling or editing a series *before* the anchor class ("all in series").
- Grouped notifications ("8 classes cancelled"). Per-class events are reused; grouping is a
  possible follow-up if it proves noisy.
- A "customised" flag on hand-edited classes (rejected, see Approaches).
- Notifying waitlisted athletes of a *modified* class (only cancellations, as decided).
- Any change to booking, lifecycle states, athlete visibility or results.

## Anti-goals

- Not a failure to skip a class. A series action that changes 11 classes and reports 2 skipped is
  correct; one that silently skips, or fails the whole request for one bad class, is not.
- The single edit and delete of one class must not change behaviour, except the waitlist
  notification noted below.

## Decisions made with the owner

1. **Override the old decision.** `DECISIONS.md` ("Class Recurrence": no series, no bulk edits)
   is superseded by a new appended decision. The old entry is not edited; the index row is marked
   superseded and points to the new one.
2. **Notifications: per class, no grouping** (v1). Waitlisted athletes are notified too.
3. **Edit semantics: patch only what changed ("A").** The cascade applies only the fields the
   owner edited, to each later `published` occurrence. A class hand-edited earlier keeps its
   value for any field the cascade does not touch.
4. **API shape: new routes anchored on a class** (approach 2). Single-class routes stay as they are.
5. **Single edit and delete stay available** on series classes, offered as "just this class" next
   to "this and following".

## Approaches considered

| | Trade-off |
|---|---|
| 1. `scope` param on the existing `PATCH` / `DELETE` | No new routes, but one route returns two response shapes, which muddies Swagger and generated types. Rejected. |
| **2. New anchored routes (chosen)** | Own summary DTOs; existing routes untouched, so no regression risk; the anchor class supplies the "from" date. Two new routes. |
| 3. Routes keyed by `seriesId` + `fromDate` | Same as 2 but forces the owner to supply a date and needs the series exposed first. Rejected. |

Edit semantics: **A (chosen)** patch only changed fields, no new state, but a series-wide change
to a field overrides an earlier one-off value of that same field. **B** remembered hand edits in a
per-class flag and skipped them: safest for owners, but adds a column and a rule that is hard to
explain. Rejected.

## Design

### Which classes a cascade touches

"Following" = the anchor class plus every class with the same `series_id`, in the same gym, not
soft-deleted, whose scheduled date is on or after the anchor's. Always filtered by `gymId` (tenant
invariant), never by `series_id` alone. If the anchor has no `series_id`, respond 400
("Class is not part of a series").

### Routes (owner-only, same guard as the existing class routes)

- `POST /api/gyms/:gymId/classes/:classId/series/cancel-following`
  Response: `{ cancelled: number, skipped: [{ classId, scheduledDate, reason }] }`.
- `PATCH /api/gyms/:gymId/classes/:classId/series/following`
  Body: `classTypeId?`, `coachUserId?`, `spaceId?`, `scheduledTime?`, `capacity?`, `duration?`.
  **No `scheduledDate`**: every occurrence keeps its own date. Response:
  `{ updated: number, skipped: [{ classId, scheduledDate, reason }] }`.
  An empty body is a 400.

Skip reasons are a closed enum, for example `not_published` (in progress, completed, archived),
`capacity_below_booked`, `invalid_time` (the new wall-clock time does not exist on that date in
the gym's timezone, the DST-gap case B1 already skips). Exact names are the builder's.

### Behaviour

- **Reuse, don't duplicate.** Each affected class goes through the same per-class logic as the
  existing `DeleteClassHandler` / `EditClassHandler` (extract a shared method if needed, do not
  copy the rules). That keeps `published`-only, `startsAt` recomputation, `reminderSentAt` reset
  and the `class.modified` rule ("only date, time or space moved") in one place.
- **Validate shared inputs once, up front.** For an edit, the class type, coach (active,
  coach-or-owner) and space are checked against the gym once. A bad one fails the whole request
  (404 / 400), since it would fail for every class.
- **Per-class failures skip and report.** The cascade is not all-or-nothing. A class that is not
  `published`, whose booked count exceeds the new capacity, or whose new time is invalid is
  skipped with its reason. Concurrency and partial-failure atomicity (one transaction versus one
  per class) is left to the builder; the result must always say exactly what changed.
- **Notifications:** unchanged per-class events (`class.cancelled`, `class.modified`), one per
  affected class. A rescheduled time on N classes sends N `class.modified` events, as accepted.

### Waitlist notification (changes existing behaviour)

`ClassCancelledEvent` and the delete handler also carry the class's waitlisted user ids, so they
are told too. The existing copy ("class on date was cancelled") reads correctly for both groups;
the builder confirms the wording in all eight locales and changes it only if it says "your
booking". Because the single delete shares the handler, **waitlisted athletes will now also be
notified when a single class is deleted.** Existing delete tests are updated, not worked around.

### Exposing the series

Add `seriesId` (nullable) to the class detail response (`ClassScheduleItemDto`, used by the edit
and class-management screens) and to the schedule list item if the schedule screen needs a badge.
`@ApiProperty` with explicit `type:` for the nullable field; regenerate `api.gen`.

### Frontend

- `edit-class.tsx` already has Save and Delete. On a class with a `seriesId`, both ask the owner
  to choose **Just this class** or **This and following** before acting. A class with no series
  behaves exactly as today.
- **The edit screen currently sends every field on save.** For "this and following" it must send
  only the fields that differ from the loaded values (and never the date), otherwise "patch only
  what changed" degenerates into overwriting everything. A save that changed only the date
  cannot be a cascade; the choice is not offered or the date is excluded, builder's call.
- After a cascade, show the summary (`cancelled 11, skipped 2` with reasons) as quiet meta text,
  per DESIGN.md (no success banner, one accent). Reuse the existing `create-class` recurring
  summary pattern and `components/cleanink/` primitives.
- A small "series" indicator on a series class in `edit-class`; the schedule list badge is
  optional and left out unless trivial.
- All new strings in all eight locales in the same change (`CLAUDE.md` rule 4, parity test).
  Plural forms per language for the counts.

### Tenant and security invariants

Every query binds `gymId`. The anchor is loaded with `(classId, gymId)`; the follow-on set is
loaded with `(seriesId, gymId)`. Owner-only on both routes. A cross-gym `classId` is a 404, not a
403, matching existing class routes. This needs a mutation-proved test (see below).

## Testing

- **Backend unit, red-first:** following-set selection (anchor, later only, same gym, not deleted,
  not another series); non-series anchor 400; cancel emits one event per class with booked **and**
  waitlisted ids; edit applies only the supplied fields; a class with an earlier hand edit keeps
  its untouched fields; skip reasons for non-published, capacity below booked, DST gap; time
  change recomputes `startsAt` and resets `reminderSentAt`; single delete now notifies waitlisted.
- **Tenant:** mutation-proved spec that a two-gym fixture cannot reach another gym's series.
- **Backend e2e:** cancel and edit through HTTP, including the summary shape and owner-only.
- **Frontend:** the choice prompt, the changed-fields-only payload, the summary, locale parity.
- Live check at desktop 1280x832 and mobile 390x844 before it is called done.
- Full jest suite at every gate, not only the new specs.

## Docs to update when built

New decision appended to `docs/DECISIONS.md` (+ index row, old row marked superseded);
`DATA_MODEL.md` ClassSeries rules (the "B1 is create-only" line) and `COMMAND_MODEL.md`
(`CreateRecurringClassSeries` row, two new commands); `STATUS.md` ("Recurring series
management" moves from Not built to What exists); `LOG.md` entry; Swagger and regenerated types.
`DATA_MODEL.md` and `COMMAND_MODEL.md` are Tier 1: the changes are scope additions made
explicit by this decision.

## Delivery order

1. Expose `seriesId`, the waitlist notification change, cancel "this and following", and the
   frontend choice on delete.
2. Edit "this and following", and the changed-fields-only edit payload.

Each step is its own plan task set and can ship alone.

## Left to the builder

Exact route and DTO names, the skip-reason enum, whether the per-class work shares a service
method or a loop over the existing handlers, transaction boundaries, how the edit screen computes
changed fields, and the copy and translations.
