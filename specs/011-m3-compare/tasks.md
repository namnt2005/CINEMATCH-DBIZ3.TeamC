---
description: "Task list for M3 compare and shortlist, provincial readiness, SC-15 catalogue: slice 1 SC-15 catalogue (US-1, FR-012), slice 2 compare (US-4 Sc1), slice 3 shortlist (US-4 Sc2), slice 4 provincial readiness (US-5)"
---

# Tasks: compare and shortlist, provincial readiness, SC-15 catalogue (M3)

**Input**: Design documents from `/specs/011-m3-compare/` — [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Prerequisites**:
- plan.md *Decisions taken for this plan* 1–15 (Nguyễn Trần Nam, 23/12/2026, provisional until VFDA confirms; C1 and C2 refined 23/12/2026, commit `8a815a8`).
- research.md R1–R14; data-model.md §1–§6; the four contracts.
- The E1 UI foundation is on main and on this branch: `app/styles/tokens.css`, `app/components/ui/`, `scripts/check-ui.mjs`, `docs/design/ui-baseline.json`, `tests/visual/`.

**Tests**: Required by Constitution Principle II and by the request for this feature.

**Order rule (mandatory)**: the test of each business rule (BR) and of each acceptance scenario is written and **seen failing (RED)** before the code task that names it. A code task says which tests it turns green.
- **Covered**: BR-003, BR-006, BR-007, BR-008; US-1 FR-012 (SC-15 part); US-4 Sc1–2; US-5 Sc1–2; the edge case *fifth location refused*; decisions 1–15.
- **No old test is changed.** If an old test, or an old visual reference image, must change, the agent stops, reports why and waits for Nam Tran's approval. Known cases:
  - `tests/unit/dashboard-view.test.js:66` pins the *Locations* action of SC-12 to `/locations/match`. T041 therefore adds a separate link and keeps the action.
  - Turning on `COMPARE_AND_SHORTLIST` (T028) changes SC-14 and may change the SC-14 references of `tests/visual/locations.spec.js`. Re-recording them needs Nam Tran's approval (T029).
- **Where expected values come from**: the seed CSV files, found by table name and never by their NN prefix; or a computation written in the test. Never from the scenario text alone (build-log Entry 12).

**`npm test` stays offline**:
- node:sqlite with the seed;
- Supabase through `tests/contracts/supabase-fake.js`;
- `LLM_PROVIDER=mock`;
- migrations on PGlite (`tests/unit/migration-helpers.js`).

Real RLS is checked by `npm run test:rls` (member fixtures only). Nam Tran runs it, with `db push`, the reseed and `check:supabase`.

**Browser scenarios are not run by the agent.** Each is written as a row in `docs/test/tester-backlog.md` (IDs `M3C-01` …) and marked *assigned to Tester*.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task).
- **[Story]**: US1, US4, US5 (spec.md §3). Phases 1, 2 and 7 carry no story label.
- Every task names its FR / BR / decision and its file paths.

## Organization — the four slices of plan.md (Constitution Check III)

| Phase | Slice | Story | Priority | Screen |
|---|---|---|---|---|
| 1–2 | Setup and foundation | — | — | — |
| 3 | 1 — SC-15 catalogue | US-1 (FR-012 part) | P1 (Must) | SC-15 |
| 4 | 2 — compare | US-4 Sc1 | P2 (Should) | SC-17, SC-14 #9 #12, SC-16 #13 |
| 5 | 3 — shortlist | US-4 Sc2 | P2 (Should) | SC-17 set buttons, SC-12 link |
| 6 | 4 — provincial readiness | US-5 Sc1–2 | P3 (Should) | SC-18, `/provinces/method`, SC-16 #11 |
| 7 | Polish | — | — | — |

## Rules for every screen task (SC-15, SC-17, SC-18, method page)

1. **Components.** Only `app/components/ui/` (page-header, panel, data-table, location-card, checkbox, button, notice, badge, status-badge, contact-gate, select, dialog, empty-state, loading-state, error-state, breadcrumb). No raw `<button>`, `<input>`, `<select>` or `<textarea>` outside `app/components/ui/` (check-ui U5).
2. **Tokens.** Only the tokens of `app/styles/tokens.css` (`docs/design/integration-plan.md` §1). A new file counts **0** in U1–U5; no total in `docs/design/ui-baseline.json` rises.
3. **Figma (decision 14).** The frames (SC-15 `84:3852` / `84:4420`, SC-17 `84:6603` / `84:6825`, SC-18 `84:7491` / `84:7585`, `docs/design/figma/index.md`) are not exported and SC-17 / SC-18 carry *N1 pending*. Build from the Screen Spec mockups (`docs/screens/img/SC-15.png`, `SC-17.png`, `SC-18.png`) and the tokens. Each difference from the frame or mockup goes into a row of `docs/build/build-log.md` §3 in the slice's close task. A conflict between the mockup and the Screen Spec is not resolved by the agent; the Screen Spec wins and an `X-NN` item is recorded.
4. **Text.** Only through `lib/i18n` (`vi.json` and `en.json`, same keys). States are always shown as text (✓ / △ / *to verify*, *small sample*), readable in black and white.
5. **Access and accessibility.** `export const dynamic = 'force-dynamic'` on pages that read the session. Real `<table>` with `<th scope>`; keyboard reachable; visible focus; no sideways scrolling of the page at 360 px.
6. **Checks.** Every slice ends with `npm run check:ui`, `npm run check:i18n` and a capture at **4 widths** (360, 390, 768, 1440) with `npm run test:visual` (run alone, after the build, never while `next build` runs).
7. **What a capture may show.** Only states that write no data, so a second run gives the same images. A state reached by writing (a shortlist set) is checked by a functional test, not by a picture.

