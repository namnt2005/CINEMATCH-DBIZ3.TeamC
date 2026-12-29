# Quickstart: check compare and shortlist, provincial readiness and the SC-15 catalogue (M3)

Feature: `011-m3-compare` · [plan.md](plan.md) · [contracts/](contracts/) · [data-model.md](data-model.md) · [research.md](research.md)

## Prerequisites

- Node.js 22+, `npm install` on `011-m3-compare` (no new dependency).
- Offline runs need no key: node:sqlite with the seed, `LLM_PROVIDER=mock`.
- Online (`cinematch-dev`): Nam Tran pushes the new migration (`npx supabase db push --remote`) and reseeds (`node scripts/seed-supabase.mjs --reset`) in their own terminal. People sign in themselves; the agent signs in as no one.
- Seed accounts:
  - `lena.park@harbourline.example.kr`: owner of *The Last Ferry*;
  - `daniel.okafor@kestrelpictures.example.co.uk`: `view` member of *Rice and Salt*;
  - `yui.tanaka@sakuralane.example.jp`: owner of *Lantern Street*.
- The seed has no province with 5 verified locations (Ninh Bình has 2), so on the seed every SC-18 index shows *—* and *Not enough data yet*; a signed-in user still sees C1–C4 with raw value, score and n. The seed is **not** changed: US-5 Scenario 1 (index shown) is proved by an in-test fixture (offline check 1). The formula is decision 1 in [plan.md](plan.md) (Nguyễn Trần Nam, 23/12/2026, provisional until VFDA confirms).

## Offline checks

| # | Command | Expected |
|---|---|---|
| 1 | `npm test` | green, including the new tests: basket max 4; the 8 rows and BR-003 *to verify*; route order; compare API 422 and dropped slugs; shortlist roles, one primary, gauge value; province view C1–C4 raw value, score and n, a component with n = 0 left out (*computed from k / 4 components*), the condition (5 verified locations and a contact within 12 months), *small sample*, featured order by interested projects, guest 401, old slug 308; **US-5 Scenario 1 with a fixture in Ninh Bình** (3 published locations with contacts verified within 12 months added to its 2 seed locations, created in the test and removed after it; the seed is not changed: index shown, stored NUMERIC(5,2) and displayed with 1 decimal, *computed from k / 4 components*); extract-scene `catalog` |
| 2 | `npm run build`, `npm run build:ci-check` | OK; `/locations/compare`, `/provinces/method` and `/provinces/[slug]` in the route list |
| 3 | `npm run check:i18n`, `npm run check:ui` | complete; `check:ui` at or below its baseline |
| 4 | `npm run test:visual` (alone, after the build) | SC-15 *Edited criteria*, SC-17 (default, empty, 4 full, too many), SC-18 (guest, member, not enough data, trend hidden), `/provinces/method` at 360 / 390 / 768 / 1440, no sideways scrolling |
| 5 | `uv run tools/start_feature.py --check`, `python3 tools/build_supabase.py --check`, `python3 data/seed/check_seed.py`, `python3 data/schema/load_check.py` | OK / PASS; `git status` shows no change under `data/` |
| 6 | PGlite check of `supabase/migrations/20261223000100_m3_compare_province.sql` | `app_set_shortlist` (roles, one primary, view member refused); `v_province_readiness` gives the same rows as the sqlite twin on the seed and on the fixture; `anon` cannot select the view |
| 7 | `npm run test:rls`, `npm run check:supabase` (Nguyễn Trần Nam, after the push) | green: a guest with the publishable key reads 0 `v_province_readiness` rows or is refused; a signed-in member reads 34 rows; a member cannot set a shortlist on another project |
| 8 | `RUN_PERF=1 node --import ./scripts/test-env.mjs --test tests/perf/m3-compare-timing.test.js` (not part of `npm test`) | compare (4 ids) and province API each under 1 s on the seed; measured times written in `docs/build/build-log.md` |

## Slice 1 — SC-15 change a criterion (FR-012, SR-092, SR-093)

| # | Step | Expected |
|---|---|---|
| 1 | `/locations/match`: paste *A fishing village at dawn, 1970s, about 30 extras* → *Analyse description* | chips for floating village, dawn, 1970s, 15–50 (rule-based extractor, `LLM_PROVIDER=mock`); the mapping line *"waterside village" → floating village* with *Change* (announced by `aria-live`) |
| 2 | Tap the chip *1970s* → choose *Postwar 1975–2000* | the chip shows the new value; only catalogue values were offered |
| 3 | *Change* on the mapping line → choose *Village* | the chip changes; the line reads *… → village (changed by you)* and stays visible |
| 4 | *Find matching locations* | SC-14 searches with exactly the chips shown (SR-092) |
| 5 | Repeat with the model off (`LLM_PROVIDER=gemini` without a key) | fallback notice; chips still editable (spec edge case) |

