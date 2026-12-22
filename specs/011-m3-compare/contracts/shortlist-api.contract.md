# Contract: project shortlist (US-4 Scenario 2, FR-018, BR-008)

Feature: `011-m3-compare` · [research.md](../research.md) R6–R7 · [data-model.md](../data-model.md) §4 · Decisions 8, 9, 10

| Route | Who | Body | Answer |
|---|---|---|---|
| `GET /api/projects/:id/shortlist` | signed-in member of the project (any role) | | **200** `{ entries: [{ location_slug, name_en, name_vi, province, role, published }], can_edit }`. 401 guest; 404 for a non-member |
| `POST /api/projects/:id/shortlist` | signed-in `owner` or `edit` member | `{ location_slug, role: "primary" \| "backup" }` | **200** `{ role, location_slug, demoted?: { location_slug, name_en, name_vi }, locations_score }`. 401 `UNAUTHENTICATED`; 403 `FORBIDDEN` (a `view` member); 404 `PROJECT_NOT_FOUND` (not a member) or `LOCATION_NOT_FOUND`; 409 `NOT_PUBLISHED`; 422 `INVALID_ROLE` |

Rules:

- **Write path**: every write goes through `app_set_shortlist` (Postgres, `SECURITY DEFINER`, new migration) or its node:sqlite twin. The browser never writes `project_shortlist` directly.
- **Existing row**: an existing `(project, location)` row has its role updated. No second row is created.
- **One primary**: setting `primary` makes the project's previous primary `backup`, returned in `demoted` (one primary per project, decision 8).
- **Gauge**: `locations_score` is read from `v_project_readiness` after the write (50 + 25 primary + 25 backup), so SC-12 and SC-17 show the same number (SC-12 SR-052).
- **No removal**: there is no `DELETE` route (decision 10); *Remove* on SC-17 only takes a location out of the browser comparison tray. An unpublished location keeps its row and shows *No longer published* (BR-008).
- **RLS unchanged**: the existing policies stay (`select` / `insert` for project members). The online test `tests/rls/m3-compare-rls.test.js` checks that a member cannot set a shortlist on a project they are not in.