---

## Phase 1: Setup

- [X] T001 Record the starting point in docs/build/build-log.md (new entry *011-m3-compare start*):
  - `uv run tools/start_feature.py --check` (expected OK);
  - `npm test` (pass / fail / skip counts);
  - `npm run check:ui` (U1–U5 totals) and `npm run check:i18n`;
  - `git status` clean except `specs/011-m3-compare/tasks.md`.
- [X] T002 [P] Confirm the touch points still match plan.md and note any drift in the same build-log entry: `app/locations/feature-flags.js` (`COMPARE_AND_SHORTLIST = false`), `app/locations/locations-client.js` (lines using the flag), `app/locations/match/match-view.js` (`extractionChips`, `withoutChips`), `lib/catalog/validator.js` (`getSceneCatalog`), `lib/db/provinces.js` (only `listProvinces`, which stays unchanged), `lib/db/client.js` (where `v_project_readiness` is created), latest migration `supabase/migrations/20261222000200_m10_reports_bucket.sql`.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the reserved slug `compare`, needed by slice 2. The route-order tests are written at the start of the slice that adds each static route (T016 in slice 2, T049 in slice 4), so no test stays RED across a slice.

### Tests first (RED)

- [X] T003 [P] Write tests/unit/m3-reserved-slug.test.js (R3, FR-016): creating or renaming a location whose slug would be `compare` is refused with `SLUG_RESERVED` (409) in both twins of `lib/db/admin-locations.js`; no seed slug is `compare` (read from the location seed CSV). Run: RED.
### Code

- [X] T004 Add the reserved-slug check (`RESERVED_SLUGS = ['compare']`) in lib/db/admin-locations.js, used by lib/db/sqlite/admin-locations.js and lib/db/supabase/admin-locations.js before the `SLUG_TAKEN` check. Turns T003 green. `npm test` green.

---

## Phase 3: Slice 1 — SC-15 catalogue (US-1, FR-012, P1) 🎯 MVP

**Goal**: on SC-15 a chip can be changed to another catalogue value, and the mapping line offers *Change* and stays visible (SR-092, SR-093).

**Independent test**: quickstart Slice 1 steps 1–4 offline through the helpers and the API; the browser walk is the Tester's.

### Tests first (RED)

- [X] T005 [P] [US1] Write tests/contracts/extract-scene-catalog.test.js (contract extract-scene-catalog, FR-012, decision 13): `POST /api/locations/extract-scene` answers the existing fields unchanged plus `catalog` with `version`, `scene_types`, `era`, `crowd_scale` (the `crew_capacity` values), `time_of_day`, each equal to `config/scene-catalog.json` read in the test; the same with the mock provider and with the fallback (`LLM_PROVIDER=gemini`, no key). Run: RED.
- [X] T006 [P] [US1] Write tests/unit/catalog-for-client.test.js (FR-012): `catalogForClient()` from lib/catalog/validator.js returns exactly the four groups and the version, no synonyms and no province mergers. Run: RED.
- [X] T007 [P] [US1] Write tests/unit/match-change-chip.test.js (FR-012, SR-092, SR-093): new pure helpers in app/locations/match/match-view.js:
  - `changeChip(attributes, group, from, to, catalog)` replaces the value only when `to` is in `catalog[group]`, else returns the attributes unchanged with `refused: 'not_in_catalog'`;
  - a changed value that came from a synonym keeps its mapping line with `changed_by_user: true` (never dropped);
  - `extractionChips` of the changed attributes is what SC-14 receives (SR-092). Run: RED.

### Code

