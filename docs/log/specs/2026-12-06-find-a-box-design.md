> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Find a box: search, then a map (design)

Status: **approved by the owner 2026-12-07**. Approach 1 (two slices) chosen by the owner;
opt-in and off by default chosen by the owner. A project, not a small change.

## Why

Joining a box today needs the box to add your email, but nothing helps a newcomer *find* the box
in the app. The model the owner knows from another app: search for a box by name, see that you have
no access, talk to the box, the owner adds your email, you refresh and the space is there. So
discovery only has to get a person to the right box. The existing invite or add-member flow does
the rest; no "request to join" flow is built.

## Goals

- **Slice 1, search.** A logged-in person can search boxes by name or location text and see a short
  card per result with a line telling them to ask the box to add them.
- **Slice 2, nearby and map.** A person can tap "Use my location", see listed boxes sorted by
  distance, and see them as pins on a map.
- An owner controls whether the box is findable: a switch, **off by default**.

## Non-goals

- A "request to join" flow, or showing any box contact details. The person talks to the box
  outside the app, as they do today.
- Logged-out (public) search. Search needs a login so there is no public endpoint to scrape.
- Reviews, ratings, a marketplace, filtering by class type or plan, opening hours.
- Typing a city to search near it (geocoding the searcher's query). Slice 2 uses device location only.
- PostGIS, native (iOS/Android) maps, address autocomplete in the profile form.

## Anti-goals

- Any box appearing in search without its owner turning the switch on. Existing boxes must not
  appear when this ships.
- A pending-approval or suspended box ever appearing, whatever its switch says.
- Any member, staff or owner data in a search result.

## Constraints

- **Tier 1 scope line.** `docs/product/PRODUCT.md` §6 lists "National gym discovery or
  marketplace" as out of scope. A decision entry in `docs/DECISIONS.md` narrows it before the
  build: opt-in find-a-box search and nearby view are in; marketplace, reviews and national
  discovery stay out. Tier 1 files are not edited, the decision overrides them.
- **Tenant invariant.** This is the one deliberately cross-gym read. It must return a fixed public
  projection of listed, active gyms only, and nothing else about any gym.
- Every user-visible string ships in all eight locales (`docs/dev/TRANSLATIONS.md`).
- Swagger is the contract; frontend types come from `npm run generate:api-types`.
- Design follows `frontend/DESIGN.md` (Clean Ink) and the existing primitives.

## Approaches

1. **Two slices, search first, then map (chosen).** Slice 1 ships with no external provider.
   Slice 2 adds geocoding and the map.
2. Everything at once. Rejected: bigger change and a provider dependency before any value ships.
3. Search only, no coordinates. Rejected: "near" over free-text locations is unreliable and the
   owner asked for a map.

## Decisions

### Slice 1: search

- **`gyms.listed`**: boolean, not null, default `false`. A switch in Settings > Profile
  (`components/gym-settings/ProfileTab`), saved through the existing update-profile command. Owner
  only, like the rest of that tab.
- **Endpoint** `GET /api/gyms/search?q=<text>` (JWT required, no gym guard because there is no
  gym scope on the caller). Returns at most 20 results ordered by name:
  `{ id, name, description, location, logoUrl }`. Nothing else is selected from the row.
- **Eligibility**: `listed = true AND status = 'active'` (and not soft-deleted, if gyms have that).
- **Matching**: `q` trimmed, minimum 2 characters (400 below that), case-insensitive substring on
  `name` or `location`. `%`, `_` and `\` in `q` are escaped so they match literally.
- **Screen** `find-box`: a search field, a result list, an empty state, and on each card the line
  "Ask this box to add you with your email." Reached from the no-gym screen
  (`app/no-gym.tsx`, the landing for a person with no gym) and from the profile tab.
- **Copy** is neutral about access: it does not say the person is blocked, only what to do next.

### Slice 2: nearby and map

- **`gyms.latitude`, `gyms.longitude`**: nullable doubles, no PostGIS.
- **Geocoding** runs server-side, once, when the owner saves a changed `location` and also when
  the switch is turned on while coordinates are null (this is the backfill for existing gyms, so
  no migration job is needed). Provider: **Mapbox**, using its geocoding mode that permits storing
  results. The builder must read Mapbox's current terms and pricing before building; if storing is
  not permitted for our use, stop and come back (fallback: Nominatim at owner-save volume).
- **Geocoder failure never fails a save.** Coordinates stay null, the gym still appears in text
  search, it just has no pin, and the owner sees "We could not place this address on the map."
- **Geocoder behind an interface** with a no-op/fixed driver for dev and tests, like the mail log
  driver. Tests never call Mapbox.
- **Endpoint** `POST /api/gyms/nearby` with body `{ latitude, longitude, radiusKm? }` (JWT
  required). A POST so the searcher's position is not in a URL or an access log. Default radius
  50 km, maximum 200. Returns up to 50 listed, active gyms with coordinates, nearest first, with the
  same projection plus `latitude`, `longitude` and `distanceKm` (one decimal). Distance is
  haversine in SQL after a bounding-box prefilter. The searcher's position is never stored or logged.
- **UI**: a "Use my location" button on `find-box` asks the browser for permission. Denied or
  unavailable falls back to text search with a short message. A list/map toggle shows pins; tapping
  a pin shows that box's card.
- **Map library** is web-only for now (the app ships on web; native comes later). Mapbox GL JS or
  MapLibre GL JS, the builder's call, with the tokens as config: a server secret for geocoding and a
  separate public, URL-restricted token for the map, per environment (local, staging, production).

## Tests that matter

- Search never returns an unlisted, pending or suspended gym, proved by mutation (remove each
  condition, a test goes red).
- The response contains exactly the projection fields, nothing from the gym row beyond them.
- `q` under 2 characters is 400; `%` and `_` match literally; no token is 401.
- A save with a failing geocoder still succeeds with null coordinates.
- Nearby returns nearest first, respects the radius, excludes null-coordinate gyms.
- Frontend: parity test for the new keys, screen tests at both registers (desktop and mobile),
  and a live screenshot review at 1280x832 and 390x844.

## What is left to the builder

Exact field names and DTO class names, migration, the Mapbox request shape, the map library, the
card and map layout within Clean Ink, copy wording in all eight locales (flag for native review),
error copy, and the limit values above if testing shows a better number.

## Owner actions needed before slice 2

Create the Mapbox account and the two tokens (server secret, public URL-restricted), and set them
for staging and, later, production. Slice 1 needs none of this.
