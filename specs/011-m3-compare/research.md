# Research: compare and shortlist, provincial readiness, SC-15 catalogue (M3)

Feature: `011-m3-compare` · Plan: [plan.md](plan.md) · Date: 23/12/2026

Sources read: `specs/011-m3-compare/spec.md` (snapshot of `docs/spec/spec-M3.md`; US-4, US-5, FR-012, FR-016..FR-020, BR-003, BR-007, BR-008, Clarifications Q3, Q4); `docs/screens/screen-spec-SC-15.md`, `SC-17`, `SC-18`, and for the entry points `SC-14`, `SC-16`, `SC-12`; `data/data-model-M3.md`; `docs/design/integration-plan.md` (§3 rows SC-15, SC-17, SC-18; X-10, X-12); `docs/design/figma/index.md`; `app/locations/feature-flags.js`; `docs/build/build-log.md` §3 rows 91, 93; existing code in `lib/scoring/engine.js`, `lib/catalog/validator.js`, `lib/extraction/index.js`, `lib/db/readiness-view.sql`, `lib/readiness/render-view.js`, `tools/rls_policies.py`.

The points that the spec and the Screen Specs do not settle are listed under *Open questions* at the end. **All 15 were decided by Nguyễn Trần Nam on 23/12/2026, provisional until VFDA confirms** (column *Decision*; also in plan.md *Decisions taken for this plan*). They are not written into `tools/decisions.py`. R1–R14 below are updated to match those decisions.

## R1. Comparison basket: where the selection lives

- **Decision**: The basket is a list of up to 4 location slugs, kept in `sessionStorage` (key `cinematch.compare`). It is written by the SC-14 *Compare* checkbox and the SC-16 *Add to comparison* button. *View comparison* opens `/locations/compare?ids=<slug>,<slug>,…`, and the address carries the SC-14 query (`scene_types`, `crew_size`, `month`, through `use-filter-state.js`) and `project=` when present. The compare page reads only its address, so a reload or a shared link shows the same table.
- **Rationale**:
  - SEQ-05 says *keep the selection in the browser*. SR-181 says *kept for the session*, and FR-016 says *remember the selection on reload*: `sessionStorage` meets all three, and nothing is written to the database for a guest (BR-009 spirit).
  - The SC-17 mockup address is `/locations/compare?ids=trang-an,lan-ha,song-son`.
- **Alternatives considered**: `localStorage` (would outlive the session, against SR-181). A database table (no table in the data model; guests have no account).

## R2. More than four locations

- **Decision**: Four checks, all with the same text.
  - The basket helper refuses a fifth slug.
  - SC-14 and SC-16 show *Maximum 4 — remove one to add another* (the exact text of spec §3 Edge cases) in an `aria-live` notice (spec edge case; SC-14 *Success*).
  - An address with more than 4 ids shows the first 4 and a notice *Only 4 locations can be compared; the others were left out*.
  - The API answers `422 TOO_MANY_LOCATIONS` when it receives more than 4.
- **Rationale**: User constraint *quá 4 địa điểm báo rõ*. FR-016 output `compare_set UUID[]` is max 4.
- **Alternatives considered**: Silently dropping the extra ids (not clear to the user).

## R3. `/locations/compare` before `/locations/[slug]`

- **Decision**:
  - Static folders `app/locations/compare/` and `app/api/locations/compare/`. In the App Router a static segment always wins over a dynamic one, so `compare` never reaches SC-16 or `GET /api/locations/[slug]`.
  - Two tests: a route test (the compare page and API answer, not the SC-16 *not found*) and a slug guard. `compare` becomes a reserved slug, so a location named *Compare* gets the slug `compare-2` (`lib/db/admin-locations.js` slug builder; no seed slug is `compare`). Confirmed by Nam Tran, 29/12/2026 (build-log §3 row 106): every static route next to `[slug]` (`compare`, `match`, `search`, `extract-scene`) is reserved; the first free suffix is used (`compare-2`, `compare-3`, …) and SC-35 says *Slug đã được đặt thành …*; there is no `SLUG_RESERVED` error (`resolveSlug` in `lib/db/admin-shape.js`).
