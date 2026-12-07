> History, not authority. Current truth lives in `docs/STATUS.md` and `docs/DECISIONS.md`.

# Find a Box, Slice 2 (Nearby and Map) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person can tap "Use my location", see listed boxes nearest first, and see them as pins on a map.

**Architecture:** Gyms get nullable `latitude`/`longitude`. A `Geocoder` interface (Mapbox driver, plus an off/fixed driver for dev and tests, like the mail log driver) runs server-side when a listed gym's address is saved. `POST /api/gyms/nearby` returns listed, active gyms with coordinates, nearest first. The `find-box` screen gains a location button, a distance on each row, and a list/map toggle; the map is web-only Mapbox GL JS loaded on the client.

**Tech Stack:** NestJS + TypeORM + PostgreSQL, Mapbox Geocoding v6 (permanent) and Mapbox GL JS, Expo / React Native Web (static web export), i18next (8 locales).

**Spec:** `docs/log/specs/2026-12-06-find-a-box-design.md` (Slice 2). Decision: "A Box Is Findable Only When Its Owner Lists It".

## Facts checked against Mapbox's docs (2026-12-07)

- Storing geocoding results needs `permanent=true`, which needs a **credit card on file**. It is billed **$5.00 per 1,000 requests with no free allowance** (temporary geocoding has 100k free but may not be stored). At owner-save volume this is cents per month.
- Geocoding results may only be used **together with a Mapbox map**, and the permanent tier is for the business's own use, not redistribution. Our use (store a box's own pin, show it on a Mapbox map in our app) fits; the map must therefore be Mapbox, not another tile source.
- Mapbox GL JS web map loads: 50,000 per month free, then $5.00 per 1,000.
- Forward geocoding v6: `GET https://api.mapbox.com/search/geocode/v6/forward?q=&permanent=true&limit=1&access_token=`; coordinates come back `[longitude, latitude]`.

## Global Constraints

- Coordinates: `latitude`, `longitude` nullable `double precision`, no PostGIS. Migration alters `gyms` only; existing rows stay null (backfilled lazily, see Task 2).
- Geocoder failure, timeout, no match or no token **never fails a save**. Coordinates stay null; the gym still appears in text search.
- Tests never call Mapbox. The driver is chosen by `createGeocoder(env)`; specs override the provider with a fake.
- `POST /api/gyms/nearby`: JWT required, no gym guard. Body `{ latitude, longitude, radiusKm? }`; latitude in [-90, 90], longitude in [-180, 180], radius default 50, maximum 200. At most 50 results, nearest first. Only `listed = true AND status = 'active'` with both coordinates set. The searcher's position is never stored or logged.
- Response projection: `{ id, name, description, location, logoUrl, latitude, longitude, distanceKm }`, `distanceKm` rounded to one decimal. Nothing else from the row.
- Two secrets, per environment (local, staging, production): server `MAPBOX_ACCESS_TOKEN` (backend env only) and public `EXPO_PUBLIC_MAPBOX_TOKEN` (frontend build, URL-restricted at Mapbox). Neither is ever written into a committed file, a log or a chat message. The owner sets them.
- No public token means no map: the list/map toggle is hidden and nearby still works as a list.
- Every new string in all eight locales with identical `{{placeholders}}`; new drafts flagged for native review in `docs/dev/TRANSLATIONS.md`.
- Swagger on every endpoint and DTO property (nullable `@ApiProperty` needs explicit `type:`); frontend types come from `npm run generate:api-types`.
- Frontend follows `frontend/DESIGN.md` (tokens, `cleanink` primitives, `Text` for all text, one accent per view). Verify live at 1280x832 and 390x844.
- Node 24 (`export PATH=$HOME/.nvm/versions/node/v24.8.0/bin:$PATH`). Backend e2e owns `crossfit_box_api_e2e`; Playwright owns `crossfit_box_e2e`; never the dev DB.

## Review Focus