- [X] T008 [US1] Add `catalogForClient()` to lib/catalog/validator.js (FR-012). Turns T006 green.
- [X] T009 [US1] Add `catalog: catalogForClient()` to the answer of app/api/locations/extract-scene/route.js, additive only (FR-012, contract). Turns T005 green.
- [X] T010 [US1] Add `changeChip` and the `changed_by_user` mapping flag to app/locations/match/match-view.js, leaving `extractionChips` and `withoutChips` behaviour unchanged (FR-012). Turns T007 green.
- [X] T011 [US1] SC-15 interactions 3 and 5 in app/locations/match/page.js (screen rules 1–5): a chip opens a `select` with the catalogue values of its group; *Change* on the mapping line opens the same choice; the line then reads *… → value (changed by you)*; announced through the existing live region. Keys `match.change.*` in lib/i18n/vi.json and lib/i18n/en.json.
- [X] T012 [US1] Capture SC-15 *Edited criteria* (after a chip change and after *Change*; no data written) at 4 widths in a new file tests/visual/match-edit.spec.js (screen rules 6–7). Second run passes.
- [X] T013 [US1] `npm run check:ui`: new code counts 0 in U1–U5, no total rises.
- [X] T014 [US1] `npm run check:i18n`: vi and en complete.
- [X] T015 [US1] Close the slice: `npm test` green with no RED test left (no test of a later slice exists yet); build-log entry with the commit hash and the §3 rows for SC-15 gaps (decision 14); ai-use-log row; quickstart Slice 1 steps 1–5 written as `M3C-01` … `M3C-03` in docs/test/tester-backlog.md, *assigned to Tester*, not run. Commit `feat(M3): SC-15 change a criterion from the catalogue`.

---

## Phase 4: Slice 2 — Compare (US-4 Scenario 1, FR-016, FR-017, P2)

**Goal**: up to four locations side by side on SC-17, 8 rows, every cell *meets*, *caution* or *to verify*.

**Independent test**: `GET /api/locations/compare?ids=…` and `buildComparison` on the seed; quickstart Slice 2 offline parts.

### Tests first (RED)

- [X] T016 [P] [US4] Write tests/unit/m3-route-order.test.js (R3, FR-016): the static folders `app/locations/compare/page.js` and `app/api/locations/compare/route.js` exist next to their `[slug]` siblings, so Next.js resolves them first; `app/locations/[slug]/page.js` and `app/api/locations/[slug]/` do not special-case `compare`. Run: RED. Turned green by T023 and T026.
- [X] T017 [P] [US4] Write tests/unit/compare-basket.test.js (FR-016, edge case *fifth location refused*, data-model §2): `add` refuses a fifth slug with `refused: 'max'` and ignores a duplicate; `remove`; `fromAddress` keeps the first 4 valid slugs and returns `dropped`; a bad `sessionStorage` value reads as empty; **round trip (FR-016, remembered on reload)**: `write` then `read` on a fake storage object (an in-memory `getItem` / `setItem`) gives back the same slugs in the same order, and a second `read` after a new basket instance (a reload) still gives them. Run: RED.
- [X] T018 [P] [US4] Write tests/unit/compare-rows.test.js (US-4 Sc1, FR-017, BR-003, decisions 6, 7, 12, research R4): with Tràng An, Tam Cốc and one more seed location (values read from the location seed CSV):
  - exactly 8 rows in the fixed order `visual_fit`, `crew`, `night`, `truck`, `lodging`, `weather`, `permit`, `province_readiness`;
  - every cell of rows 1–7 has a state in {`meets`, `caution`, `to_verify`}, never empty (US-4 Sc1);
  - each R4 mapping case, including `night_shooting_allowed = 'no'` → `caution`, permit `medium` / `high` → `caution`;
  - missing data (no `rainy_months`, no month chosen) → `to_verify`, and the column score equals the engine score of `lib/scoring/engine.js` for the same input (BR-003: missing data never counts for or against);
  - no query → `score` null (shown *—*, decision 7);
  - availability as a label, not a row (decision 12);
  - row 8 for a guest: `{ index: null, reason: 'sign_in' }` with no index field value (Q4). Run: RED.
- [X] T019 [P] [US4] Write tests/contracts/compare-api.test.js (contract compare-api, FR-016, FR-017, BR-008): 200 shape for 3 slugs; 422 `TOO_MANY` for 5 ids; unknown slugs in `dropped`; an unpublished location is returned only in project mode (slice 3) and otherwise dropped; guest row 8 holds no index number (Q4). Run: RED.

### Code