- **Rationale**: User constraint *xử lý trước /locations/[slug]*. A location whose slug equals `compare` would otherwise be unreachable.
- **Alternatives considered**: A query flag on `/locations` (does not match the SC-17 route), or middleware rewriting (not needed).

## R4. Comparison data and the eight rows

- **Decision**: `GET /api/locations/compare` loads the published locations by slug. It reads:
  - `name_en`, `name_vi`, the province, the first approved photo and `availability`;
  - the stored criteria fields: `scene_types`, `crew_capacity`, `night_shooting_allowed`, `truck_access`, `lodging_20km`, `rainy_months`, `months_to_avoid`, `permit_complexity`;
  - the score from `lib/scoring/engine.js` for the query in the address (FR-008, the same function as SC-14).

  A pure function `lib/locations/compare.js` turns each location into **eight rows in a fixed order**, taken from the SC-17 mockup (the visual contract):
  1. visual fit with the description;
  2. crew capacity;
  3. night shooting;
  4. truck access;
  5. lodging within 20 km;
  6. weather in the shooting month;
  7. permit complexity;
  8. provincial readiness.

  Each cell of rows 1–7 is one of `meets`, `caution`, `to_verify` with a short note key (FR-017, SR-182). Row 8 is the index of R8, with its own display rule (Open question 7).
- **Mapping** (agreed as proposed, Open question 6 decided):

| Row | `meets` | `caution` | `to_verify` (no data, BR-003) |
|---|---|---|---|
| 1 Visual fit | a requested scene type is in `scene_types` | none of the requested scene types | no scene type in the query |
| 2 Crew capacity | `crew_capacity` ≥ the requested size | `crew_capacity` below it | no size requested, or field empty |
| 3 Night shooting | `yes` | `ask` (*permission needed*), `no` (*not allowed*) | empty |
| 4 Truck access | `true` | `false` | empty |
| 5 Lodging within 20 km | `true` | `false` | empty |
| 6 Weather in the shooting month (SR-183) | month not in `rainy_months` nor `months_to_avoid`, and `rainy_months` recorded (an empty list `[]` counts as recorded) | month in `rainy_months` or `months_to_avoid` | no shooting month chosen, or `rainy_months` NULL (no data yet) |
| 7 Permit complexity | `low` | `medium`, `high` (with the level as text) | empty |

