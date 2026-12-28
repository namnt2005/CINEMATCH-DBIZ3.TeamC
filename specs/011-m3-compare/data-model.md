# Data model: compare and shortlist, provincial readiness, SC-15 catalogue (M3)

Feature: `011-m3-compare` · Source of truth: `data/data-model-M3.md`, `data/schema/schema-M3.sql` · Decisions: [research.md](research.md)

**No table and no column is added or changed in `data/`.** This feature reads existing tables, writes only `project_shortlist`, and adds:

- one view, `v_province_readiness`, already named as a Plan-step object in `data/data-model-M3.md` §7 (BR-007);
- one function, `app_set_shortlist`.

Both live in a new migration and a node:sqlite twin. Old migrations are not changed.

## 1. Entities read or written

| Entity (table) | Owner | Use here | Columns used |
|---|---|---|---|
| LOCATION (`location`) | M3 | read (published only, except a shortlisted unpublished one, BR-008); `awaiting_contact` and `published` locations of a province for C1 | `location_id`, `slug`, `name_vi`, `name_en`, `province_id`, `scene_types`, `crew_capacity`, `airport_km`, `grid_power`, `night_shooting_allowed`, `truck_access`, `lodging_20km`, `rainy_months`, `months_to_avoid`, `permit_complexity`, `availability`, `intake_status`, `published` |
| LOCATION_IMAGE (`location_image`) | M3 | read: first `approved` photo (SC-17 #3) | `image_url`, `location_id`, `status` |
| AUTHORITY_CONTACT (`authority_contact`) | M3 | read: C1 (verified contact) and the 12-month condition (SR-195) | `location_id`, `verified_at`, `contact_verified` |
| PROVINCE (`province`) | M3 | read: page, region, merger note, old slugs | `province_id`, `name`, `slug`, `region`, `merged_from` |
| PROJECT_SHORTLIST (`project_shortlist`) | M3 | **read and write** (US-4 Scenario 2) | `shortlist_id`, `project_id`, `location_id`, `role` |
| PROJECT, PROJECT_MEMBER | M0 | read: the user's projects, the caller's role | `project_id`, `title`, `shoot_date`; `role` (owner / edit / view) |
| `v_project_readiness` | M0 | read: Locations gauge after a write | `project_id`, `locations_score`, `locations_action` |
| ORGANISATION (`organisation`) | M4 | read: C3, SC-18 #9 | `org_id`, `slug`, `org_name`, `provinces` (JSON array of `province_id`), `org_status`, `verified_at`, `verified_until` |
| PROVINCE_NOTICE (`province_notice`) | M7 | read: C4 (counts only) | `province_id`, `delivery_status`, `response` |
| LOCATION_INTEREST (`location_interest`) | M7 | read: SC-18 #8 order, distinct `project_id` per location (decision 15) | `location_id`, `project_id` |

## 2. Comparison basket (browser only, R1–R2)

| Field | Type | Rule |
|---|---|---|
| `slugs` | `string[]` | 0–4 location slugs, no duplicates, insertion order kept |
| storage | `sessionStorage['cinematch.compare']` | JSON array; a bad value reads as empty |

Operations (pure functions in `lib/locations/basket.js`, tested without a browser):

- `add(slugs, slug)` returns `{ slugs, refused: 'max' | null }`. A fifth slug is refused.
- `remove(slugs, slug)` returns the new list.
- `fromAddress(ids)` keeps the first 4 valid slugs and returns `{ slugs, dropped }`.

There is no database row and no personal data.

## 3. Comparison table (derived per request, R4–R5)

`buildComparison(locations, query, readinessByProvince, signedIn)` returns:

| Field | Type | Notes |
|---|---|---|
| `columns[]` | 2–4 items (0–1 → *Empty* state of SC-17) | one per location, in basket order |
| `columns[].slug`, `name_en`, `name_vi`, `province` | text | SC-17 #3 |
| `columns[].image_url` | text or null | first approved photo; null → placeholder |
| `columns[].availability` | `open` \| `survey_in_progress` \| `paused` | label under the name (decision 12) |
| `columns[].published` | boolean | false → *No longer published* (BR-008) |
| `columns[].score` | 0–100 or null | engine score for the query; null (no query) → *—* (decision 7) |
| `rows[]` | exactly 8, fixed order | `visual_fit`, `crew`, `night`, `truck`, `lodging`, `weather`, `permit`, `province_readiness` |
| `rows[i].cells[j].state` | `meets` \| `caution` \| `to_verify` | rows 1–7; **never empty** (FR-017, SR-182, BR-003) |
| `rows[i].cells[j].note` | i18n key + values | e.g. `compare.note.month_rainy` |
| `rows[7].cells[j]` | `{ index, components_used, small_sample, reason }` | the province's `readiness_index` (§5), shown rounded to 1 decimal; `index` null → *—* with `reason` = `not_enough_data` \| `sign_in` |
| `dropped[]` | slugs | unknown slugs and slugs beyond 4 (R2) |

Mapping of the states: research R4 table.

## 4. Shortlist write (R6)

`app_set_shortlist(p_project uuid, p_location uuid, p_role text)` returns `(shortlist_id, role, demoted_location_id, locations_score)`. Rules, in order:

| # | Rule | Refusal (API) |
|---|---|---|
| 1 | caller signed in | 401 `UNAUTHENTICATED` |
| 2 | caller is `owner` or `edit` member of `p_project` (decision 9) | 403 `FORBIDDEN` |
| 3 | `p_role` ∈ {`primary`, `backup`} (`ck_project_shortlist_role`) | 422 `INVALID_ROLE` |
| 4 | location exists and is published | 404 `LOCATION_NOT_FOUND` / 409 `NOT_PUBLISHED` |
| 5 | an existing `(project, location)` row is updated, never duplicated (decision 10) | — |
| 6 | role `primary`: the project's other primary becomes `backup` and is returned as `demoted_location_id` (decision 8) | — |
| 7 | one transaction; the result carries the new `locations_score` read from `v_project_readiness` | — |

State of one location in one project: *none* → `primary` or `backup`. Then `primary` ↔ `backup`, either by the user or by rule 6. There is no removal from the shortlist (decision 10); *Remove* on SC-17 only changes the browser basket (§2). An unpublished location keeps its row (BR-008).

## 5. `v_province_readiness` (derived, computed on read, R8–R10)

Formula decided by Nguyễn Trần Nam, 23/12/2026, provisional until VFDA confirms (research R8, plan *Decisions taken for this plan* 1). One row per province (34 rows). Platform data only (BR-007).

| Column | Type | Meaning |
|---|---|---|
| `province_id`, `slug`, `name`, `region` | from `province` | |
| `c1_raw` | numeric(5,1) or null | **Verified locations**: % of `c1_n` locations with `intake_status = 'published'` (a published location always has a verified contact, BR-004) |
| `c1_score` | numeric(5,2) or null | = `c1_raw` |
| `c1_n` | integer | locations of the province with `intake_status` ∈ {`awaiting_contact`, `published`}; `unpublished` locations are left out (BR-008) |
| `c2_raw` | numeric(5,1) or null | **Data completeness**: mean, over published locations, of the % of the 9 columns holding a value: `crew_capacity`, `airport_km`, `lodging_20km`, `truck_access`, `grid_power`, `months_to_avoid`, `rainy_months`, `night_shooting_allowed`, `permit_complexity`. Only NULL counts as no value; an empty list `[]` in `months_to_avoid` or `rainy_months` counts as a value (*no month*, as the seed records it) |
| `c2_score` | numeric(5,2) or null | = `c2_raw` |
| `c2_n` | integer | published locations of the province |
| `c3_raw` | integer or null | **Verified partners**: number of organisations counted (= `c3_n`) |
| `c3_score` | numeric(5,2) or null | min(`c3_raw` / 5, 1) × 100 |
| `c3_n` | integer | organisations with `org_status = 'active'`, `verified_until` ≥ today and the province in `provinces` |
| `c4_raw` | numeric(5,1) or null | **Province response**: % of `c4_n` notices with a non-empty `response` |
| `c4_score` | numeric(5,2) or null | = `c4_raw` |
| `c4_n` | integer | notices of the province with `delivery_status = 'downloaded'` |
| `c1_small` … `c4_small` | boolean | n < 10 → *small sample* (SR-192) |
| `components_used` | integer 0–4 | k = components with n > 0; a component with n = 0 has raw and score NULL, shows *—* and is left out |
| `verified_locations` | integer | the C1 numerator: published locations of the province |
| `fresh_contact` | boolean | ≥ 1 contact of the province with `verified_at` in the last 12 months (SR-195) |
| `enough_data` | boolean | `verified_locations` ≥ 5 **and** `fresh_contact` (decision 2) |
| `readiness_index` | **NUMERIC(5,2)** or null (spec FR-019) | Σ(score × 25) / (25 × k) over the k components used, stored with 2 decimals and **shown rounded to 1 decimal**; NULL when `enough_data` is false or k = 0 → *—* and *Not enough data yet* |
| `computed_at` | timestamp | time of reading (decision 5) |

Display: the index rounded to 1 decimal, *computed from k / 4 components* next to it. Every component shows its **raw** value (the original measure: a percentage for C1, C2, C4; a number of organisations for C3), its **score** 0–100 (the value weighted 25 %) and n (SC-18 #5, #6). Access: `authenticated` only on Postgres; API 401 for guests (R9). The public page `/provinces/method` gives the formula, weights and condition (SR-193). There is no history, so the trend is hidden (decision 4).

Seed values the tests check (from `data/seed/`; the seed is not changed):

- **Ninh Bình**: 2 published locations (*Tràng An*, *Tam Cốc*), so fewer than 5 verified: `readiness_index` NULL, *Not enough data yet* (US-5 Scenario 2). Its components still show raw values and n.
- **Hải Phòng**: no location, so `c1_n` = `c2_n` = 0 and those components show *—* (data-model M3 §7, BR-007 row).
- **No seed province has 5 verified locations**, so no seed province gets a score.
- **US-5 Scenario 1** is tested with a fixture created in the test: 5 published locations of one province, each with a verified contact, one verified in the last 12 months. The fixture is inserted into the in-memory node:sqlite database and removed after the test; `data/` is not changed.

## 6. SC-15 catalogue in the extraction answer (R11)

`POST /api/locations/extract-scene` answers its current object plus:

| Field | Type | Source |
|---|---|---|
| `catalog.version` | text | `config/scene-catalog.json` `version` |
| `catalog.scene_types` | text[] | same file |
| `catalog.era` | text[] | same file |
| `catalog.crowd_scale` | text[] | `crew_capacity` values |
| `catalog.time_of_day` | text[] | same file |

When the user changes a chip, the page replaces the value in its own copy of `attributes`. Only values from `catalog` can be chosen (SC-15 #7). A changed mapped value keeps its mapping line with *(changed by you)* (SR-093).