- A listed gym whose owner changes the address: old coordinates must not outlive the old address (cleared, then re-geocoded; null if that fails).
- An owner who turns listing **off**: coordinates are cleared, so an unlisted box never keeps a stored position.
- Searcher at the poles or the date line, or exactly on a box (`distanceKm` 0.0): no NaN, no wrong box in the bounding-box prefilter near longitude ±180.
- Two boxes at the same point, and a radius that excludes the nearest box: ordering is stable (by distance then name) and the radius is a hard cut.
- Geolocation denied, unavailable or slow: the screen falls back to text search with a short message and never blocks.
- A stale reply must not overwrite a newer one when the person moves from nearby to a typed search.

## Task 1: Coordinates, geocoder seam and Mapbox driver (backend)

**Files:** migration `backend/src/migrations/<ts>-GymCoordinates.ts`; `domain/gym/entities/gym.entity.ts`; new `backend/src/infrastructure/geocoding/` (`geocoder.types.ts`, `mapbox.geocoder.ts`, `geocoder.factory.ts`, `geocoding.module.ts`, specs).

**Interfaces:**
- Produces: `interface Geocoder { geocode(address: string): Promise<{ latitude: number; longitude: number } | null> }`, `GEOCODER_TOKEN`, `createGeocoder(env: NodeJS.ProcessEnv): Geocoder`, `GeocodingModule` exporting the token.

- [ ] Write the failing specs: factory returns the Mapbox driver only when `MAPBOX_ACCESS_TOKEN` is set and `GEOCODER_DRIVER` is not `off`, else a driver that returns `null`; the Mapbox driver maps `[lng, lat]` to `{latitude, longitude}`, returns `null` on no features, non-2xx, network error and a timeout (5 s, `AbortController`), and never logs the token or the address; the request carries `permanent=true&limit=1`.
- [ ] Add the migration and the two entity columns; implement the interface, driver (global `fetch`), factory and module.
- [ ] Run the new specs and the whole backend jest suite.
- [ ] Commit.

## Task 2: Geocode on save (backend)

**Files:** `update-gym-profile.handler.ts`, `queries/gym-configuration/dto/gym-profile.dto.ts`, `get-gym-profile.service.ts`, `update-gym-profile` handler spec, `test/invite-lifecycle-and-profile.e2e-spec.ts`.

**Interfaces:**
- Consumes: `GEOCODER_TOKEN`.
- Produces: `GymProfileDto` gains `latitude: number | null`, `longitude: number | null` (own gym only).

Rules the handler implements (the rulings are mine, flagged for the owner):
- After applying the command, if the gym is **not** listed, set both coordinates to null.
- If it is listed and (`location` changed, or either coordinate is null), clear them, then geocode `location` and store the result if any. A blank `location` is not geocoded.
- Geocoder errors are swallowed and logged without the address.

- [ ] Failing tests first: listing a gym with a null pin geocodes it; changing the location re-geocodes; changing the location with a failing geocoder leaves null coordinates and a 200; unlisting clears the pin; saving an unrelated field on a listed, pinned gym does not call the geocoder.
- [ ] Implement; run handler specs, the profile e2e spec and the full backend jest.
- [ ] Commit.

## Task 3: Nearby endpoint (backend)

**Files:** `backend/src/queries/gym-nearby/` (service, DTOs), `backend/src/api/gym/gym-nearby.controller.ts`, `http.module.ts`, `backend/test/gym-nearby.e2e-spec.ts`.

**Interfaces:**
- Produces: `POST /api/gyms/nearby` as in Global Constraints; `GymNearbyResultDto`, `NearbyGymsBodyDto` (`@IsLatitude`, `@IsLongitude`, optional `@IsNumber @Min(1) @Max(200) radiusKm`).

