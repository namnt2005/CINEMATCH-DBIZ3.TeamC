# Contract: comparison (US-4 Scenario 1, FR-016, FR-017, BR-003, BR-008)

Feature: `011-m3-compare` · [research.md](../research.md) R1–R5, R9 · [data-model.md](../data-model.md) §2–§3 · Decisions 6, 7, 12

| Route | Who | Query | Answer |
|---|---|---|---|
| `GET /api/locations/compare` | anyone | `ids=<slug>,<slug>,…` (1–4) **or** `project=<uuid>` (no `ids`: that project's shortlist, signed-in project member only). Optional: the SC-14 query `scene_types=…&crew_size=…&month=1..12` | **200** `{ columns, rows, dropped, context }` as data-model §3. **422** `TOO_MANY_LOCATIONS` for more than 4 ids, with nothing else returned. 400 `NO_LOCATIONS` without `ids` or `project`. With `project=`: 401 for a guest; 404 `PROJECT_NOT_FOUND` for a project the caller is not a member of (no hint that it exists) |

Rules:

- Resolved by the static folder `app/api/locations/compare/`, never by `app/api/locations/[slug]/` (R3).
- Each `ids` slug must be a **published** location. Unknown and unpublished slugs go into `dropped` with `reason: "not_found"`. In the project-shortlist mode, an unpublished shortlisted location stays as a column with `published: false` (BR-008).
- `rows` has exactly 8 entries in the fixed order of data-model §3. Rows 1–7 have one cell per column, whose `state` is `meets`, `caution` or `to_verify`, never null (FR-017). Missing data gives `to_verify` and does not change the score (BR-003).
- Row 8 cell: for a guest `{ index: null, reason: "sign_in" }`, with no index value at all (Q4). For a signed-in caller `{ index, components_used, small_sample, reason }` from the province's `readiness_index` (data-model §5); `index` is `null` with `reason: "not_enough_data"` when the province does not meet the condition (decisions 1, 2).
- `columns[].score` comes from `lib/scoring/engine.js` with the same weights as SC-14 (FR-008), or `null` when the query is empty.
- `context`: `{ project?: { id, title }, shoot_month? }` for the SC-17 #2 line. The project title is returned only to its members.
- No authority contact field is ever returned (BR-005).
- The answer is the same for guests and members except row 8 and `context.project`.