## Slice 2 — compare (US-4 Scenario 1, FR-016, FR-017)

| # | Step | Expected |
|---|---|---|
| 1 | `/locations` → tick *Compare* on Tràng An, Tam Cốc, Hạ Long | tray *Comparing 3 / 4* (sticky below 768 px) |
| 2 | Tick a 4th, then a 5th | 4th accepted; 5th refused with *Maximum 4 — remove one to add another* (spec §3 Edge cases) |
| 3 | *View comparison* | `/locations/compare?ids=…` (not the SC-16 *not found*); 8 rows; every cell ✓ / △ / *to verify* with the legend; no empty cell (US-4 Scenario 1) |
| 4 | Reload; open the address in a new tab | same table (FR-016) |
| 5 | Edit the address to 6 ids | first 4 shown, notice *Only 4 locations can be compared …* |
| 6 | A location with no `rainy_months` and no month chosen | *Weather* shows *to verify*; its score is not lowered by it (BR-003) |
| 7 | At 360 px | the table scrolls inside its frame with the criteria column pinned (SR-185); the page itself does not scroll sideways |
| 8 | As a guest, row *Provincial readiness* | *Sign in to see* — no number in the page source (Q4) |

## Slice 3 — shortlist (US-4 Scenario 2, FR-018)

| # | Step | Expected |
|---|---|---|
| 1 | As a guest on SC-17, *Set as primary* | sign-in page; after sign-in the same comparison opens again (`next=` keeps `ids`, query and `project=`) |
| 2 | Lena Park, comparison of Tràng An and Tam Cốc, *Save to project* → *Monsoon Signal* (no shortlist yet): *Set as primary* on Tràng An | green strip *Tràng An set as primary location*; SC-12 *Locations* gauge rises from 0 to 75 (US-4 Scenario 2). *The Last Ferry* already has Tràng An as primary (build-log §3 row 111) |
| 3 | *Set as primary* on another location | the new one primary; the strip names the previous primary as now backup (decision 8) |
| 4 | Daniel Okafor (`view`) on *Rice and Salt* | buttons disabled with the reason; the API answers 403 |
| 5 | SC-12 *Locations* gauge → SC-17 with `project=` | the project's shortlist compared; *Cửa Vạn* (unpublished backup of *Quiet Harbour Blues*) shows *No longer published* (BR-008) |

## Slice 4 — provincial readiness (US-5, FR-019, FR-020)

| # | Step | Expected |
|---|---|---|
| 1 | Private window, `/provinces/ninh-binh` | name, merger note *Ninh Bình, Hà Nam, Nam Định*, *View 2 locations in Ninh Bình*, a sign-in prompt; no index in the source (Q4) |
| 2 | Signed in, same page | index *—* with *Not enough data yet* (at least 5 verified locations and a contact verified in the last 12 months) (US-5 Scenario 2); C1 *Verified locations*, C2 *Data completeness*, C3 *Verified partners*, C4 *Province response*, each with raw value, score 0–100 and n, *—* where n = 0, *small sample* as text where n < 10; the trend panel reads *Not enough history to draw a trend yet*; the link *How the index is calculated*; featured locations (by interested projects, then name, ≤ 4); suppliers; other provinces of the north |
| 2a | `/api/provinces/ninh-binh` as a guest | **401**, no province or index field in the body (decision 3) |
| 2b | Private window, `/provinces/method` | public page: the four components, 25 % each, re-weighting over k, the condition, *small sample* below n = 10 (SR-193) |
| 3 | `/provinces/quang-nam` | redirect to Đà Nẵng with *Quảng Nam is now part of Đà Nẵng City* (SR-194) |
| 4 | SC-16 Tràng An, signed in | province block with the same values as SC-18 (SR-112) |
| 5 | US-5 Scenario 1 (index shown) | offline: covered by the fixture test (offline check 1). In the browser: **assigned to the Tester**, note *seed chưa có tỉnh đủ dữ liệu* (no seed province has enough data); runnable only on a database where one province has 5 verified locations and a contact verified in the last 12 months |

## Results

*(filled in by the person who runs it)*