- [X] T020 [US4] Create lib/locations/basket.js (`add`, `remove`, `fromAddress`, `read`, `write` on `sessionStorage['cinematch.compare']`; FR-016). Turns T017 green.
- [X] T021 [US4] Create lib/locations/compare.js with `buildComparison(locations, query, readinessByProvince, signedIn)` (pure; FR-017, BR-003, R4, data-model §3). Row 8 reads `readinessByProvince` (filled in slice 4; until then signed-in callers get `reason: 'not_enough_data'`). Turns T018 green.
- [X] T022 [US4] Create lib/db/compare.js, lib/db/sqlite/compare.js, lib/db/supabase/compare.js: load up to 4 published locations by slug with the first `approved` photo and the province name (data-model §1).
- [X] T023 [US4] Create app/api/locations/compare/route.js (`GET`, static before `[slug]`; R2, R3, contract). Turns T019 green; T016 green once T026 adds the page.
- [X] T024 [US4] SC-14 #9 *Compare* checkbox and #12 tray (*Comparing n / 4*, sticky below 768 px, *View comparison*, refusal *Maximum 4 — remove one to add another*, the exact text of spec §3 Edge cases, as the English i18n key `compare.tray.max`) in app/locations/locations-client.js and app/locations/locations.module.css, behind the flag (FR-016, edge case).
- [X] T025 [US4] SC-16 #13 *Add to comparison* in a new client component app/locations/[slug]/add-to-compare.js used by app/locations/[slug]/page.js (FR-016).
- [X] T026 [US4] SC-17 page app/locations/compare/page.js (server: reads `ids`, the SC-14 query, `project=`), app/locations/compare/compare-client.js and app/locations/compare/compare.module.css (screen rules 1–5; FR-016, FR-017, SR-182, SR-185): states default, empty (0–1 location), 4 full, too many (notice *Only 4 locations can be compared …*), error; legend ✓ / △ / *to verify*; the table scrolls in its own frame with the criteria column pinned; *Remove* takes a location out of the browser basket only (decision 10); guest row 8 *Sign in to see*. Turns T016 green (with T023).
- [X] T027 [US4] Keys `compare.*` in lib/i18n/vi.json and lib/i18n/en.json (rows, states, notes, legend, notices, tray).
- [X] T028 [US4] Turn on the flag: `COMPARE_AND_SHORTLIST = true` in app/locations/feature-flags.js (R12). Run `npm test`. If an old unit or contract test breaks, stop and report (old tests are not changed).
- [X] T029 [US4] Capture SC-17 (default with 3, empty, 4 full, too many) and the SC-14 tray at 4 widths in a new file tests/visual/compare.spec.js. Second run passes. `npm run test:visual` also runs the old tests/visual/locations.spec.js: if its SC-14 references fail because the flag is on, stop and ask Nam Tran before re-recording them.
- [X] T030 [US4] `npm run check:ui` (0 in U1–U5 for new code, no total rises) and `npm run check:i18n`.
- [X] T031 [US4] Close the slice: `npm test` green with no RED test left (T016, T017–T019 green; the method route test T049 is not written yet); build-log entry with commit hash and §3 rows for SC-17 gaps; ai-use-log row; quickstart Slice 2 steps 1–8 written as `M3C-04` … `M3C-09` in docs/test/tester-backlog.md, *assigned to Tester*, not run. Commit `feat(M3): compare up to four locations`.

---

## Phase 5: Slice 3 — Shortlist (US-4 Scenario 2, FR-018, BR-008, P2)

**Goal**: an `owner` or `edit` member sets a location as primary or backup; the M0 *Locations* gauge rises.

**Independent test**: `POST /api/projects/:id/shortlist` on the seed and the PGlite function; quickstart Slice 3 offline parts.

### Tests first (RED)

- [X] T032 [P] [US4] Write tests/unit/m3-migration-shortlist.test.js (FR-018, decisions 8, 9, 10, data-model §4) on supabase/migrations/20261223000100_m3_compare_province.sql:
  - static: the file is new and only adds (no `ALTER`/`DROP` of an existing object), `app_set_shortlist` is `SECURITY DEFINER` with a fixed `search_path`, `EXECUTE` revoked from `PUBLIC, anon` and granted to `authenticated`;
  - PGlite with the schema and the seed: rules 1–7 of data-model §4 in order (401, 403 for a `view` member, 422 role, 404 / 409, update not duplicate, one primary with `demoted_location_id`, `locations_score` returned). Run: RED.
- [X] T033 [P] [US4] Write tests/contracts/shortlist-api.test.js (contract shortlist-api, US-4 Sc2, FR-018): Lena Park on *The Last Ferry* sets Tràng An as primary → 200 with `shortlist_id`, `role`, and `locations_score` equal to the value computed in the test from the project's shortlist rows (50 + 25 × has_primary + 25 × has_backup) and higher than before (US-4 Sc2); a second primary demotes the first (`demoted`); `view` member 403; guest 401; bad role 422; unpublished 409; no `DELETE` handler (405, decision 10); `GET` lists the project's rows with `published`. Run: RED.
- [X] T034 [P] [US4] Write tests/unit/compare-shortlist-mode.test.js (BR-008, FR-018): in project mode (`project=`), `buildComparison` keeps an unpublished shortlisted location (*Cửa Vạn* of *Quiet Harbour Blues*, from the seed CSVs) with `published: false` → *No longer published*; set buttons are enabled for `owner` / `edit`, disabled with a reason for `view`; a guest gets the sign-in link with `next=` keeping `ids`, query and `project=`. Run: RED.
- [X] T035 [P] [US4] Write tests/unit/dashboard-compare-link.test.js (FR-018, plan Summary *From SC-12*): app/projects/[id]/dashboard-view.js gives the *Locations* gauge a separate `compareHref` `/locations/compare?project=<id>` when the project has shortlist rows; the existing action object stays `{ href: '/locations/match', … }` (old test `tests/unit/dashboard-view.test.js:66`). Run: RED.
- [X] T036 [P] [US4] Write tests/rls/m3-compare-rls.test.js (member fixtures only; online, run by Nam Tran): a member cannot set a shortlist on another project; a `view` member is refused; RLS of `project_shortlist` unchanged. Not run by the agent (needs `.env`).

