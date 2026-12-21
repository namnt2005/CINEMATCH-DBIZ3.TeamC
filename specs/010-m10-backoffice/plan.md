# Implementation Plan: VFDA back office — moderation, demand index, quarterly report, audit log (M10)

**Branch**: `010-m10-backoffice` | **Date**: 11/11/2026 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/010-m10-backoffice/spec.md` (snapshot of `docs/spec/spec-M10.md`: US-1..US-4, FR-001..FR-009, BR-001..BR-005, Clarifications Q1 of 28/10/2026), the data model `data/data-model-M10.md` and the Screen Specs SC-34, SC-38, SC-39, SC-40, SC-41.

## Summary

**Moderation (SC-38, US-1).** Nothing a partner publishes reaches the public before VFDA staff approve it (BR-001).
- When a partner saves its profile, the public and member-layer fields go into **one pending `moderation_item`** with a snapshot of the submitted text (D1). The pages keep showing the last approved version.
- *Approve* copies the snapshot into the profile tables in the same transaction.
- *Hide* needs a reason of 10–1000 characters, which is sent to the author (BR-002).
- Photos already submitted are approved or hidden through `location_image.status` (D4).

**Audit log (SC-41, US-4).** Every administrative action leaves one record, and records are append-only for every role, admin included (BR-005, already enforced by `trg_audit_log_append_only` on both data sources).
- M10's own actions write their record through a **database trigger** on the row they change: `moderation_item` (content.approve / content.hide) and `quarterly_report` (report.reread / report.export) (D2).
- The action and its record succeed or fail together.
- Admins search the log by person, action and date.

**Demand index (SC-39, US-2).** Six indicators for a month, quarter or year, computed from the platform's own data.
- Every indicator shows its sample size and reads *Not enough data* below 5 records (BR-003).
- Indicators 4 and 6 are labelled *post-launch* and never estimated (Q1).
- Projects and location queries are filtered by their new creation time (D3).

**Quarterly report (SC-40, US-3).**
- The figures of the quarter are frozen in a report.
- A Vietnamese and an English commentary are drafted, with every number referenced to its indicator and checked by code.
- The report can be exported as a VFDA-branded PDF **only after the signed-in staff member marks it reread** (BR-004). The export writes its audit record.

**Overview (SC-34).** Counts of the waiting work, read from each owning module.

**In this plan**:
- US-1 and US-4 (P1), US-2 and US-3 (P2); FR-001..FR-009; BR-001..BR-005; Q1;
- screens SC-34, SC-38, SC-39, SC-40, SC-41;
- the M4 change of D1 (profile edits go through moderation).

**Not in this plan**:
- partners uploading photos (D4; research Open question 9);
- showcase moderation (M8, phase 2);
- sending the report (a person sends it);
- data from outside the platform.

## Decisions taken for this plan

| # | Topic | Decision |
|---|---|---|
| D1 | Where the submitted version waits (BR-001, US-1 Sc1; data-model M10 blocking question) (Nam Tran, 11/11/2026) | Through the generators: `moderation_item.submitted_content` (JSONB) holds the submitted public and member-layer fields of an organisation profile (`org_name`, `legal_form`, `founded_year`, `hq_province`, `service_groups`, `provinces`, `capability_desc_vi`, `capability_desc_en`, `portfolio`, `working_languages`) and a resubmission count. A partner's save upserts **one** `pending` item per organisation and keeps only the latest snapshot; the profile tables keep the last approved values. *Approve* copies the snapshot into `organisation` and `organisation_member_layer` in the same transaction. The private layer (rate card, past clients, direct contact) is never public and is still saved at once. This replaces M4 decision D3 (*changes show at once*); `app_save_org_profile` and both M4 sources change. **Data owner (Nguyễn Huy Trung) to review.** |
| D2 | Audit writing by trigger (BR-005, FR-008) (Nam Tran, 11/11/2026) | M10's actions write their audit record through `AFTER UPDATE` triggers: on `moderation_item` when `content_status` becomes `approved` / `hidden` (content.approve / content.hide, target = `content_id`), and on `quarterly_report` when `reread_by` is set (report.reread) and when `exported_at` is set (report.export, target = `report_id`). The actor is `auth.uid()`, falling back to the row (`decided_by`, `reread_by`). SQLite has the same triggers in `lib/db/local-triggers.sql`; SQLite has no signed-in user, so `report.export` is written there by `writeAudit` in the same transaction. The 23 existing actions keep writing inside their functions (already one transaction). The append-only trigger already exists; tests prove that a failing audit insert rolls the action back and that nobody, admin included, updates or deletes a record. |
| D3 | Period filter (US-2 Sc1, Sc3; data-model open question) (Nam Tran, 11/11/2026) | Through the generators: `project.created_at` and `location_query.created_at` (TIMESTAMPTZ), seeded inside and outside Q3 2026. `app_create_project` (M0) and the query logging of M3 (`lib/db/*/queries.js`) set them. **Data owner to review.** |
| D4 | Photos submitted by partners (SC-38; data-model open question) (Nam Tran, 11/11/2026) | Only photos already in `location_image` with a pending `moderation_item` are moderated: *Approve* sets `location_image.status = approved`, *Hide* sets `hidden`; the public reads `approved` only (existing RLS). No partner upload is built (research Open question 9). |

Choices the agent made within the spec (research R5–R12; open to change):
- The PDF is built only at export, after the reread. BR-004 and SC-40 win over SEQ-12, which builds it before.
- `@react-pdf/renderer` and Noto Sans are reused from M5, with a text header *VFDA · CINEMATCH* (no logo yet).
- `reread_by` is the signed-in staff member, not a name picked from a list (SC-40 #11).
- Editing the commentary after the reread clears it (spec question 7).
- Commentary: see research R7 for the full rule.
  - Gemini (key + model, no paid tier needed: aggregated numbers only), `mock` outside production, otherwise empty.
  - Every number must reference an indicator and match its value; an unreferenced number blocks the export.
- The six indicators are computed on read by one pure function, with no stored view.
- The overview's *latest actions* panel is shown to admins only (spec question 5).

## Technical Context

**Language/Version**: JavaScript (ES modules) on Node.js 22.x, Next.js 14 App Router (AGENTS.md §2); SQL for SQLite 3 and PostgreSQL 17.

**Primary Dependencies**: existing only.
- Next.js, React 18, `@supabase/supabase-js`, `@supabase/ssr`, `node:sqlite`, `pg`.
- `@google/genai` (commentary, injectable client, the M2 / M5 pattern).
- `@react-pdf/renderer` and Noto Sans from M5 (the report PDF).
- Charts in SVG/CSS.
- **No new dependency.**

**Storage**:
- M10 tables `moderation_item` (+ D1), `audit_log`, `quarterly_report`.
- Changed: `project` (+ `created_at`, D3), `location_query` (+ `created_at`, D3), `organisation`, `organisation_member_layer` (written on approval, D1), `location_image.status` (D4).
- Read: `producer_organisation`, `project_province`, `collab_request`, `verification_request`, `location`, `legal_rule`, `user_account`, `profile`, `notification`.
- New private bucket `vfda-reports`, used through signed links.
- Every write goes through a `SECURITY DEFINER` function with a node:sqlite twin; M10's audit records come from triggers (D2).

**Testing**:
- `node --test` offline: sqlite with the seed; Supabase through `tests/contracts/supabase-fake.js`; Gemini through a fake client; storage through the in-memory adapter.
- A static check and a PGlite run of the migration, triggers included.
- `tests/unit/build-dynamic.test.js` for the new routes.
- `npm run test:rls` (member fixtures only: members cannot read or write the M10 tables).
- The browser walk-through by Nam Tran with the seed staff and admin accounts.

**Target Platform**: web; the admin screens from 360 px (SC-34, SC-38, SC-41) and desktop-first for the charts (SC-39) and the editors (SC-40).

**Project Type**: web application.

**Performance Goals**:
- US-1 Sc3: approved text public within one minute — immediate here, since it is the same transaction.
- The demand index for a year of seed data in under 1 s.
- The report PDF in under 5 s.
- The audit search answers 50 rows per page.

**Constraints**:
- Nothing public before approval (BR-001).
- Hiding needs a reason, sent to the author (BR-002).
- Sample size on every indicator, *Not enough data* under 5 (BR-003); indicators 4 and 6 never estimated (Q1).
- Export only after a reread by a named staff member, the model draft never sent as written (BR-004).
- Audit append-only for every role; action and record committed together (BR-005).
- Every route `force-dynamic`; text through `lib/i18n` with no banned M2 word.
- `data/`, `docs/spec` and `docs/screens` change only through their generators; secrets only in `.env`.

**Scale/Scope**:
- Seed: 4 moderation items, 16 audit records, 1 quarterly report, 8 projects (7 updated in Q3), 6 location queries, 9 collaboration requests.
- Build: 5 screens, about 12 routes, about 5 Postgres functions, 4 triggers (+ SQLite twins), 1 migration, 1 bucket, 3 new columns, the M4 profile save changed.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| **I. Spec is the source of truth** | Built from FR-001..FR-009, BR-001..BR-005 and Q1. The blocking data-model questions (submitted version, period filter) were decided by the human (D1, D3) and go through the generators. Gaps between the spec, the screens and the data (SEQ-12 timing, reread dropdown, roles, field names) are research Open questions with an interim choice. | Pass |
| **II. Business rules test-first** | A failing test before code for each rule and scenario. BR-001: a partner save leaves the public text unchanged; approval publishes it; a hidden photo is never public. BR-002: hide without a reason refused; the author notified with the reason. BR-003: sample size on every indicator; n = 4 → *Not enough data*; I4 and I6 *post-launch*. BR-004: export refused before the reread; an edit after the reread clears it; a number without a reference blocks the export. BR-005: one record per M10 action written by the trigger; UPDATE and DELETE refused for every role, admin included, on SQLite and PostgreSQL; a failing audit insert rolls the action back. Also US-1 Sc1–3, US-2 Sc1–3, US-3 Sc1–3, US-4 Sc1–3 and the edge cases. | Pass |
| **III. Thin vertical slices** | Slice 1 = US-1 moderation (with the M4 change). Slice 2 = US-4 audit triggers and search. Slice 3 = US-2 demand index. Slice 4 = US-3 quarterly report. Then SC-34, which reads the others. Each ends with its tests and quickstart slice. | Pass |
| **IV. Synthetic data, no secrets** | Seed only; the commentary works on aggregated numbers; `GEMINI_API_KEY` only in `.env`; the report PDF in a private bucket through signed links. | Pass |
| **V. Humans approve** | Branch `010-m10-backoffice`. Data changes D1 and D3 are reviewed by the data owner. Older M4 tests that assert *changes show at once* are reported and changed only with Nam Tran's approval. Push, reseed and the browser runs are Nam Tran's. | Pass |

*Re-check after Phase 1*: Pass. Data changes go only through the generators; no new dependency; the trigger design keeps the action and its record in one transaction; the deviations are recorded.

## Project Structure

### Documentation (this feature)

```text
specs/010-m10-backoffice/
├── spec.md              # snapshot of docs/spec/spec-M10.md (do not edit here)
├── plan.md              # this file
├── research.md          # Phase 0: decisions R1–R12 and open questions
├── data-model.md        # Phase 1: D1, D3 changes, states, triggers, functions, validation
├── contracts/
│   ├── moderation-api.contract.md      # SC-38 and the M4 profile save
│   ├── demand-reports-api.contract.md  # SC-39, SC-40
│   ├── audit-api.contract.md           # SC-41, SC-34 overview
│   └── screens.contract.md             # the five screens, element by element
├── quickstart.md        # Phase 1: offline checks and the slices
└── tasks.md             # Phase 2 (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
lib/
├── moderation/
│   ├── snapshot.js        # profileSnapshot(body), applySnapshot(), changedFields(public, submitted) (D1)
│   ├── input.js           # decision, reason 10–1000 (BR-002)
│   └── view.js            # queue order, labels, compare rows (SC-38)
├── demand/
│   ├── period.js          # periodOf(granularity, start): month / quarter / year, no future (FR-005)
│   ├── index.js           # demandIndex(rows, period): six indicators with n; n < 5 → not_enough_data; I4, I6 post_launch (FR-003, BR-003, Q1)
│   └── view.js            # table and chart rows (SC-39)
├── reports/
│   ├── commentary.js      # draftCommentary(index, { env, client }); references [I1..I6]; verifyReferences(text, index) (FR-006, BR-004)
│   ├── report-pdf.js      # VFDA-branded PDF with React.createElement + Noto Sans (FR-007)
│   └── view.js            # steps, export gate (SC-40)
├── audit/view.js          # filters, target links, Former member (SC-41)
├── storage/vfda-reports.js            # signed links, offline temp folder, memory adapter
├── db/moderation.js, db/demand.js, db/reports.js, db/audit-log.js, db/overview.js   # facades
├── db/sqlite/{moderation,demand,reports,audit-log,overview}.js
└── db/supabase/{moderation,demand,reports,audit-log,overview}.js
app/
├── admin/page.js, overview-client.js                 # SC-34
├── admin/moderation/page.js, moderation-client.js    # SC-38
├── admin/demand/page.js, demand-client.js            # SC-39
├── admin/reports/page.js, reports-client.js          # SC-40
├── admin/audit/page.js, audit-client.js              # SC-41
├── components/site-header.js                         # + Admin link for vfda_staff, vfda_legal, admin
├── partners/me/org-form.js                           # text: changes are reviewed by VFDA (D1)
└── api/admin/ overview/, moderation/ (+ [id]/, [id]/decision/), demand/, reports/ (+ [id]/, [id]/draft/,
          [id]/reread/, [id]/export/), audit/
supabase/migrations/20261112000100_m10_backoffice.sql
lib/db/local-triggers.sql                             # SQLite audit triggers (D2)
tests/unit/…, tests/contracts/…, tests/rls/rls.test.js (member fixtures only)
```

**Structure Decision**: the existing single Next.js app with the two-source `lib/db/`, as in M0, M2, M4, M5 and M7.
- **Generators (D1, D3)**: `tools/dm_model2.py`, `tools/dm_model.py`, `tools/build_schema.py`, `tools/dm_rules.py`, `tools/specs_types.py` (§6.1 types of the new columns; the spec sources need Nam Tran's authorisation in the implement prompt), `data/seed/generate_seed.py`, `data/seed/seed_rules.py`; then `build_data.py`, `build_dm_docs.py`, `build_supabase.py`, `build_docs.py --mermaid`, `build_index.py`, `start_feature.py --refresh`.
- **M4 code touched (D1)**: `lib/db/sqlite/partners.js` `saveOrgProfile`, `lib/db/supabase/partners.js`, `app_save_org_profile` (replaced in the M10 migration), `app/partners/me/org-form.js` (text).
- **M0 and M3 code touched (D3)**: `app_create_project` and its sqlite twin, `lib/db/sqlite/queries.js`, `lib/db/supabase/queries.js`.

## Dependencies on E1

The five screens are built on the E1 UI foundation: commit `601e998`, log `1f265e8`, branch `integration/frontend-light-v4`. E1 is merged into this branch by Nam Tran (tasks T001). The following files of this feature use the **tokens of `app/styles/tokens.css`** and the **components of `app/components/ui/`** (workspace-shell, admin-nav, data-table, panel, button and the others) as listed in `docs/design/integration-plan.md`:

| File or tool | Use |
|---|---|
| `lib/admin/menu.js` | menu items per role, copied from the role checks of `app/admin/*/page.js` (tasks T010) |
| `app/admin/admin-menu.js` | renders `app/components/ui/admin-nav.js` with those items and the pending counts |
| `app/admin/**/*.module.css` (overview, moderation, demand, reports, audit) | layout only, with tokens; no colour literal, no raw font (check-ui U1–U5 = 0 for a new file) |
| `app/admin/demand/demand-chart.js` | SVG bars; fills from token classes; values also as text with a table alternative |
| `tests/visual/admin.config.mjs` and the script `test:visual:admin` | captures at 360, 390, 768 and 1440 px of the admin screens, signed in as admin through `MOCK_AUTH_DEFAULT_ROLE`; only states that write no data |
| `npm run check:ui` (`scripts/check-ui.mjs`, `docs/design/ui-baseline.json`) | ratchet on U1–U5 after each slice |
| Figma comparison | each screen against the frame with the same SC code (`docs/design/figma/index.md`); differences in the build log |

No new dependency: `@playwright/test` was already a devDependency before E1.

## Decisions after /speckit-analyze (Nguyễn Trần Nam, 21/12/2026)

| # | Topic | Decision |
|---|---|---|
| A-F1 | `vfda_legal` and the indicators (FR-004) | `vfda_legal` gets 403 on `/api/admin/demand` and `/api/admin/reports`. On SC-34, panels #10 (demand summary) and #11 (report status) are hidden for `vfda_legal`, and the overview answer leaves out `demand` and `report` for that role. |
| A-A1 | Admin menu per role | Copied from the role checks of the existing pages (tasks T010 lists the file and line of each). `vfda_staff` gets the overview (without latest actions), locations, verification, notices, partner invitation, moderation, demand and reports. `vfda_legal` gets the overview (draft-rule tile only) and legal rules. `admin` gets everything, with legal rules read only, plus the audit log. |
| A-OQ14 | Narratives needed for export (research Open question 14) | Both `narrative_vi` and `narrative_en` are required, as SC-40 says. A missing one blocks the export with a message that names it. |
| A-C2 | SC-001 test data | 20 pending items are put into cinematch-dev by `scripts/fixtures/moderation-20.mjs` for the timed session only, never into the seed. Afterwards `node scripts/seed-supabase.mjs --reset` restores the seed. |
| A-G1 | New RLS cases | They go in `tests/rls/m10-rls.test.js`; `tests/rls/rls.test.js` is not changed. |

**Open, found while applying these decisions**:
- `middleware.js` (`STAFF_ROLES = ['vfda_staff', 'admin']`, lines 7 and 51–54) refuses `vfda_legal` on every `/admin` and `/api/admin` path, `/admin/legal-rules` included. A-F1 and A-A1 need `vfda_legal` to reach `/admin` and `/api/admin/overview`, so the gate must change, which needs Nam Tran's decision (tasks T099).
- `moderation_item` has no `is_sample` column, so the A-C2 fixture rows are marked by a fixed id namespace and fixture image URLs (tasks T111). Adding the column is a data change through the generators.

## Waiting for VFDA confirmation

| Point | Interim choice |
|---|---|
| Q1 indicators 4 and 6 | *Post-launch*, never estimated (decided 28/10/2026, provisional) |
| Minimum sample of 5, oldest-first queue (spec §9) | As stated |
| Who must reread (spec question 2) | Any `vfda_staff` or `admin`, signed in, in their own name |
| Retention of audit records (question 3) | Kept forever (append-only) |
| Do verified partners' edits go through moderation? (question 4) | Yes, every partner edit of public fields |
| May staff read the audit entries? (question 5) | No: admin only, on SC-34 and SC-41 |
| Indicator 2 per project or per organisation (question 6) | Per project |
| Reread again after an edit (question 7) | Yes: an edit clears the reread |
| Action codes (question 8) | The codes in use (data-model §6) |
| VFDA logo on the PDF | Text header until VFDA provides the logo |

## Known limitations

1. Partners cannot upload photos yet (D4); the photo queue holds only what is already in the data.
2. The commentary is drafted on the frozen figures of the report; a report made before more data arrives must be made again.
3. The audit search filters on the four fields of FR-009 only; no free-text search.
4. On SQLite the `report.export` record is written by the twin, not a trigger (no signed-in user in SQLite).
5. Approving a profile copies the snapshot over the profile tables; two pending submissions of the same organisation cannot exist (only the latest is kept, SC-38 SR-385).

## Complexity Tracking

> No constitution violation to justify.
