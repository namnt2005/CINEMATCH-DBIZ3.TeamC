# Implementation Plan: compare and shortlist, provincial readiness, SC-15 catalogue (M3)

**Branch**: `011-m3-compare` | **Date**: 23/12/2026 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011-m3-compare/spec.md` (snapshot of `docs/spec/spec-M3.md`; `start_feature.py --check` OK). Scope given by Nam Tran on 23/12/2026:

- US-4 (compare up to 4 locations and shortlist, SC-17, flag `COMPARE_AND_SHORTLIST` on);
- US-5 (provincial readiness, SC-18);
- the remaining SC-15 work for FR-012: change a criterion to another catalogue value, and *Change* on the mapping line, with the extraction API returning the catalogue from `config/scene-catalog.json` (build-log §3 row 93).

## Summary

**Compare (US-4 Scenario 1).** A producer ticks *Compare* on up to four SC-14 cards or presses *Add to comparison* on SC-16.

- **Basket**: the selection is a list of slugs kept in the browser session. A fifth is refused with a clear message.
- **Opening**: *View comparison* opens `/locations/compare?ids=…`, a static route that Next.js resolves before `/locations/[slug]`.
- **Table**: SC-17 shows the locations side by side. Eight criteria rows come in the fixed order of the SC-17 mockup:
  1. visual fit;
  2. crew;
  3. night shooting;
  4. truck access;
  5. lodging;
  6. weather in the shooting month;
  7. permit;
  8. provincial readiness.
- **Cells**: every cell of rows 1–7 is *meets*, *caution* or *to verify*, never empty. Missing data reads *to verify* and never counts for or against (BR-003).
- **Score**: the match score is the existing deterministic scorer, the same as SC-14.

**Shortlist (US-4 Scenario 2).** A signed-in `owner` or `edit` member sets a location as primary or backup of a project.

- **Write path**: one `SECURITY DEFINER` function with a node:sqlite twin.
- **Effect**: the M0 *Locations* gauge rises at once, because `v_project_readiness` already reads `project_shortlist`.
- **From SC-12**: the gauge opens SC-17 on the project's shortlist. A shortlisted location that is no longer published keeps its column (BR-008).

**Province page (US-5).** `/provinces/[slug]` (SC-18) shows a province from the new view `v_province_readiness` (platform data only, BR-007):

- the readiness index from four components C1–C4 (25 % each), each with its raw value, score and sample size;
- the condition for a score (≥ 5 verified locations and ≥ 1 authority contact verified in the last 12 months);
- featured locations, suppliers and the other provinces of the region;
- a redirect from pre-2025 names.

The index and its components go **only to signed-in users**, always with sample sizes (Clarifications Q4); the API answers 401 to guests, and a guest sees only the public facts of the province. The formula was decided by Nam Tran on 23/12/2026 (provisional, see *Decisions taken for this plan*) and is published on the public page `/provinces/method` (SR-193). **US-5 Scenarios 1 and 2 are built.** No seed province meets the condition, so Scenario 1 is tested with an in-test fixture and the seed is not changed.

**SC-15 catalogue.** The extraction answer gains a `catalog` field with the four chip groups, so a chip can be changed to another catalogue value. The mapping warning keeps its line and offers *Change* (SR-092, SR-093).

**In this plan**:
- Requirements: FR-012 (SC-15 part), FR-016, FR-017, FR-018, FR-019, FR-020.
- Rules: BR-003, BR-006, BR-007, BR-008 (shortlist and compare display).
- Scenarios: US-4 Scenarios 1–2, US-5 Scenarios 1–2.
- Screens: SC-17, SC-18 and its method page `/provinces/method`; SC-15 interactions 3 and 5; the SC-14 compare checkbox and tray (#9, #12); SC-16 *Add to comparison* (#13) and province block (#11).

**Not in this plan**:
- the quarterly trend: hidden with *Not enough history to draw a trend yet* until ≥ 2 quarters of history exist (decision 4);
- the comparison PDF: later, recorded in `docs/build/known-limitations.md` (decision 11);
- removing a location from a shortlist: no such action; *Remove* on SC-17 only takes a location out of the comparison tray (decision 10).

## Decisions taken for this plan

Decided by **Nguyễn Trần Nam, 23/12/2026, provisional until VFDA confirms**. They answer [research.md](research.md) *Open questions* 1–15 (column *Decision*) and are **not** written into `tools/decisions.py`.

1. **Provincial index** (`v_province_readiness`, R8). Four components, 25 % each:
   - **C1 Verified locations**: % of published locations among the province's locations with `intake_status` `awaiting_contact` or `published`; n = those locations (`unpublished` left out, BR-008; refined 23/12/2026).
   - **C2 Data completeness**: mean % of the nine logistics and season columns holding a value (`crew_capacity`, `airport_km`, `lodging_20km`, `truck_access`, `grid_power`, `months_to_avoid`, `rainy_months`, `night_shooting_allowed`, `permit_complexity`) over published locations; n = published locations. Only NULL is no value; `[]` in the two month lists counts as a value (*no month*). The decision says *nearest_airport*; the column in `data/` is `airport_km`.
   - **C3 Verified partners**: min(VFDA Verified organisations still valid that serve the province / 5, 1) × 100; n = those organisations.
   - Each component returns `raw` (the original measure: a percentage, or for C3 the number of organisations), `score` (0–100, the value weighted 25 %), `n` and `small_sample`. `readiness_index` is NUMERIC(5,2) as in spec FR-019 and is shown rounded to 1 decimal.
   - **C4 Province response**: % of downloaded province notices with a recorded response; n = downloaded notices.
   - A component with n = 0 shows *—*, is left out, and the index is re-weighted over the k remaining components, labelled *computed from k / 4 components*.
   - **Condition for a score**: ≥ 5 verified locations **and** ≥ 1 authority contact verified in the last 12 months; otherwise *—* and *Not enough data yet*.
   - n < 10 is labelled *small sample*.
   - The public page *How the index is calculated* (`/provinces/method`) gives the formula, the weights and the condition.
2. **Threshold**: 5 verified locations.
3. **Who sees the index**: every signed-in user; a guest gets 401 from the API.
4. **Trend**: hidden until ≥ 2 quarters of history exist; the panel shows *Not enough history to draw a trend yet*.
5. **Computed on read** (a view).
6. Cell states for `no`, `medium`, `high`: as R4 (agreed).
7. *to verify* in rows 1–7 and *—* for numbers (agreed).
8. One primary per project; the old primary becomes backup (agreed).
9. Only `owner` and `edit` members change the shortlist (agreed).
10. **No removal from the shortlist**; *Remove* on SC-17 only takes a location out of the comparison tray.
11. **Comparison PDF**: later, recorded in `docs/build/known-limitations.md`.
12. Availability as a label under the name (agreed).
13. The four chip groups are editable on SC-15 (agreed).
14. **Frames**: build from the Screen Spec mockups and tokens; each gap is recorded in build-log §3.
15. **Featured locations**: by number of distinct projects interested (`location_interest`), descending, then by name; at most 4.

**Seed data**: not changed. US-5 Scenario 1 is checked by a fixture created in the test (5 locations of one province, with a contact verified in the last 12 months) and removed after it. The browser scenario goes to the Tester with the note *seed chưa có tỉnh đủ dữ liệu* (no seed province has enough data).

## Technical Context

**Language/Version**: JavaScript (ES modules) on Node.js 22+, Next.js 14 App Router (AGENTS.md §2); SQL for SQLite 3 and PostgreSQL 17.

**Primary Dependencies**: existing only — Next.js, React, `@supabase/supabase-js`, `@supabase/ssr`, `node:sqlite`, `pg`; `lib/scoring/engine.js` (scorer), `lib/catalog/validator.js` (catalogue), `lib/readiness/render-view.js` (one SQL body for both databases). **No new dependency.**

**Storage**:
- **Read**: `location`, `location_image`, `authority_contact`, `province`, `project`, `project_member`, `v_project_readiness` (M0), `organisation` (M4), `province_notice`, `location_interest` (M7), `public_holiday` (SYS).
- **Written**: only `project_shortlist`, through `app_set_shortlist`.
- **New in one migration** (`supabase/migrations/20261223000100_m3_compare_province.sql`): the function `app_set_shortlist` and the view `v_province_readiness` (granted to `authenticated` only). Each has a node:sqlite twin.
- **Unchanged**: no table or column added, nothing changed in `data/`, no old migration edited.

**Testing**: `node --test` offline (sqlite + seed; Supabase through `tests/contracts/supabase-fake.js`), the PGlite check of the new migration in `tests/unit/m3-migration-*.test.js` (as M7 and M10), `npm run test:rls` with a new member-only file `tests/rls/m3-compare-rls.test.js` (online, Nam Tran), `npm run test:visual` at 360 / 390 / 768 / 1440, browser walk-through by the Tester.

**Target Platform**: web, desktop and phone (minimum 360 px).

**Project Type**: web application (Next.js pages and Route Handlers in one repository).

**Performance Goals**:
- SC-001 of M3: from a scene description to a shortlist of three places in under 10 minutes.
- The compare and province APIs answer in under 1 s on the seed, as the M4 APIs did (timed in the closing task).

**Constraints**:
- **Routing**: `/locations/compare` and `/api/locations/compare` resolve before `[slug]`; `compare` is a reserved location slug.
- **Basket limit**: max 4 locations, refused clearly at every entry point; more than 4 ids in the address are cut to 4 with a notice; the API answers 422.
- **Cells**: never empty; missing data is *to verify* and never counts (BR-003, SR-182).
- **Index access**: signed-in only (guest 401), always with sample size, n < 10 labelled *small sample* in text (Q4, BR-007, SR-192). The formula and weights are the decided ones (decision 1), published on `/provinces/method`.
- **Old slugs**: redirect to the merged province (BR-006, SR-194).
- **Shortlist writes**: only through the function; at most one primary per project (decision 8). An unpublished location stays in a shortlist with *No longer published* (BR-008).
- **SC-15 edits**: only catalogue values can be chosen; a mapping is never silently dropped (SR-093).
- **UI**:
  - only `app/components/ui/`, CSS Modules and tokens; every text from `lib/i18n` (vi + en);
  - `<table>` with `<th scope>`; the SC-17 table scrolls in its own frame with the criteria column pinned (SR-185);
  - no sideways scrolling of the page at 360 px; `check:ui` at or below its baseline.
- **Project rules**: secrets only in `.env`; no push.

**Scale/Scope**:
- **Seed**: 11 locations (9 published), 34 provinces (none with 5 verified locations, so no seed province gets a score), 9 shortlist rows.
- **New code**: 3 new pages (`/locations/compare`, `/provinces/[slug]`, `/provinces/method`), 3 changed pages (SC-14, SC-15, SC-16), 4 API routes (compare, shortlist GET/POST, province) plus one additive field on extract-scene, 1 migration (1 function, 1 view), ~60 i18n keys.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| **I. Spec is the source of truth** | Built from FR-012, FR-016..FR-020, BR-003, BR-006..BR-008, Clarifications Q3, Q4 and the Screen Specs. Every point they leave open was a research Open question, now decided by Nam Tran (23/12/2026, provisional until VFDA confirms); nothing is invented. The index formula is the decided one (decision 1), not the agent's. Data structures come from `data/` unchanged; the view `v_province_readiness` is the Plan-step object named in `data/data-model-M3.md` §7. | Pass |
| **II. Business rules test-first** | Tests are written and seen failing before code: BR-003 (every row and the *to verify* state, score unchanged by missing data), BR-006 (old slug redirect), BR-007 (platform-only components with sample sizes, guest 401), BR-008 (unpublished shortlisted column); US-4 Scenarios 1–2, US-5 Scenarios 1 (in-test fixture) and 2; the index formula (C1–C4, k / 4, condition, small sample); edge case *fifth location refused*; FR-012 catalogue (only catalogue values, mapping kept). | Pass |
| **III. Thin vertical slices** | Order P1 → P3:<br>• slice 1, SC-15 catalogue (the open P1 work of US-1, FR-012);<br>• slice 2, US-4 Scenario 1 (basket, tray, SC-17 table, flag on);<br>• slice 3, US-4 Scenario 2 (shortlist write and gauge);<br>• slice 4, US-5 (view, SC-18, method page, SC-16 block).<br>Each slice ends with its tests, `check:ui`, `check:i18n`, captures at 4 widths and its quickstart slice. | Pass |
| **IV. Synthetic data, no secrets** | Seed only; test fixtures for a 5-location province live in memory in `tests/`, never in `data/`; no personal data in the basket or the comparison; no key in any file. | Pass |
| **V. Humans approve** | Branch `011-m3-compare`; Open questions decided by Nam Tran, provisional until VFDA confirms; the push, reseed, `test:rls` and `check:supabase` by Nam Tran; the browser scenarios by the Tester; no push or merge by the agent. | Pass |

*Re-check after Phase 1 design*: **Pass**.
- No new dependency, table or column. One additive migration.
- The extract-scene change is additive, so no old test changes.
- The RLS policies of `project_shortlist` are unchanged; writes go through a function.
- The index uses the decided weights and condition (decision 1); the seed is not changed.
- The deviations are decided: *to verify* vs *—* (7), PDF later (11), trend hidden (4).

## Project Structure

### Documentation (this feature)

```text
specs/011-m3-compare/
├── spec.md              # snapshot of docs/spec/spec-M3.md (read-only)
├── plan.md              # this file
├── research.md          # R1–R14 and Open questions 1–15 with decisions
├── data-model.md        # entities read/written, basket, comparison, shortlist rules, v_province_readiness
├── quickstart.md        # offline checks and slices 1–4
├── contracts/
│   ├── compare-api.contract.md
│   ├── shortlist-api.contract.md
│   ├── province-api.contract.md        # also the page routes
│   └── extract-scene-catalog.contract.md
└── tasks.md             # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
app/
├── locations/
│   ├── feature-flags.js                 # COMPARE_AND_SHORTLIST = true (slice 2)
│   ├── locations-client.js              # SC-14 #9 Compare checkbox, #12 tray
│   ├── locations.module.css
│   ├── match/match-view.js, page.js     # SC-15 chip change and Change (slice 1)
│   ├── [slug]/page.js                   # SC-16 #13 Add to comparison, #11 province block
│   ├── [slug]/add-to-compare.js         # SC-16 #13 client button (basket)
│   └── compare/                         # SC-17 (static, before [slug])
│       ├── page.js                      # server: reads ids, query, project=
│       ├── compare-client.js            # table, legend, set buttons, notices
│       └── compare.module.css
├── provinces/
│   ├── method/page.js                   # public: formula, weights, condition (static, before [slug])
│   └── [slug]/
│       ├── page.js                      # SC-18 (guest: public facts only; old slug → redirect)
│       ├── province-view.js             # pure display rules (index 1 decimal, k / 4, small sample, guest model)
│       └── province.module.css
├── projects/[id]/
│   ├── dashboard-view.js                # SC-12: separate compareHref on the Locations gauge (action unchanged)
│   └── dashboard-client.js              # shows the compare link
└── api/
    ├── locations/compare/route.js       # GET (static, before [slug])
    ├── locations/extract-scene/route.js # + catalog
    ├── projects/[id]/shortlist/route.js # GET, POST
    └── provinces/[slug]/route.js        # GET