### Code

- [X] T037 [US4] Create supabase/migrations/20261223000100_m3_compare_province.sql with `app_set_shortlist(p_project uuid, p_location uuid, p_role text)` and its grants (R6, data-model §4). Turns T032 green.
- [X] T038 [US4] Create lib/db/shortlist.js, lib/db/sqlite/shortlist.js (node:sqlite twin in one transaction, same rules and errors) and lib/db/supabase/shortlist.js (RPC `app_set_shortlist`) (FR-018).
- [X] T039 [US4] Create app/api/projects/[id]/shortlist/route.js (`GET`, `POST`; no `DELETE`) (contract shortlist-api). Turns T033 green.
- [X] T040 [US4] Project mode of SC-17 in lib/db/compare.js and its twins, lib/locations/compare.js and app/locations/compare/compare-client.js: load the project's shortlist, *Set as primary* / *Set as backup*, success strip naming the demoted location, *No longer published* column (BR-008). Turns T034 green.
- [X] T041 [US4] Add `compareHref` to the *Locations* gauge in app/projects/[id]/dashboard-view.js and show it in app/projects/[id]/dashboard-client.js (keys `dashboard.compare_shortlist`). Turns T035 green; `tests/unit/dashboard-view.test.js` stays green.
- [X] T042 [US4] Keys `compare.set.*`, `compare.unpublished` in lib/i18n/vi.json and lib/i18n/en.json.
- [X] T043 [US4] Capture SC-17 in project mode (member with set buttons; `view` member with disabled buttons and reason; no write) at 4 widths in tests/visual/compare.spec.js. Second run passes.
- [X] T044 [US4] `npm run check:ui` and `npm run check:i18n`.
- [X] T045 [US4] Close the slice: `npm test` green with no RED test left (T032–T035 green; T036 is online only); build-log entry with commit hash; ai-use-log row; quickstart Slice 3 steps 1–5 written as `M3C-10` … `M3C-14` in docs/test/tester-backlog.md, *assigned to Tester*, not run; a row for Nam Tran: `npx supabase db push --remote`, reseed, `npm run test:rls`, `npm run check:supabase`. Commit `feat(M3): shortlist primary and backup from the comparison`.

---

## Phase 6: Slice 4 — Provincial readiness (US-5, FR-019, FR-020, BR-006, BR-007, P3)

**Goal**: SC-18 shows the index from C1–C4 with sample sizes to signed-in users; the method page is public; old names redirect.

**Independent test**: the view on the seed (US-5 Sc2) and on an in-test fixture (US-5 Sc1); `GET /api/provinces/:slug`.

### Tests first (RED)

- [X] T046 [P] [US5] Write tests/unit/province-readiness-view.test.js (FR-019, BR-007, decisions 1, 2, 5; data-model §5) on the node:sqlite view with the seed. Expected values are computed in the test from the location, authority_contact, organisation and province_notice seed CSVs:
  - C1: n = locations with `intake_status` `awaiting_contact` or `published` (an `unpublished` one is left out, BR-008); raw = % published; score = raw;
  - C2: n = published; raw = mean % of the 9 columns not NULL, with `[]` in `months_to_avoid` / `rainy_months` counted as a value (Cái Răng, Tam Cốc); score = raw;
  - C3: n = active organisations with `verified_until` ≥ today listing the `province_id` in `provinces`; raw = that count (= n); score = min(raw / 5, 1) × 100;
  - C4: n = notices with `delivery_status = 'downloaded'`; raw = % with a `response`; score = raw;
  - n = 0 → raw and score NULL, left out of `components_used`; `cN_small` = n < 10;
  - `readiness_index` is stored as NUMERIC(5,2) (spec FR-019);
  - **US-5 Sc2**: Ninh Bình has `enough_data` false and `readiness_index` NULL; Hải Phòng has `c1_n` = `c2_n` = 0;
  - no seed province has `enough_data` true. Run: RED.