- [ ] Failing e2e first, with run-token fixtures like the search spec: nearest first; a box outside the radius excluded; null-coordinate, unlisted, pending and suspended boxes excluded; exactly the nine-field projection; `distanceKm` one decimal; at most 50; 400 for out-of-range latitude/longitude/radius and a missing body; 401 without a token; 200 for a user with no gym; same-distance ties ordered by name; a searcher near longitude 180 finds a box at -179.9.
- [ ] Implement: bounding-box prefilter (wrap-aware for longitude) then haversine in SQL, `ORDER BY distance, name`, `LIMIT 50`; the body is never logged.
- [ ] Mutation-prove: drop each of `listed`, `active`, the coordinate filter and the radius cut; a test must go red each time.
- [ ] Run the new spec, the full backend e2e and jest. Commit.

## Task 4: Location button, distances and map (frontend)

**Files:** `frontend/app/find-box.tsx`, `screen-styles/find-box.styles.ts`, new `components/find-box/BoxMap.web.tsx` and `BoxMap.tsx` (native stub returning `null`), `types/api.gen.ts` (regenerate), 8 locale files, `__tests__/find-box.test.tsx`.

**Interfaces:**
- Consumes: `POST /api/gyms/nearby` via the generated types.
- Produces: `BoxMap` props `{ boxes: NearbyGym[]; selectedId: string | null; onSelect(id: string): void }`; `NearbyGym` is the generated schema type, never hand-written.

- [ ] Failing tests first: "Use my location" is shown; a granted position posts the coordinates and lists rows with a distance, nearest first; denied and unavailable show the short message and keep text search working; typing a query leaves nearby mode; a stale reply is ignored; the list/map toggle exists only when `EXPO_PUBLIC_MAPBOX_TOKEN` is set; selecting a pin shows that box's row.
- [ ] Implement with `navigator.geolocation` (web), a debounced-free single request per tap, the same hairline card list, and `BoxMap.web.tsx` that imports `mapbox-gl` (and its CSS) inside an effect so the static export never touches `window`; fit bounds to the pins, clean up the map on unmount.
- [ ] Add `findBox.nearby.*` strings to all eight locales (placeholders identical); flag in TRANSLATIONS.md.
- [ ] Run the frontend jest suite, `tsc`; review live at both sizes; commit.

## Task 5: Owner sees an unplaced address (frontend)

**Files:** `components/gym-settings/ProfileTab.tsx`, `__tests__/ProfileTab.test.tsx`, 8 locale files.

- [ ] Failing test: after saving a listed box whose response has null coordinates, the tab shows "We could not place this address on the map."; a placed or unlisted box shows nothing.
- [ ] Implement as quiet meta text (no banner, no new colour); locale keys in all eight; commit.

## Task 6: Config, journey, docs

**Files:** `backend/.env.example`, `frontend/.env.example`, `docs/dev/LOCAL_DEV.md`, `docs/dev/PRE_PROD_CHECKLIST.md`, `docs/dev/TRANSLATIONS.md`, `docs/DECISIONS.md`, `docs/STATUS.md`, `docs/log/LOG.md`, `frontend/e2e/journeys/22-nearby-boxes.spec.ts`.

- [ ] Document both variables (names only, no values), the `.env.local`-beats-env trap, and the staging/production wiring: the server token as a backend secret, the public token the same way the Google client id is wired for staging; add the checklist items (card on file, URL restriction of the public token per environment, Mapbox terms re-read before production).
- [ ] Journey 22 with `GEOCODER_DRIVER` fixed in the Playwright backend and the browser geolocation permission granted: an owner lists a box, a seeker taps "Use my location" and sees it with a distance; the map toggle is asserted only when a token is configured.
- [ ] Append the decision (Mapbox permanent geocoding, own-business use, Mapbox-only map, coordinates only while listed), update STATUS and LOG; run `bash scripts/check-doc-links.sh`; full Playwright; commit.

## Owner actions (not Claude's)

Add a card to the Mapbox account; put the server token in `backend/.env` as `MAPBOX_ACCESS_TOKEN` and the public token in `frontend/.env.local` as `EXPO_PUBLIC_MAPBOX_TOKEN`; later set both for staging and production and URL-restrict the public one. Claude builds and tests everything without them (fake geocoder, map hidden without a token) and only needs them for a final live check.