lib/
├── locations/basket.js                  # add / remove / fromAddress, max 4
├── locations/compare.js                 # 8 rows, states, notes (pure)
├── catalog/validator.js                 # + catalogForClient()
├── db/compare.js, db/sqlite/compare.js, db/supabase/compare.js
├── db/shortlist.js, db/sqlite/shortlist.js, db/supabase/shortlist.js
├── db/provinces.js                      # existing listProvinces unchanged; + getProvincePage
├── db/sqlite/provinces.js, db/supabase/provinces.js   # new twins of getProvincePage
├── db/province-readiness-view.sql       # one body, rendered per database
├── provinces/render-view.js             # renders the view body for sqlite / postgres (as lib/readiness/render-view.js)
├── db/admin-locations.js                # reserved slug `compare` (R3)
└── i18n/en.json, vi.json                # compare.*, province.*, match.change.*
supabase/migrations/20261223000100_m3_compare_province.sql   # app_set_shortlist, v_province_readiness, grants
tests/
├── unit/        compare-basket, compare-rows (BR-003), province-readiness-view, province-readiness-fixture (Ninh Bình),
│                m3-reserved-slug, m3-route-order, m3-route-order-method,
│                m3-migration-shortlist, m3-migration-province (static + PGlite, as tests/unit/m10-migration-*.test.js)
├── contracts/   compare-api, shortlist-api, province-api, extract-scene-catalog
├── perf/        m3-compare-timing.test.js (only with RUN_PERF=1; not in npm test)
├── rls/         m3-compare-rls.test.js (member fixtures only; online, npm run test:rls by Nguyễn Trần Nam)
└── visual/      match-edit.spec.js (SC-15 edited criteria), compare.spec.js, province.spec.js
```

**Structure Decision**: The existing single Next.js repository is used, with pages and Route Handlers in `app/` and shared logic and database access in `lib/` (node:sqlite / Supabase twins chosen by `lib/db/source.js`), as in features 001–010. No other project folder is created.

## Known limitations

1. **US-5 Scenario 1 on the seed**: no seed province has 5 verified locations, so every seed province shows *—* and *Not enough data yet*. The scenario is proved by the in-test fixture; the browser scenario is the Tester's, noted *seed chưa có tỉnh đủ dữ liệu*.
2. **Quarterly trend** (SC-18 #4): hidden with *Not enough history to draw a trend yet*. The on-read view keeps no history, so it appears only after a later change stores quarterly values (decision 4).
3. **Comparison PDF** (SC-17 #11): later; recorded in `docs/build/known-limitations.md` (decision 11).
4. **Figma frames** for SC-15, SC-17, SC-18 are not exported, and SC-17 / SC-18 carry *N1 pending* (X-12). The build follows the Screen Spec mockups and tokens, and each gap goes into build-log §3 (decision 14).
5. **Offline mock users**: the offline mock gives a user id only to `vfda_staff`. The shortlist and member captures run with the staff mock and Lena Park's user id (as G-PROJ). Real member, `view` and guest-to-member flows are the Tester's.

## Complexity Tracking

No Constitution violation; nothing to justify.