- [X] T047 [P] [US5] Write tests/unit/province-readiness-fixture.test.js (**US-5 Sc1**, FR-019, decisions 1, 2; the seed is not changed). The fixture is in **Ninh Bình**, as in the scenario text: in `before()`, insert into the in-memory node:sqlite database **3 published locations of Ninh Bình** (each created `awaiting_contact`, given a verified authority contact with `verified_at` within the last 12 months, then published, so `trg_location_publish_needs_contact` is respected). With the 2 seed locations (*Tràng An*, *Tam Cốc*) Ninh Bình then has 5 verified locations. In `after()`, delete every inserted row. Assert:
  - `enough_data` true; `components_used` = k; `readiness_index` = Σ(score × 25) / (25 × k) computed in the test from the seed CSVs plus the fixture, compared at 2 decimals (NUMERIC(5,2)); the page model shows it rounded to 1 decimal;
  - each component carries `raw`, `score`, `n`, `small_sample` (C3 `raw` is a count; the others a percentage);
  - with only 2 fixture locations (4 verified) → `readiness_index` NULL, *not enough data*;
  - with the 3 fixture contacts dated 13 months ago → `fresh_contact` equals the value computed in the test from the seed contacts of Ninh Bình (so the case stays right whatever the seed dates); when false, `readiness_index` is NULL;
  - after the test the seed row counts of `location` and `authority_contact` are unchanged. Run: RED.
- [X] T048 [P] [US5] Write tests/unit/m3-migration-province.test.js (FR-019, R9, decision 3): on PGlite the view in supabase/migrations/20261223000100_m3_compare_province.sql gives the same rows as the node:sqlite view on the seed and on the T047 fixture (computed columns compared, `computed_at` excluded); `SELECT` granted to `authenticated` only, refused for `anon`; the file still only adds. Run: RED.
- [X] T049 [P] [US5] Write tests/unit/m3-route-order-method.test.js (R3, FR-019, SR-193): the static folder `app/provinces/method/page.js` exists next to `app/provinces/[slug]/`, so Next.js resolves it first, and `method` is not a province slug in the province seed CSV. Run: RED. Turned green by T060.
- [X] T050 [P] [US5] Add the province cases to tests/rls/m3-compare-rls.test.js (FR-019, BR-007, Q4, decision 3), before T056: a guest client with the publishable key reads `v_province_readiness` and gets 0 rows or a permission error; a signed-in member fixture reads it and gets 34 rows. **Run with `npm run test:rls` by Nguyễn Trần Nam** after the migration is pushed; not run by the agent (needs `.env`).
- [X] T051 [P] [US5] Write tests/contracts/province-api.test.js (contract province-api, FR-019, FR-020, BR-006, BR-007, decisions 3, 4, 15):
  - guest → 401 `UNAUTHENTICATED`, body has no province, readiness or component field;
  - signed in → 200 with the contract shape, 4 components in order, each `{ key, raw, score, n, small_sample }`, `index` a number with at most 2 decimals or null, `trend: { shown: false, reason: 'not_enough_history' }`, `method_href: '/provinces/method'`;
  - unknown slug → 404; an old name (*Quảng Nam*) → 308 to Đà Nẵng with `from=`, also for a guest (redirect before the sign-in check, BR-006);
  - `featured` ≤ 4, ordered by distinct `location_interest.project_id` descending then name (computed from the seed CSV);
  - `suppliers` active with valid badge; `region_peers` same `region`. Run: RED.
- [X] T052 [P] [US5] Write tests/unit/province-view.test.js (FR-019, FR-020, Q4, SR-192, SR-193) for a new pure module app/provinces/[slug]/province-view.js:
  - index NULL → *—* and *Not enough data yet* (US-5 Sc2);
  - the index shown rounded to 1 decimal (stored NUMERIC(5,2)); *computed from k / 4 components*; each component shows its raw value (a percentage, or for C3 a number of organisations), its score 0–100 and n; *small sample* as text where n < 10; *—* for a component with n = 0;
  - trend panel text *Not enough history to draw a trend yet* (decision 4);
  - the guest model holds no index or component value (Q4);
  - the method page model lists the 4 components, 25 % weights, re-weighting over k, the condition (5 verified locations, contact within 12 months) and the *small sample* rule (US-5 Sc1 *calculation method*). Run: RED.
- [X] T053 [P] [US5] Write tests/unit/compare-row-readiness.test.js (FR-017 row 8, FR-019): for a signed-in caller row 8 of `buildComparison` carries the province's `readiness_index` (shown rounded to 1 decimal), `components_used` and `small_sample`, or `reason: 'not_enough_data'` (no `method_pending`). Run: RED.

### Code

