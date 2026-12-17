# Contract: demand index (SC-39) and quarterly report (SC-40)

Feature: `010-m10-backoffice` · [research.md](../research.md) R5–R8 · FR-003..FR-007 · BR-003, BR-004, BR-005 · Q1, D3

**All routes**: `vfda_staff` or `admin`; 401 when signed out, 403 for other roles; `force-dynamic`.

| Route | Body | Answer |
|---|---|---|
| `GET /api/admin/demand?granularity=&start=` | `granularity` = `month` \| `quarter` \| `year`; `start` = `YYYY-MM-DD` | **200** `{ period: { granularity, start, end }, computed_at, indicators: [{ id: "I1".."I6", status: "ok" \| "not_enough_data" \| "post_launch", sample_size, value }] }`; 422 `demand.error.period` for a bad granularity or a period starting after today |
| `GET /api/admin/reports?start=` | a quarter start | **200** the report of that quarter or `{ exists: false }` |
| `POST /api/admin/reports` | `{ start }` (a quarter) | creates the quarter's report with the frozen index (or returns the existing one). **201** `{ report_id, status }`; 409 `NO_DATA` when every indicator is `not_enough_data` or `post_launch` (edge case) |
| `PATCH /api/admin/reports/:id` | `{ narrative_vi?, narrative_en? }` | **200** `{ report_id, status, reread_by: null \| …, unreferenced: [ … ] }`; an edit clears the reread |
| `POST /api/admin/reports/:id/draft` | | **200** `{ narrative_vi, narrative_en, method: "gemini" \| "mock" \| "none", unreferenced }`; with `method = "none"` the narratives stay as they were and the screen shows *Draft unavailable — write it by hand* |
| `POST /api/admin/reports/:id/reread` | | `reread_by = me`. **200** `{ reread_by_name, reread_at }` |
| `POST /api/admin/reports/:id/export` | | 409 `REREAD_REQUIRED` (*A staff member must reread the report first*); 422 `reports.error.narrative_missing` or `reports.error.references` (with the numbers). **200** `{ url, expires_in: 60, file_name: "VFDA_Q3-2026_demand-index.pdf", exported_at }` |

**Guarantees tested**:
- **US-2 Sc1**: on the seed, Q3 2026 (01/07–30/09/2026) gives the six indicators, each with its sample size, computed by hand in the test from the seed rows.
- **US-2 Sc2 / BR-003**: an indicator with 4 records reads `not_enough_data` with no value; with 5 it has a value; I5 percentages only from a base of ≥ 5.
- **Q1**: I4 and I6 are always `post_launch` with no value.
- **US-2 Sc3**: September 2026 recomputes every indicator for that month only; a period starting after today → 422.
- **D3**: projects and location queries are counted by `created_at`, not `updated_at`.
- **US-3 Sc1 / FR-006**: *Draft commentary* gives VI and EN narratives (mock, offline) where every number carries `[I1]…[I6]` and matches the indicator; an invented number in a Gemini answer (fake client) is listed in `unreferenced`.
- **US-3 Sc2 / BR-004**:
  - export before the reread → 409;
  - after the reread, an edit clears it → 409 again;
  - an unreferenced number → 422.
- **US-3 Sc3**: after the reread, the export answers a PDF (header *VFDA · CINEMATCH*, the six indicators with sample sizes, both narratives, *Reread by …*), stores it in `vfda-reports`, sets `exported_at`, and writes **one** `report.export` record (trigger on PostgreSQL; twin on SQLite) — rolled back if the record fails.
- **Edge case**: the model unavailable (fake client throws) → indicators and export still work; narratives untouched.
