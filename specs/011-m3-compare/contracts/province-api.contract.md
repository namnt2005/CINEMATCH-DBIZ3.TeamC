# Contract: provincial readiness (US-5, FR-019, FR-020, BR-006, BR-007, Clarifications Q4)

Feature: `011-m3-compare` · [research.md](../research.md) R8–R10 · [data-model.md](../data-model.md) §5 · Decisions 1–5, 15 (Nguyễn Trần Nam, 23/12/2026, provisional until VFDA confirms)

| Route | Who | Answer |
|---|---|---|
| `GET /api/provinces/:slug` | signed-in users only | **200** `{ province: { slug, name, region, merged_from }, location_count, locations_href, readiness, featured, suppliers, region_peers }` (shapes below). **401** `UNAUTHENTICATED` for a guest, with no province or index field in the body (decision 3). **404** for an unknown slug that matches no `merged_from` name. **308** to `/api/provinces/:newSlug?from=<old name>` for an old name (BR-006), before the sign-in check, because the redirect holds only public facts |

`readiness`:

```text
{
  index:            number (0–100, NUMERIC(5,2), at most 2 decimals; the client shows it rounded to 1 decimal) | null,
  enough_data:      boolean,
  reason:           null | "not_enough_data",
  components_used:  0–4,                       // k, shown as "computed from k / 4 components"
  components: [                                // always 4, in this order
    { key: "verified_locations", raw, score, n, small_sample },   // C1
    { key: "data_completeness",  raw, score, n, small_sample },   // C2
    { key: "verified_partners",  raw, score, n, small_sample },   // C3
    { key: "province_response",  raw, score, n, small_sample }    // C4
  ],
  condition: { verified_locations, min_verified_locations: 5, fresh_contact, contact_window_months: 12 },
  trend:      { shown: false, reason: "not_enough_history" },
  method_href: "/provinces/method",
  computed_at
}
```

`featured: [ { slug, name_en, name_vi, interested_projects } ≤ 4 ]`, `suppliers: [ { slug, name } ]`, `region_peers: [ { slug, name, index, enough_data } ]`.

Rules:

- **Data**: everything comes from `v_province_readiness` and the M3, M4 and M7 tables named in data-model §1, platform data only (BR-007, SR-191).
- **Components** (data-model §5, SC-18 #5): `raw` is the original measure: a percentage 0–100 with 1 decimal for C1, C2, C4, a number of organisations for C3. `score` is the 0–100 value weighted 25 % (= `raw` for C1, C2, C4; min(raw / 5, 1) × 100 for C3). A component with `n` = 0 has `raw: null` and `score: null`, shows *—* and is left out of the index.
  - `verified_locations` (C1): `n` = the province's locations with `intake_status` `awaiting_contact` or `published` (`unpublished` left out, BR-008); `raw` = % of them that are published; `score` = `raw`.
  - `data_completeness` (C2): `n` = published locations; `raw` = mean % of the 9 columns holding a value; `score` = `raw`. Only NULL is no value; `[]` in `months_to_avoid` or `rainy_months` counts as a value (*no month*).
  - `verified_partners` (C3): `n` = active organisations with `verified_until` ≥ today serving the province; `raw` = n (a count); `score` = min(raw / 5, 1) × 100.
  - `province_response` (C4): `n` = notices with `delivery_status = 'downloaded'`; `raw` = % of them with a recorded response; `score` = `raw`.
- **Sample size**: `n` is always returned with each component (Q4, BR-007). `small_sample` is true when n < 10 (SR-192), shown as the text label *small sample*.
- **Index**: 25 % per component, re-weighted over the `components_used` components: Σ(score × 25) / (25 × k), returned with at most 2 decimals (NUMERIC(5,2), spec FR-019). `index` is `null` with `reason: "not_enough_data"` when fewer than 5 verified locations or no authority contact verified in the last 12 months (SR-195, decision 2), or when k = 0. The client shows *—* and *Not enough data yet*.
- **Trend** (SC-18 #4): never drawn in this plan; the client shows *Not enough history to draw a trend yet* (decision 4).
- **Featured**: at most 4 published locations of the province, by the number of distinct projects in `location_interest` descending, then by name (decision 15).
- **Suppliers**: active organisations with `verified_until` ≥ today listing the province.
- **Region peers**: the other provinces of the same `region` (no neighbour list is stored).

## Page routes (screens)

| Route | Screen | Who | Notes |
|---|---|---|---|
| `/locations/compare` | SC-17 | anyone; set buttons for members | static segment before `/locations/[slug]` (R3); reads `ids`, the SC-14 query and `project=` |
| `/provinces/method` | *How the index is calculated* | anyone (public) | static segment before `/provinces/[slug]`; the four components, 25 % weights, re-weighting over k, the condition (5 verified locations, contact within 12 months), *small sample* below n = 10 (SR-193) |
| `/provinces/[slug]` | SC-18 | anyone; index for signed-in only | old slug → 308 to the new one with the merger line. A guest sees the public facts (name, merger note, location count) read on the server, not through the API, a sign-in prompt and the link to `/provinces/method`; the guest page source holds no index value |
| `/locations/match` | SC-15 | anyone | chip change and *Change* use `catalog` from the extraction answer |
| `/locations` | SC-14 | anyone | *Compare* checkbox and tray when `COMPARE_AND_SHORTLIST` is on |
| `/locations/[slug]` | SC-16 | anyone | *Add to comparison* (#13); province block (#11) for signed-in only |