- [X] T054 [US5] Create lib/db/province-readiness-view.sql (one body, decision 1, data-model §5) and a renderer lib/provinces/render-view.js modelled on lib/readiness/render-view.js (placeholders for today, *12 months ago* and *province id in a JSON array* per dialect).
- [X] T055 [US5] Create the node:sqlite view `v_province_readiness` in lib/db/client.js next to `v_project_readiness`. Turns T046 and T047 green.
- [X] T056 [US5] Add `v_province_readiness` (rendered `postgres`) and `GRANT SELECT … TO authenticated` to supabase/migrations/20261223000100_m3_compare_province.sql **only if Nam Tran has not pushed it yet** (ask). If it was pushed after T045, put the view in a new file supabase/migrations/20261224000100_m3_province_readiness.sql instead and point T048 at it (old migrations are never edited). Turns T048 green; T050 is run online by Nguyễn Trần Nam.
- [X] T057 [US5] Add `getProvincePage(slug, { signedIn })` to lib/db/provinces.js (keep `listProvinces` unchanged) with twins lib/db/sqlite/provinces.js and lib/db/supabase/provinces.js: the view row, featured (decision 15), suppliers (`org_name` as `name`), region peers, old-name lookup in `merged_from` (BR-006).
- [X] T058 [US5] Create app/api/provinces/[slug]/route.js (`GET`; 308 before the sign-in check; 401 for guests) (contract province-api). Turns T051 green.
- [X] T059 [US5] Create app/provinces/[slug]/province-view.js (pure) and wire row 8 of lib/locations/compare.js to the view. Turns T052 and T053 green.
- [X] T060 [US5] Create the public page app/provinces/method/page.js (*How the index is calculated*: formula, weights, condition, small sample; SR-193). Turns T049 green.
- [X] T061 [US5] Create SC-18 app/provinces/[slug]/page.js and app/provinces/[slug]/province.module.css (screen rules 1–5; FR-019, FR-020): a guest gets the public facts read on the server (name, merger note, *View n locations in …*) and a sign-in prompt, with no index in the page source; a signed-in user gets the index or *—* with *Not enough data yet*, the index rounded to 1 decimal, C1–C4 each with raw value, score and n, *small sample*, the hidden-trend notice, the link to `/provinces/method`, featured locations, suppliers and other provinces of the region; old slug → redirect with the merger line (SR-194).
- [X] T062 [US5] SC-16 #11 province block (signed-in only, same values as SC-18, SR-112) in app/locations/[slug]/page.js.
- [X] T063 [US5] Keys `province.*` in lib/i18n/vi.json and lib/i18n/en.json.
- [X] T064 [US5] Capture SC-18 (guest, member *Not enough data yet* with the hidden trend) and `/provinces/method` at 4 widths in a new file tests/visual/province.spec.js. Second run passes.
- [X] T065 [US5] `npm run check:ui` and `npm run check:i18n`.
- [X] T066 [US5] Close the slice: `npm test` green with no RED test left (T046–T049 and T051–T053 green; T050 is online only); build-log entry with commit hash and §3 rows for SC-18 gaps; ai-use-log row; quickstart Slice 4 steps 1–5 written as `M3C-15` … `M3C-21` in docs/test/tester-backlog.md, *assigned to Tester*, not run. The row for step 5 (US-5 Sc1 in the browser) carries the note *seed chưa có tỉnh đủ dữ liệu*. Commit `feat(M3): provincial readiness index and province page`.

---

## Phase 7: Polish and cross-cutting

- [X] T067 [P] *Written, not run (Nam Tran runs it, M3C-N1).* Write tests/perf/m3-compare-timing.test.js (plan *Performance Goals*), **outside the `npm test` globs** and skipped unless `RUN_PERF=1`: `GET /api/locations/compare` with 4 ids and `GET /api/provinces/ninh-binh` (signed in) answer in under 1 s on the seed. Run with `RUN_PERF=1 node --import ./scripts/test-env.mjs --test tests/perf/m3-compare-timing.test.js`; record the measured times in docs/build/build-log.md; fix if over.
- [X] T068 Full offline run, results with counts in docs/build/build-log.md:
  - `npm test`, `npm run build`, `npm run build:ci-check` (`/locations/compare`, `/provinces/method`, `/provinces/[slug]` in the route list);
  - `npm run check:i18n`, `npm run check:ui` (no total above `docs/design/ui-baseline.json`; lower the baseline only if totals fell);
  - `npm run test:visual` alone after the build (0 red);
  - `uv run tools/start_feature.py --check`, `python3 tools/build_supabase.py --check`, `python3 data/seed/generate_seed.py && python3 data/seed/check_seed.py`, `python3 data/schema/load_check.py` (PASS; `git status` shows no change under `data/`, `docs/spec/`, `docs/screens/`).