- **Rationale**:
  - Clarifications Q3 gives the data for rows 3 and 6.
  - Row 6: an empty list `[]` in `rainy_months` or `months_to_avoid` means *no month recorded*, so the month is clear and the cell meets; only NULL (no data yet) gives to verify. Decided by Nam Tran, 29/12/2026, with build-log §3 row 6 and decision C2 (23/12/2026); build-log §3 row 108.
  - BR-003: missing data never counts for or against. FR-017: never an empty cell.
  - Using the scoring engine keeps one source for the match score (#4).
- **Alternatives considered**: Computing the rows in the browser (two sources of truth). A database view (the rows depend on the query in the address).

## R5. The comparison from the project shortlist

- **Decision**: `/locations/compare?project=<id>` without `ids` loads that project's shortlist (SC-17 *Shown when: … the Locations gauge on SC-12*). A shortlisted location that is no longer published keeps its column with *No longer published* (BR-008). Its cells are still built from its stored data. More than 4 shortlisted locations follow R2.
- **Rationale**: The scope line *so sánh tối đa 4 địa điểm từ danh sách ngắn*, the SC-17 entry from SC-12, and BR-008.
- **Alternatives considered**: Only the session basket (the SC-12 entry would open an empty table).

## R6. Writing the shortlist (US-4 Scenario 2, FR-018)

- **Decision**: One write path. On Postgres it is `app_set_shortlist(p_project uuid, p_location uuid, p_role text)`, `SECURITY DEFINER`, in the new migration `supabase/migrations/20261223000100_m3_compare_province.sql`. It has a node:sqlite twin in `lib/db/sqlite/shortlist.js`, and is called by `POST /api/projects/[id]/shortlist`. The function:
  - requires a signed-in caller who is an `owner` or `edit` member of the project (Open question 9);
  - requires a **published** location;
  - updates the role of an existing `(project, location)` row instead of adding a second one (data model natural key; Open question 10);
  - when the new role is `primary`, turns the project's previous primary into `backup` and returns its name, so at most one primary remains (Open question 8);
  - returns the new `v_project_readiness` row, so SC-17 can show *Tràng An set as primary location* and the *Locations* gauge value. The gauge already reads `project_shortlist` live (`lib/db/readiness-view.sql`: 50 + 25 primary + 25 backup), so no snapshot or notification is needed for the number to rise.

  The browser never writes the table directly. The existing RLS policies (`select` and `insert` for project members) stay as they are; no update or delete policy is added.
- **Rationale**: M0, M4 and M7 write through one function with a sqlite twin, and the gauge is computed by the view, not the browser (SC-12 SR-052).
- **Alternatives considered**: A direct `INSERT` under the existing RLS (cannot update a role or keep one primary). A unique constraint `(project_id, location_id)` in `data/schema` (a data-model change through the generators; not needed if the function keeps the rule, Open question 10).

## R7. Signing in from SC-17

- **Decision**: For a guest, *Set as primary* / *Set as backup* is a link to `/login?next=/locations/compare?…` (SC-17 interaction 3 → SC-04). The address keeps `ids`, the query and `project=`, through the `loginHref` / `withProject` helpers of batch 3 (`app/partners/project-param.js`). A member with no `project=` chooses one of their own projects (owner or edit) in a `ui/select` before setting.
- **Rationale**: SC-17 #10 *login required*; the batch 3 pattern for `project=` across `next=`.

## R8. Provincial readiness: the view (Open questions 1, 2, 4, 5 decided)

- **Decision**: A view `v_province_readiness`, computed on read (Open question 5; data-model M3 §2: DERIVED, *computed on read, not stored*). One SQL body is rendered for both databases, as `lib/readiness/render-view.js` does for `v_project_readiness`. One row per province, with four components, each weighted **25 %**:

  | # | Component | Raw value (0–100) | Sample size n | Source |
  |---|---|---|---|---|
  | C1 | Verified locations | % of those locations that are published (`intake_status = 'published'`; a published location always has a verified authority contact, BR-004) | number of locations of the province with `intake_status` ∈ {`awaiting_contact`, `published`}; `unpublished` locations are left out, because a location taken down does not show that the province lacks verification (BR-008) — refined by Nam Tran, 23/12/2026 | `location` |
  | C2 | Data completeness | mean, over the province's published locations, of the % of these 9 columns that hold a value: `crew_capacity`, `airport_km`, `lodging_20km`, `truck_access`, `grid_power`, `months_to_avoid`, `rainy_months`, `night_shooting_allowed`, `permit_complexity` | number of published locations | `location` |
  | C3 | Verified partners | min(number of organisations that are `active`, have a valid VFDA Verified badge (`verified_until` ≥ today) and list the province in `provinces`, / 5, 1) × 100 | number of those organisations | `organisation` (M4) |
  | C4 | Province response | % of the province's notices with `delivery_status = 'downloaded'` that have a recorded `response` | number of downloaded notices | `province_notice` (M7) |

  - **Column names** come from `data/schema/schema-M3.sql`. The decision named *nearest_airport*; the column in `data/` is `airport_km`, used here.
  - **"Holds a value"** for C2: only NULL counts as no value. An empty list `[]` in `months_to_avoid` or `rainy_months` **counts as a value**: it means *no month*, which is how the seed records it (Cái Răng; data-model M3 §7, BR-003 row). Refined by Nam Tran, 23/12/2026. The five NOT NULL columns (`crew_capacity`, `lodging_20km`, `grid_power`, `truck_access`, `permit_complexity`) always count as present.
  - **Missing components**: a component with **n = 0** shows *—*, is left out, and the index is re-weighted over the k remaining components. The page says *computed from k / 4 components*.
  - **Condition for a score** (SR-195; Open question 2): **≥ 5 verified locations** (the C1 numerator) **and ≥ 1 authority contact verified in the last 12 months** (`authority_contact.verified_at` ≥ now − 12 months, on a location of the province). Otherwise `readiness_index` is NULL and the page shows *—* with *Not enough data yet* (US-5 Scenario 2).
  - **Small sample**: a component with n < 10 carries the text label *small sample* (SR-192).
  - **Index**: `readiness_index` = the mean of the scores (0–100) of the components with n > 0, i.e. Σ(score × 25) / (25 × k); stored as NUMERIC(5,2) (spec FR-019) and shown rounded to 1 decimal. Each component has `raw` (the original measure: a percentage, or for C3 a number of organisations) and `score` (= raw for C1, C2, C4; min(raw / 5, 1) × 100 for C3).
  - **Method page**: a public page `/provinces/method` (*How the index is calculated*, SR-193) states the four components, their sources, the weights, the re-weighting and the condition. It shows no province's numbers. Because it is a static segment, it resolves before `/provinces/[slug]`, and no province slug is `method`.
  - **Trend** (SC-18 #4; Open question 4): the view keeps no history, so the trend panel is hidden and shows *Not enough history to draw a trend yet*. It appears only once ≥ 2 quarters of history exist; storing that history is a later change.
  - **US-5 Scenario 1** is tested with a fixture created inside the test: 5 published locations with verified contacts in one province, one contact verified within 12 months, removed after the test. **The seed is not changed**, and no seed province meets the condition (Ninh Bình has 2 published locations).

  On Postgres the view runs with its owner's rights, so it aggregates notices that RLS hides from one member. It returns only counts and percentages, never a row of another project.
- **Rationale**: BR-007 (platform data only, always with sample size); SR-191..SR-195; decision of Nguyễn Trần Nam, 23/12/2026 (provisional, VFDA to confirm).
- **Alternatives considered**:
  - The SC-18 mockup components (counts, response days, 72 h answers). Replaced by the decided C1–C4.
  - A table refreshed nightly. Rejected: computing on read was decided.

## R9. Who sees the index (Clarifications Q4)

- **Decision**: The index, its components and sample sizes go only to **every signed-in user**, whatever the role (Open question 3, decided).
  - **Postgres**: the view is granted to `authenticated`, not `anon`.
  - **API**: `GET /api/provinces/[slug]` answers **401** to a guest, with no body fields.
  - **Guest page**: the SC-18 page reads the province's public facts (name, merger note, number of locations) on the server, not through that API.
  - **Pages**: SC-18 for a guest shows the province name, the merger note, *View n locations in the province* and a sign-in prompt (`ui/contact-gate`, as SC-16 contacts), and the page source holds no index value. The same rule applies to SC-16 #11 and SC-17 row 8.

  `/provinces/[slug]` is never linked from a public page as a ranking.
- **Rationale**: Q4: *signed-in members only, never on public pages, always with its sample size*.

## R10. Old province slugs (FR-020, SR-194, BR-006)

- **Decision**: An unknown slug is compared with the slugified `province.merged_from` names. On a match, the page redirects (308) to the merged province with `?from=<old name>`, and the page shows *Quảng Nam is now part of Đà Nẵng City*. A slug that matches nothing gives the not-found page.
- **Rationale**: SC-18 *Error* state; `config/scene-catalog.json` `province_mergers_post_2025` and `12_province.csv` `merged_from` already hold the names.

## R11. SC-15: changing a chip and *Change* (FR-012, SR-092, SR-093; build-log §3 row 93)

- **Decision**: `POST /api/locations/extract-scene` adds one field, `catalog`, to its answer. It holds the version and value lists from `config/scene-catalog.json` for the groups SC-15 shows as chips: `scene_types`, `era`, `crowd_scale` (= `crew_capacity` values), `time_of_day`. It comes from a new `catalogForClient()` in `lib/catalog/validator.js`; the change is additive, and the old fields are unchanged.
  - **Chip** (interaction 3): tapping a chip opens the values of the same group (`ui/select` in a small `ui/dialog`, or `ui/filter-dropdown`). Choosing one replaces the value; the search uses only what the block shows (SR-092).
  - ***Change*** (interaction 5): *Change* in the mapping warning opens the same list for the mapped value. The warning stays (SR-093: never silently dropped) and reads *"fishing village" → village (changed by you)*.
  - **Labels**: they come from the existing i18n keys (`scene.*`, `era.*`, `time.*`, `match.crew.*`).
- **Rationale**: Scope line *API trích xuất trả thêm danh mục từ config/scene-catalog.json*; build-log §3 row 93 (deferred to the M3 owner).
- **Alternatives considered**:
  - A separate `GET /api/locations/catalog` (one more call; not what the request asked for).
  - Importing the JSON into the client bundle (the catalogue would ship without its version check).

## R12. Turning the flag on and the entry points

- **Decision**: `COMPARE_AND_SHORTLIST = true` in `app/locations/feature-flags.js`, in the US-4 slice. When it is on:
  - **SC-14**: each card has a *Compare* checkbox (`ui/checkbox`, #9) and the tray (#12, *Comparing n / 4*, *View comparison*), sticky at the bottom below 768 px.
  - **SC-16**: *Add to comparison* (#13), disabled when the basket holds 4.
  - The SC-14 *Shortlist* button is replaced by the compare tray. Setting a primary or backup happens on SC-17 (SC-14 #9 is a *Compare* checkbox; no SC-14 element writes the shortlist).
- **Rationale**: The scope line *bật cờ COMPARE_AND_SHORTLIST*; SC-14 #9, #12; SC-16 #13.

## R13. UI and design

- **Decision**:
  - **Components**: only `app/components/ui/` (`page-header`, `panel`, `data-table`, `location-card` compact, `checkbox`, `button`, `notice`, `badge`, `contact-gate`, `select`, `dialog`, `empty-state`, `loading-state`, `error-state`), CSS Modules and tokens from `app/styles/tokens.css`; every text from `lib/i18n` (vi and en).
  - **SC-17**: the table is a real `<table>` with `<th scope>`. It scrolls in its own frame with the criteria column pinned (SR-185), and the three states have a text legend (✓ / △ / *to verify*, readable in black and white).
  - **SC-18**: the trend panel is hidden and shows *Not enough history to draw a trend yet* (Open question 4); when a trend is added later it gets a data table.
  - **Frames**: `84:6603` … `84:7820` (SC-17, SC-18) and `84:3852` … `84:6526` (SC-15) are listed in `docs/design/figma/index.md` but not exported, and SC-17 / SC-18 carry *N1 pending* (X-12). The build follows the Screen Spec mockups (`docs/screens/img/SC-17.png`, `SC-18.png`) and the tokens. Decided (Open question 14): build from the Screen Spec mockups and tokens; each gap from the frame is recorded in build-log §3 at implementation.
  - **Checks**: `check:ui` stays at its baseline, and nothing overflows at 360 px.

## R14. Tests and dependencies

- **Decision**: No new dependency.
  - **Unit and contract tests** (`node --test`, node:sqlite, fakes as today):
    - basket max 4;
    - row mapping, including BR-003 no-data cases;
    - route order;
    - compare API (422, unpublished);
    - shortlist API (roles, one primary, gauge value);
    - province view: C1–C4 raw values and sample sizes, a component with n = 0 left out (*k / 4*), the condition (5 verified locations, contact within 12 months), small sample, guest 401, old slug redirect, featured order;
    - US-5 Scenario 1 with an in-test fixture (5 published verified locations in one province and one contact verified within 12 months, created in the test and removed after it; the seed is not changed);
    - extract-scene `catalog`.
  - **PGlite check** of the new migration (as M7 and M10).
  - **`npm run test:rls`**: a new file `tests/rls/m3-compare-rls.test.js` with member fixtures only. A guest cannot read `v_province_readiness`; a member cannot set a shortlist on another project. It is run online by Nam Tran.
  - **`tests/visual/`**: SC-15 change, SC-17, SC-18 at 4 widths.
  - Old tests are not changed. The extract-scene contract gets a new test file instead.

## Open questions

Decided by **Nguyễn Trần Nam, 23/12/2026, provisional until VFDA confirms** (not written into `tools/decisions.py`). The column *Interim choice* keeps the agent's proposal; the column *Decision* is the choice in force.

| # | Question | Blocking? | Interim choice | Owner | Decision (Nam Tran, 23/12/2026, provisional) |
|---|---|---|---|---|---|
| 1 | **Formula of the provincial index.** How does each component become a 0–100 score, with what weights? SR-193 requires it to be published. | Yes — US-5 Scenario 1 | Raw values only; index *—* | Group C with VFDA | Four components at 25 % each (R8):<br>• C1 % of published locations among the province's `awaiting_contact` + `published` locations (n = those locations; `unpublished` left out, BR-008);<br>• C2 mean % of the 9 logistics and season columns holding a value on published locations (n = published locations);<br>• C3 min(valid Verified organisations serving the province / 5, 1) × 100 (n = those organisations);<br>• C4 % of downloaded notices with a recorded response (n = downloaded notices).<br>A component with n = 0 shows *—*, is left out, and the index is re-weighted, *computed from k / 4 components*. Condition: ≥ 5 verified locations **and** ≥ 1 authority contact verified in the last 12 months, otherwise *—* *Not enough data yet*. n < 10 is labelled *small sample*. The public page *How the index is calculated* gives formula, weights and condition |
| 2 | **Minimum data threshold** (spec §10 question 9) | No | 5 published locations | Group C | 5 **verified** locations (C1 numerator), plus the 12-month contact condition of question 1 |
| 3 | **"Signed-in members"** (Q4) | No | Every signed-in account | Client (VFDA) | Every signed-in user; a guest gets 401 from the API and no index on any page |
| 4 | **Quarterly trend** (SC-18 #4) | No | Not built | Group C, data owner | Hidden until ≥ 2 quarters of history exist; the panel shows *Not enough history to draw a trend yet*. The on-read view keeps no history, so it stays hidden in this plan |
| 5 | **Nightly vs on read** | No | On read | Group C | On read (view) |
| 6 | **Cell states for "no" values** (FR-017) | No | As R4 | Group C with VFDA | Agreed: as R4 (`no` night shooting = *caution* *not allowed*; permit `medium` / `high` = *caution*) |
| 7 | **"—" vs "to verify"** | No | Rows 1–7 *to verify*; numbers *—* | Nam Tran | Agreed |
| 8 | **"At most 1 primary location per scene"** (SC-17 #10) | No | One primary per project; the old primary becomes backup | Group C | Agreed |
| 9 | **Who may change the shortlist** | No | `owner` and `edit` only | Group C | Agreed |
| 10 | **Removing from the shortlist** / uniqueness of `(project_id, location_id)` | No | No removal; update an existing row; no schema change | Group C | No removal action from the shortlist; *Remove* on SC-17 only takes a location out of the comparison tray |
| 11 | **Comparison PDF** (SC-17 #11) | No | Not in this plan | Nam Tran | Later; recorded in `docs/build/known-limitations.md` |
| 12 | **Availability** as a row | No | Label under the name | Group C | Agreed |
| 13 | **Groups editable on SC-15** | No | The four chip groups | M3 owner | Agreed |
| 14 | **Figma frames** not exported, *N1 pending* | No | Build from mockups and tokens; build-log §3 | Designer | Build from the Screen Spec mockups and tokens; record the gaps in build-log §3 (at implementation) |
| 15 | **Featured locations "sorted by interest"** (SC-18 #8) | No | Count of `location_interest` rows | Group C | Number of **distinct projects** interested (`location_interest.project_id`), descending, then name; max 4 |