- [X] T069 *assigned to Tester (`M3C-22` in docs/test/tester-backlog.md), not run.* SC-004 private-window source check on `/locations/compare` and `/provinces/ninh-binh`: no authority phone or email, no index value for a guest (FR-015, Q4).
- [X] T070 *assigned to Tester (`M3C-23`), not run.* SC-001 timed task: from a scene description to a shortlist of three places in under 10 minutes, with seed producers.
- [X] T071 Online steps for Nam Tran (row `M3C-N1`) (not run by the agent), one row in docs/test/tester-backlog.md: `npx supabase db push --remote`, `node scripts/seed-supabase.mjs --reset`, `npm run test:rls` (including tests/rls/m3-compare-rls.test.js), `npm run check:supabase`.
- [X] T072 Close the feature: build-log entry (all commit hashes, open Tester rows `M3C-01` … `M3C-23`), ai-use-log row (reviewer cell empty), docs/build/known-limitations.md still lists the comparison PDF; nothing pushed. Commit `docs(M3): close 011-m3-compare, scenarios assigned to Tester`. *Committed with Nam Tran's message `feat(M3): compare, provincial index, scene criteria change` (prompt of 29/12/2026).*

---

## Dependencies and execution order

- **Phase 1 → Phase 2 → slices.** T004 (reserved slug) before T026 and T061.
- **Slice 1 (US1)** depends only on Phase 2 and can ship alone (MVP).
- **Slice 2 (US4 Sc1)** after Phase 2; independent of slice 1.
- **Slice 3 (US4 Sc2)** after slice 2 (it extends SC-17 and lib/locations/compare.js).
- **Slice 4 (US5)** after slice 2 for row 8 (T053, T059) and after slice 3 for the shared migration file (T056 appends to the file of T037). Without slice 3, T056 creates the file instead.
- **Within each slice**: tests (RED) → lib → db twins → API → screen → i18n → capture → check:ui / check:i18n → close.
- **Polish** after all slices.

### Parallel examples

```text
Slice 1:  T005 ‖ T006 ‖ T007   →  T008 → T009 → T010 → T011 → T012 → T013 → T014 → T015
Slice 2:  T016 ‖ T017 ‖ T018 ‖ T019   →  T020 ‖ T021 ‖ T022 → T023 → T024 ‖ T025 → T026 → T027 → T028 → T029 → T030 → T031
Slice 3:  T032 ‖ T033 ‖ T034 ‖ T035 ‖ T036  →  T037 → T038 → T039 → T040 ‖ T041 → T042 → T043 → T044 → T045
Slice 4:  T046 ‖ T047 ‖ T048 ‖ T049 ‖ T050 ‖ T051 ‖ T052 ‖ T053  →  T054 → T055 → T056 → T057 → T058 → T059 → T060 ‖ T062 → T061 → T063 → T064 → T065 → T066
```

## Coverage: rules and scenarios → tests (written first) → code

| Rule / scenario | Test (RED first) | Code |
|---|---|---|
| FR-012 (SC-15 catalogue, SR-092, SR-093) | T005, T006, T007 | T008–T011 |
| FR-016 (max 4, remembered), edge case fifth refused | T016, T017, T019 | T020, T023–T026 |
| FR-017, **US-4 Sc1** (8 rows, never empty) | T018, T019 | T021, T026 |
| **BR-003** (missing data never counts) | T018 | T021 |
| FR-018, **US-4 Sc2** (primary, gauge rises) | T032, T033, T035, T036 | T037–T041 |
| **BR-008** (unpublished kept in shortlist and C1) | T034, T046 | T040, T054 |
| FR-019, **BR-007** (platform data, sample sizes) | T046, T048, T050, T051, T052 | T054–T059 |
| **US-5 Sc1** (Ninh Bình: index, components, sample sizes, method) | T047, T052, T049 | T054, T055, T059, T060 |
| **US-5 Sc2** (*—*, *Not enough data yet*) | T046, T052 | T055, T059, T061 |
| FR-020, **BR-006** (province page, old slugs redirect) | T051 | T057, T058, T061 |
| Q4 / decision 3 (signed-in only, guest 401) | T018, T019, T048, T050, T051, T052 | T021, T056, T058, T061 |
| Decisions 4, 8, 9, 10, 15 | T052, T032, T033, T051 | T059, T037, T039, T057 |
| R3 reserved slug and route order | T003, T016, T049 | T004, T023, T026, T060 |

## Implementation strategy

1. **MVP**: Phases 1–3 (slice 1, SC-15 catalogue): the open P1 work of US-1. Stop with green tests, `check:ui`, `check:i18n` and the 4-width capture; Tester rows written.
2. **Increment 2**: slice 2 (compare) with the flag on.
3. **Increment 3**: slice 3 (shortlist) and the migration; Nam Tran pushes it and runs `test:rls`.
4. **Increment 4**: slice 4 (provincial readiness) appended to the same not-yet-pushed migration, or a second new migration if the first was already pushed (old migrations are never edited).
5. Each slice ends with one commit and its build-log and ai-use-log rows. No `git push` by the agent.
