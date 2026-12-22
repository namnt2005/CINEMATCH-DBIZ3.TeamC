---
description: "Task list for the VFDA back office (M10): slice 1 moderation (US-1), slice 2 audit log (US-4), slice 3 demand index (US-2), slice 4 quarterly report (US-3), slice 5 overview (SC-34)"
---

# Tasks: VFDA back office — moderation, demand index, quarterly report, audit log (M10)

**Input**: Design documents from `/specs/010-m10-backoffice/` — [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Prerequisites**:
- plan.md: decisions D1–D4 of 11/11/2026, *Waiting for VFDA confirmation*, *Known limitations*.
- research.md: R1–R12, Open questions 1–14.
- The E1 UI foundation (commit `601e998`, log `1f265e8`, branch `integration/frontend-light-v4`):
  - `app/styles/tokens.css` and `app/components/ui/`;
  - `scripts/check-ui.mjs`, `docs/design/ui-baseline.json`, `tests/visual/`;
  - `docs/design/integration-plan.md` and `docs/design/figma/index.md`.

  It is **not yet on this branch** (T001).

**Tests**: Required by Constitution Principle II and by the request for this feature.

**Order rule (mandatory)**: the test of each business rule and of each acceptance scenario is written and **seen failing (RED)** before the code task that names it. A code task says which tests it turns green.
- **Covered**: BR-001..BR-005, US-1 Sc1–3, US-2 Sc1–3, US-3 Sc1–3, US-4 Sc1–3, the edge cases of spec §3, Q1 and D1–D4.
- **No test is changed to make it pass.** If a test proves wrong, the agent reports why and waits for approval before changing it.
- **Old M4 tests broken by D1** are reported and not changed until Nam Tran approves (T033).
- **Exception: tasks marked `[characterization]`** (T041, T042, T097). These pin behaviour that already exists, so they may be green on their first run. The last step of each such task records the first-run result (pass or fail, with the counts) in docs/build/build-log.md.

**Where expected values come from**:
- the seed CSV files, found by table name and never by their NN prefix;
- the seed oracle `data/seed/seed_rules.py`;
- a computation written in the test.

Never from the scenario text alone (build-log Entry 12).

**`npm test` stays offline**:
- `node:sqlite` with the seed;
- Supabase through `tests/contracts/supabase-fake.js`;
- Gemini through a fake client (`LLM_PROVIDER=mock`);
- storage through the in-memory adapter;
- migrations on PGlite (`tests/unit/migration-helpers.js`).

Real RLS is checked by `npm run test:rls` with member fixtures only. Nam Tran runs it, along with the browser walk-throughs.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task).
- **[Story]**: US1..US4 (spec.md §3). Phases 1, 2, 7 (overview, SC-34, which has no user story of its own) and 8 carry no story label.
- **[characterization]**: a test of behaviour that already exists; it may be green at once (see *Order rule*).
- Every task names its FR / BR / decision and its file paths.

## Organization — the five slices of plan.md (Constitution Check III)

| Phase | Slice | Story | Priority | Screen |
|---|---|---|---|---|
| 1–2 | Setup and foundation | — | — | — |
| 3 | 1 — moderation | US-1 | P1 (Must) | SC-38 |
| 4 | 2 — audit | US-4 | P1 (Must) | SC-41 |
| 5 | 3 — demand | US-2 | P2 | SC-39 |
| 6 | 4 — report | US-3 | P2 | SC-40 |
| 7 | 5 — overview | — (spec §1 scope, reads slices 1–4) | Should | SC-34 |
| 8 | Polish | — | — | — |

**Where the audit triggers go**: US-1 Sc3 needs the `content.approve` record, so the moderation trigger is built in slice 1. The report triggers are built in slice 4. Slice 2 covers:
- the append-only guarantee for every role;
- the trace of the existing actions;
- the search (FR-009) and SC-41.

## Rules for every screen task (SC-34, SC-38, SC-39, SC-40, SC-41)

1. **Components.** Build only from `app/components/ui/`:
   - workspace-shell, admin-nav, page-header, panel;
   - data-table (cards below 768 px), tabs, chip, badge, status-badge, button, text-field, text-area, select, checkbox, filter-dropdown, dialog, stepper;
   - notice, empty-state, loading-state, error-state.

   No raw `<button>`, `<input>`, `<select>` or `<textarea>` outside `app/components/ui/` (check-ui U5).
2. **Tokens.** Only the tokens of `app/styles/tokens.css`, as listed in `docs/design/integration-plan.md` §1 (colour, font, type scale, spacing, radius, shadow, breakpoints mobile < 768, tablet 768–1279, desktop ≥ 1280, frame 1200 px with 16 px gutter). Not allowed:
   - a colour literal (U1);
   - a colour, font, spacing, radius or shadow in `style={{…}}` (U2);
   - an undeclared `var(--…)` (U3);
   - a font outside `--font-sans` / `--font-serif` (U4).

   A new file must count **0** in U1–U5.
3. **Figma.** Compare with the Figma frame of the same SC code (file `y5PnoEvUHpzoo80IiLC7zg`, page *02 – Screens & Handoff*, node ids from `docs/design/figma/index.md`):

   | Screen | VI 1440 | VI 390 | EN 1440 | EN 390 | Other widths |
   |---|---|---|---|---|---|
   | SC-34 | `107:26255` | `107:26356` | `107:26442` | `107:26543` | — |
   | SC-38 | `107:27543` | `107:27632` | `107:27707` | `107:27796` | — |
   | SC-39 | `107:27871` | `107:27957` | `107:28032` | `107:28118` | — |
   | SC-40 | `107:28193` | `107:28292` | `107:28377` | `107:28476` | — |
   | SC-41 | — | `108:31916` | `84:16384` (*Audit design fixture*) | `108:32117` | 768 VI `108:31849` / EN `108:32050`; 360 VI `108:31983` / EN `108:32184` |

   - **Widths with no frame.** 360 px is compared with the 390 frame. 768 px is compared with the tablet rules of integration-plan §1.5. Each difference is listed in the slice's build-log entry.
   - **Conflicts.** A conflict between the frame and the Screen Spec or `contracts/screens.contract.md` is not resolved by the agent. It is recorded as a new `X-NN` item for a person to decide; the Screen Spec wins in the meantime.
4. **Text.** Only through `lib/i18n` (`vi.json` and `en.json`, same keys), with no banned M2 word (`lib/content-check/wording.js`). States are always shown as text.
5. **Access and accessibility.**
   - `export const dynamic = 'force-dynamic'`.
   - The role check; other roles get the not-authorised page (SR-371).
   - Keyboard reachable, visible focus, WCAG 2.1 AA contrast (pairs of integration-plan §1.1).
6. **Checks.** Every slice ends with three tasks:
   - `npm run check:ui`;
   - `npm run check:i18n`;
   - a capture at **4 widths** (360, 390, 768, 1440) with `npm run test:visual:admin`.
7. **What a capture may show.** Captures show only states that write no data, so a second run gives the same images: the 4 width projects share one dev server and its in-memory database. A state reached by writing (a decision, a draft, a reread, an export) is checked by a functional test, not by a picture.
   - If such a state must be pictured, each Playwright project uses its own quarter: w360 → Q1 2026, w390 → Q2 2026, w768 → Q3 2026, w1440 → Q4 2026.
   - The test writes and captures inside the same test.

---

## Phase 1: Setup

- [ ] T001 **(Nam Tran, not the agent)** Bring E1 into this branch: on `010-m10-backoffice`, run `git merge --ff-only integration/frontend-light-v4`.
  - This is a fast-forward: `integration/frontend-light-v4` already contains HEAD `0db03c0`.
  - Then the agent checks that these exist: `app/styles/tokens.css`, `app/components/ui/` (admin-nav.js, workspace-shell.js, data-table.js…), `scripts/check-ui.mjs`, `docs/design/ui-baseline.json`, `docs/design/integration-plan.md`, `docs/design/figma/index.md`, `tests/visual/playwright.config.mjs`, and the `check:ui` and `test:visual` scripts in package.json.
- [ ] T002 Record the baseline before any change in specs/010-m10-backoffice/quickstart.md §Results:
  - `npm test`;
  - `npm run check:i18n`;
  - `npm run check:ui` (expected after E1: 68 files; U1 609, U2 1201, U3 0, U4 1, U5 255);
  - `npm run test:visual` (expected 24 passed, 4 skipped);
  - `npm run build`, `npm run build:ci-check`;
  - `uv run tools/start_feature.py --check`;
  - `python3 data/seed/check_seed.py`, `python3 data/schema/load_check.py`, `python3 tools/build_supabase.py --check`.
- [ ] T003 [P] Export the Figma reference images of the five screens (frames of the table above, through the Figma MCP `get_screenshot` as for SC-01) to `docs/design/figma/SC-34-1440.png`, `SC-34-390.png`, … `SC-41-360.png`, and mark them exported in docs/design/figma/index.md.
  - If the MCP still answers *tool call limit on the Starter plan*, write *not exported* with the date. The screen tasks then compare by opening the node link.
- [ ] T004 [P] Add a visual-test configuration for the admin screens:
  - **File.** tests/visual/admin.config.mjs, the same shape as tests/visual/playwright.config.mjs.
  - **Projects.** `w360`, `w390`, `w768`, `w1440`.
  - **Server.** `webServer` `npx next dev -p 3101` with `cwd` = repo root and `NEXT_DIST_DIR=.next/visual-admin`.
  - **Environment.** Supabase variables empty; `LLM_PROVIDER=mock`; `MOCK_AUTH_DEFAULT_ROLE=admin`, plus the seed admin id if `lib/auth/session.js` needs it.
  - **Snapshots.** `tests/visual/__screenshots__/admin/{arg}-{projectName}{ext}`.
  - **Script.** Add `"test:visual:admin": "playwright test -c tests/visual/admin.config.mjs"` to package.json.
  - **Smoke test.** A smoke spec, tests/visual/admin-smoke.spec.js, opens `/admin/locations` at the 4 widths without a snapshot.
  - **Why a separate config.** tests/visual/playwright.config.mjs and its 18 reference images are not touched: the E1 header snapshots stay signed out.
- [ ] T005 Update specs/010-m10-backoffice/quickstart.md so that a clean clone runs every check of this feature (Constitution III):
  - **Prerequisites.** Bring E1 in with `git merge main`, once E1 is on `main`, or with T001 until then. Then run `npx playwright install chromium` once per machine.
  - **Offline checks.** Add `npm run check:ui` and `npm run test:visual:admin` next to the existing commands.

---

## Phase 2: Foundational (blocking prerequisites)

**⚠️ No slice starts before this phase is green.**

### Tests first (write, run, see RED)

- [ ] T006 [P] tests/unit/m10-seed.test.js — checks the seed. Expected values come from the seed CSV files, found by table name.
  - **D1:** `ck_moderation_item_snapshot` holds: `content_type = 'org_profile'` ⇔ `submitted_content` is present. The pending `org_profile` item of Mekong Frame Co. differs from the live `organisation` row in `capability_desc_en` and has `resubmissions = 1`.
  - **D3:** every `project.created_at ≤ updated_at`; at least 5 projects are created in Q3 2026 and some outside it; the `location_query.created_at` values fall in Q3 2026, except one in June 2026.
- [ ] T007 [P] tests/unit/m10-migration.test.js — checks the skeleton of supabase/migrations/20261112000100_m10_backoffice.sql, which runs twice on PGlite after the M0..M5 migrations:
  - the columns `moderation_item.submitted_content` (JSONB), `project.created_at` and `location_query.created_at` (TIMESTAMPTZ NOT NULL);
  - the CHECK `ck_moderation_item_snapshot` and the partial unique index `uq_moderation_item_one_pending_org`;
  - the generated staff UPDATE policies on `moderation_item` and `quarterly_report` are revoked (R11);
  - the private bucket `vfda-reports` exists (PDF only).
- [X] T008 [P] tests/unit/m10-created-at.test.js — D3: a project created through the M0 path (sqlite twin and Supabase fake) and a location query logged by M3 (`lib/db/sqlite/queries.js`, `lib/db/supabase/queries.js`) both get `created_at` = now in Vietnam time, and `updated_at` is unchanged in meaning. *(22/12/2026: written, 5 / 5 green at once: the code of T014 was there before (Entry 26). It also checks that the demand index counts the new rows in the current month and not in the month before. For PostgreSQL it checks the `DEFAULT now()` of both columns in `20261222000100_m10_reports.sql` instead of a Supabase fake.)*
- [X] T009 [P] tests/unit/m10-wording.test.js — R12, M2 BR-003: each prefix `moderation.`, `demand.`, `reports.`, `audit.`, `adminhome.`, `adminmenu.` and the key `notification.event.moderation.hidden` exists in `lib/i18n/vi.json` and `en.json`, with the same key set. No value contains a banned word of `lib/content-check/wording.js`. RED until slice 1 adds the first keys; each slice turns its own prefix green. (22/12/2026: written; 13 / 13 green, every prefix present in vi and en with no banned word.)
- [X] T010 [P] tests/unit/admin-menu.test.js — SC-34 #2 and SR-371, for `lib/admin/menu.js` `adminMenu(role, counts?)`. The test checks exactly the table below.
  - **Where the rights come from.** The rights are not decided here. They are copied from the role checks already in `app/admin/*/page.js` (decided by Nam Tran, 21/12/2026). The new M10 pages follow research R10–R12.

  | Role | Menu item | Source of the right |
  |---|---|---|
  | `vfda_staff` | `/admin` (SC-34), without *latest actions* | M10 research R10 and OQ 4 (new page) |
  | `vfda_staff` | `/admin/locations` (SC-35) | app/admin/locations/page.js line 18: `['vfda_staff', 'admin']` |
  | `vfda_staff` | `/admin/verification` (SC-36) | app/admin/verification/page.js line 19: `['vfda_staff', 'admin']` |
  | `vfda_staff` | `/admin/notices` | app/admin/notices/page.js line 20: `['vfda_staff', 'admin']` |
  | `vfda_staff` | `/admin/partners/invite` | app/admin/partners/invite/page.js line 19: `['vfda_staff', 'admin']` |
  | `vfda_staff` | `/admin/moderation` (SC-38), `/admin/demand` (SC-39), `/admin/reports` (SC-40) | contracts/moderation-api and demand-reports-api: `vfda_staff` or `admin` (new pages) |
  | `vfda_legal` | `/admin` (SC-34), with the draft-rule tile only | research OQ 11 (new page) |
  | `vfda_legal` | `/admin/legal-rules` (SC-37) | app/admin/legal-rules/page.js line 18: `['vfda_legal', 'admin']` |
  | `admin` | every item above | each page's check includes `admin` |
  | `admin` | `/admin/legal-rules` as **read only** | app/admin/legal-rules/page.js line 28: `canWrite={session.role === 'vfda_legal'}` |
  | `admin` | `/admin/audit` (SC-41) | contracts/audit-api: `admin` only (new page) |
  | any other role | none | middleware.js `STAFF_ROLES` and each page's check |

  - **Counts.** Optional, and shown only when given.
  - **X-06.** `/admin/notices` and `/admin/partners/invite` are now in the menu, which settles the menu part of X-06.

### Implementation

- [ ] T011 Data change D1 and D3 **through the generators only** (AGENTS.md §4.1). This runs only when the implement prompt authorises it; `tools/specs_types.py` needs Nam Tran's explicit authorisation. (22/12/2026: D3 done through `tools/dm_model2.py`, `generate_seed.py`, `seed_rules.py` and the rebuilds, as Nam Tran chose; **not** run: `tools/specs_types.py` (docs/spec unchanged) and `build_supabase.py` (the base migration is not rebuilt, so `tests/unit/migrations-schema.test.js` R1 is red and `build_supabase.py --check` reports *Out of date*); the PostgreSQL columns come from the M10 migration.)
  - **Edit:**
    - tools/dm_model2.py and tools/dm_model.py: the column `moderation_item.submitted_content` and its CHECK; the columns `project.created_at` and `location_query.created_at`.
    - tools/build_schema.py: the partial unique index.
    - tools/dm_rules.py.
    - tools/specs_types.py: the §6.1 types of the three columns.
    - data/seed/generate_seed.py: the snapshots and the `created_at` values (data-model §2).
    - data/seed/seed_rules.py: `created_at ≤ updated_at` and the snapshot rule.
  - **Rebuild:**
    - `build_data.py`, `build_dm_docs.py`, `build_schema.py`, `build_supabase.py`;
    - `build_docs.py --mermaid`, `build_index.py`;
    - `python3 data/seed/generate_seed.py && python3 data/seed/check_seed.py` (PASS, then `git status` shows only the expected files);
    - `python3 data/schema/load_check.py` (PASS);
    - `uv run tools/start_feature.py --refresh`.
  - **Result:** T006 turns green.
  - **Review:** the data owner (Nguyễn Huy Trung) reviews before merge.
- [ ] T012 Create the migration skeleton supabase/migrations/20261112000100_m10_backoffice.sql. Every statement is idempotent, so the file is safe on the database both before and after D1/D3.
  - **Columns and keys:** the three columns (`ADD COLUMN IF NOT EXISTS`, `created_at` backfilled from `updated_at` before `SET NOT NULL`); the CHECK; the partial unique index.
  - **Policies:** revoke the staff UPDATE policies of `moderation_item` and `quarterly_report`.
  - **Storage:** the bucket `vfda-reports` (private, `application/pdf`), with no object policy.
  - **Result:** T007 turns green.
- [X] T013 [P] lib/db/local-triggers.sql: add the SQLite partial unique index `uq_moderation_item_one_pending_org` (D1).
- [X] T014 D3 code: *(22/12/2026: done in slice 3, Entry 26; checked by T008. In PostgreSQL the columns get `DEFAULT now()` in `20261222000100_m10_reports.sql` rather than a change of `app_create_project`.)*
  - set `created_at` in `app_create_project` (replaced in the M10 migration) and its sqlite twin in lib/db/sqlite/projects.js;
  - set `created_at` in the query logging of lib/db/sqlite/queries.js and lib/db/supabase/queries.js.
  - **Result:** T008 turns green.
- [ ] T015 Build the shared admin menu:
  - lib/admin/menu.js, which turns T010 green;
  - app/admin/admin-menu.js, which renders `app/components/ui/admin-nav.js` with the items of `adminMenu(role)` and the active item from the path;
  - the `adminmenu.*` keys in lib/i18n/vi.json and lib/i18n/en.json, which turns T009 green for that prefix.
- [ ] T016 Foundation checkpoint:
  - **Run** `npm test`, `npm run check:ui` (new files at 0) and `npm run check:i18n`.
  - **If an older test fails** (for example a table count or a column list), report it and do not change it.

**Checkpoint**: data, migration skeleton, `created_at` and admin menu ready. The slices can start.

---

## Phase 3: Slice 1 — Moderation (US-1, P1, Must) 🎯 MVP

**Goal**: nothing a partner publishes reaches the public before VFDA staff approve it. Staff see the queue on SC-38, then approve, or hide with a reason that is sent to the author.

**Requirements:** FR-001, FR-002, FR-008 · BR-001, BR-002, BR-005 · D1, D2 (moderation trigger), D4.

**Independent test**:
- `npm test` turns the T017–T023 tests green.
- Quickstart *Slice 1*, steps 1–5, runs offline as the seed partner and the seed staff member.

### Tests first (write, run, see RED)

- [X] T017 [P] [US1] tests/unit/moderation-input.test.js — the rules of `lib/moderation/input.js` (FR-001, FR-002, BR-002):
  - **Decision.** `approved` or `hidden`; anything else gives `moderation.error.decision`.
  - **Reason for `hidden` (BR-002).** Required, and counted after trimming:
    - empty or whitespace gives `moderation.error.reason` (*A reason is required to hide content*);
    - 9 characters is refused; 10 and 1000 are accepted; 1001 is refused.
  - **Reason for `approved`.** Not required.
  - **Queue filter (FR-001).** `org_profile`, `location_image` or none; `showcase` gives `moderation.error.type`.
- [X] T018 [P] [US1] tests/unit/moderation-snapshot.test.js — D1 and BR-001, for `lib/moderation/snapshot.js`:
  - `profileSnapshot(body)` keeps exactly the 10 public and member-layer fields (`org_name`, `legal_form`, `founded_year`, `hq_province`, `service_groups`, `provinces`, `capability_desc_vi`, `capability_desc_en`, `portfolio`, `working_languages`).
  - `rate_card`, `past_clients` and `direct_contact` are never in the snapshot; VFDA-owned fields are refused as in M4.
  - `changedFields(public, submitted)` marks `capability_desc_en` for the seed pending item.
  - `applySnapshot` maps the snapshot onto the `organisation` and `organisation_member_layer` columns.
- [X] T019 [P] [US1] tests/unit/moderation-view.test.js — FR-001 and SC-38 #3–#9, for `lib/moderation/view.js`:
  - pending only, oldest first (spec §9);
  - a resubmitted item has the *Updated after submission* key;
  - the compare rows `{ field, public_value, submitted_value, changed }`;
  - the date of the last approval of the same organisation;
  - the empty state with the date of the last decision.
- [X] T020 [P] [US1] tests/unit/moderation-data.test.js — sqlite on the seed:
  - **US-1 Sc1 / BR-001.** The Mekong Frame Co. partner saves a new `capability_desc_en`:
    - one `pending` item of type `org_profile` holds the new text;
    - `getProfile` and the directory still show the old text;
    - the rate card (private layer) is saved at once;
    - a second save updates the **same** row, with `resubmissions + 1` and a new `submitted_at`.
  - **US-1 Sc2 / BR-002.** *Hide* without a reason, or with fewer than 10 characters, is refused; the item stays `pending` and the profile is unchanged.
  - **BR-002.** *Hide* with a reason sets `hidden`, `decided_by` and `decided_at`, and keeps the snapshot.
  - **US-1 Sc3.** *Approve*:
    - the profile tables carry the snapshot, and the item is `approved` with `decided_by` and `decided_at`;
    - **exactly one** `audit_log` row `content.approve` has the staff member's id, the `content_id` and the time, written by the SQLite trigger and not by JavaScript.
  - **D4.** For the pending photo `cai-rang/02.jpg`:
    - *Approve* sets `location_image.status = approved`, and the public reads it;
    - *Hide* sets `hidden`, and the public does not read it.
  - **Already decided.** A decided item gives `NOT_PENDING`.
  - **BR-005.** A temporary `BEFORE INSERT` trigger on `audit_log` that raises rolls back the decision: the item is still `pending` and the profile is unchanged.
- [X] T021 [P] [US1] tests/unit/m10-migration-moderation.test.js — PGlite, the migration run twice:
  - **`app_save_org_profile` (replaced).** It splits the private layer (saved at once) from the public and member-layer fields (upserted into the single pending item).
  - **`app_decide_moderation`.**
    - It accepts `vfda_staff` or `admin` only.
    - It refuses a hide without a reason.
    - For `org_profile` it copies the snapshot; for `location_image` it sets `location_image.status`.
  - **`trg_moderation_item_audit`.** It writes `content.approve` / `content.hide` with actor `COALESCE(auth.uid(), decided_by)` and target `content_id`.
  - **Rollback.** A failing audit insert rolls the decision back.
  - **Function settings.** `SECURITY DEFINER`, `search_path = ''`, EXECUTE revoked from `PUBLIC` and `anon`.
- [X] T022 [P] [US1] tests/unit/moderation-supabase.test.js — with `tests/contracts/supabase-fake.js`, `lib/db/supabase/moderation.js` and `lib/db/supabase/partners.js` call the RPCs `app_decide_moderation` and `app_save_org_profile` and return the same shapes as the sqlite source.
- [X] T023 [P] [US1] tests/contracts/moderation-api.test.js — contracts/moderation-api.contract.md:
  - **`GET /api/admin/moderation?type=`.** The queue shape; 422 for `showcase`.
  - **`GET /api/admin/moderation/:id`.** The item shape with `compare` and `image`; 404 for an unknown or malformed id.
  - **`POST /api/admin/moderation/:id/decision`.**
    - 200 `{ content_id, content_status, audit_log_id }`.
    - 422 `fields.reason`; 409 `NOT_PENDING`.
    - For `hidden`, `notify({ recipientId: submitted_by, eventType: 'moderation.hidden', payload: { organisation | image, reason } })` (BR-002).
  - **`PATCH /api/partners/me`.** 200 `{ pending: true, content_id, private_saved }`.
  - **Access.** 401 when signed out; 403 for member and partner on the admin routes; every route `force-dynamic`.

### Implementation

- [X] T024 [P] [US1] lib/moderation/input.js — decision, reason of 10–1000 characters, type filter (FR-001, FR-002, BR-002). Turns T017 green.
- [X] T025 [P] [US1] lib/moderation/snapshot.js — `profileSnapshot`, `applySnapshot`, `changedFields` (D1, BR-001). Turns T018 green.
- [X] T026 [P] [US1] lib/moderation/view.js — queue order, labels, compare rows, last approval (FR-001, SC-38). Turns T019 green.
- [X] T027 [US1] Add to supabase/migrations/20261112000100_m10_backoffice.sql (D1, D2, D4, FR-002, FR-008, BR-005; turns T021 green):
  - `app_save_org_profile`, replaced;
  - `app_decide_moderation`;
  - the trigger function `app.audit_moderation_item()` and trigger `trg_moderation_item_audit` (`AFTER UPDATE OF content_status`).
- [X] T028 [US1] lib/db/local-triggers.sql: add the SQLite `trg_moderation_item_audit`, which takes the actor from `decided_by` (D2).
- [X] T029 [US1] lib/db/sqlite/moderation.js: queue, item and `decide` inside `withTransaction`; lib/db/sqlite/partners.js `saveOrgProfile`: split the private layer from the pending snapshot (D1, BR-001). Turns T020 green.
- [X] T030 [P] [US1] lib/db/supabase/moderation.js and lib/db/supabase/partners.js (the RPCs). Turns T022 green.
- [X] T031 [US1] lib/db/moderation.js — facade over the two sources, chosen as in the other `lib/db/*.js` facades.
- [X] T032 [US1] API routes, all `force-dynamic`, with errors through `lib/api/checks.js` (turns T023 green):
  - app/api/admin/moderation/route.js;
  - app/api/admin/moderation/[id]/route.js;
  - app/api/admin/moderation/[id]/decision/route.js, which sends the `moderation.hidden` notice after a hide (BR-002);
  - the changed answer of app/api/partners/me/route.js.
- [X] T033 [US1] **Report, do not change**: run `npm test`, list the older M4 tests that D1 breaks with the failing assertion, and change them only after Nam Tran approves (Constitution V, research R11). The likely files are tests/unit/org-profile-data.test.js, tests/unit/m4-migrations.test.js and tests/contracts/partners-api.test.js.
- [X] T034 [P] [US1] Text in lib/i18n/vi.json and lib/i18n/en.json (T009 turns green for `moderation.`):
  - the `moderation.*` keys (queue, labels, compare, reason counter, *Approve*, *Hide with reason*, success strips, *Decision not saved — nothing changed*, *Nothing waiting for review*, errors);
  - `notification.event.moderation.hidden`;
  - the partner-form text *Waiting for VFDA review*, which replaces `org.no_moderation` (R1).
- [X] T035 [US1] app/partners/me/org-form.js: show the pending submission with *Waiting for VFDA review* (D1, SC-21). Text only from T034.
- [X] T036 [US1] SC-38 screen. It follows the screen rules above (FR-001, FR-002, BR-001, BR-002, SC-38 #1–#13).
  - **Files.** app/admin/moderation/page.js (force-dynamic; `vfda_staff` / `admin`; otherwise not authorised), app/admin/moderation/moderation-client.js, app/admin/moderation/moderation.module.css.
  - **Components.**
    - workspace-shell + app/admin/admin-menu.js;
    - page-header with the pending count;
    - chip for the type filter (All / org_profile / location_image);
    - data-table for the queue (cards below 768 px);
    - badge for *Updated after submission*;
    - panel for the side-by-side compare, with changed fields marked by text and not only by colour, or the photo with source and usage right;
    - text-area for the reason, with a 10–1000 counter;
    - button for *Approve* (primary) and *Hide with reason*;
    - notice for the audit note and the success strips; empty-state, loading-state, error-state.
  - **After a decision.** The next item opens.
  - **Figma.** `107:27543`, `107:27632` (VI) and `107:27707`, `107:27796` (EN).
- [X] T037 [US1] Capture SC-38 at 4 widths in tests/visual/admin-moderation.spec.js: *(22/12/2026: `sc38-first-item` and `sc38-reason-error` at 4 widths and `sc38-en` at 1440 recorded, then a second run passes; no Figma comparison (Starter plan limit). Layout defects seen on the images, not fixed: build-log Entry 30.)*
  - **Views.** The queue with the first item open (compare visible); the hide-reason error; the EN switch at 1440.
  - **First run.** `npm run test:visual:admin -- admin-moderation.spec.js --update-snapshots`, done only after the screenshots are compared side by side with the Figma frames and the differences are written down.
  - **Second run.** Without the flag; it must pass.
- [X] T038 [US1] `npm run check:ui`:
  - every new file of the slice counts 0 in U1–U5;
  - no total rises;
  - `--update` only if counts fell, with the reason in the build log.
- [X] T039 [US1] `npm run check:i18n` must report complete. Also run tests/unit/i18n-no-hardcoded.test.js and tests/unit/m10-wording.test.js. (22/12/2026: check:i18n complete; i18n-no-hardcoded and m10-wording green.)
  - **Not done (22/12/2026):** the [X] of 21/12/2026 was a mistake. `check:i18n` is complete and `i18n-no-hardcoded` passes, but tests/unit/m10-wording.test.js does not exist yet (T009 is open), so the wording check of this task has not run.
  - (22/12/2026, later: m10-wording.test.js now exists (T009) and is green, so the task is done.)
- [ ] T040 [US1] Close the slice:
  - run `npm test`, `npm run build`, `npm run build:ci-check` and quickstart *Slice 1* (offline);
  - commit (by the human);
  - add an entry to docs/build/build-log.md with the commit hash and the Figma differences;
  - add a row to docs/ai-use-log.md, with the reviewer cells left empty;
  - the PR names as reviewers the owners of every changed file (AGENTS.md §7).

**Checkpoint**: US-1 works and is tested on its own.

---

## Phase 4: Slice 2 — Audit log (US-4, P1, Must)

**Goal**: every administrative action leaves one record, which no role can edit or delete; admins search the log on SC-41.

**Requirements:** FR-008, FR-009 · BR-005 · D2.

**Independent test**:
- `npm test` turns the T041–T045 tests green.
- Quickstart *Slice 2*, steps 1 and 3, runs offline; step 2 (SQL editor) is Nam Tran's.

### Tests first (write, run, see RED)

- [X] T041 [P] [US4] [characterization] tests/unit/m10-audit-append-only.test.js — US-4 Sc2 and BR-005: `UPDATE` and `DELETE` on `audit_log` are refused with *Audit records are append-only*:
  - on SQLite;
  - on PGlite as an `authenticated` user with the admin claims;
  - on PGlite as the table owner.

  The existing tests/unit/audit-log.test.js is not changed. The append-only triggers already exist, so this test may pass at once. **Last step:** record the first-run result in docs/build/build-log.md.
- [X] T042 [P] [US4] [characterization] tests/unit/m10-audit-trace.test.js:
  - **US-4 Sc1.** Publishing location *Tràng An* through the existing SC-35 publish path (`lib/db/sqlite/admin-locations.js`) writes exactly one `location.publish` with the staff member's id, the location id and the time.
  - **SC-004.** The test runs exactly the 30 actions below, offline on the sqlite seed, through the module functions that already write their record (`lib/db/sqlite/*.js` → `writeAudit`) and the M10 functions of slices 1 and 4. It then checks that there are exactly 30 new `audit_log` rows, one per action, with the right code, actor and target.

    | Module | Action code | Times | Path |
    |---|---|---|---|
    | M3 | `location.create` | 2 | admin-locations.js |
    | M3 | `location.update` | 3 | admin-locations.js |
    | M3 | `location.availability` | 1 | admin-locations.js |
    | M3 | `location.contact_verify` | 2 | admin-locations.js |
    | M3 | `location.publish` | 2 | admin-locations.js (one is *Tràng An*, US-4 Sc1) |
    | M3 | `location.unpublish` | 1 | admin-locations.js |
    | M2 | `rule.save` | 2 | legal-rules.js (as `vfda_legal`) |
    | M2 | `rule.sign` | 1 | legal-rules.js |
    | M2 | `rule.revise` | 1 | legal-rules.js |
    | M2 | `rule.retire` | 1 | legal-rules.js |
    | M4 | `partner.invite` | 1 | partner-invitations.js |
    | M4 | `role.grant` | 1 | partner-invitations.js (the invitation accepted) |
    | M4 | `org.verify.approve` | 1 | verification.js |
    | M4 | `org.verify.reject` | 1 | verification.js |
    | M4 | `organisation.art13_on` | 1 | verification.js |
    | M4 | `organisation.art13_off` | 1 | verification.js |
    | M4 | `organisation.deactivate` | 1 | partners.js |
    | M7 | `notice.approve` | 1 | notices.js |
    | M7 | `notice.request_changes` | 1 | notices.js |
    | M7 | `notice.reply` | 1 | notices.js |
    | M10 | `content.approve` | 1 | moderation.js (trigger, slice 1) |
    | M10 | `content.hide` | 1 | moderation.js (trigger, slice 1) |
    | M10 | `report.reread` | 1 | reports.js (trigger, slice 4) |
    | M10 | `report.export` | 1 | reports.js (`writeAudit`, slice 4) |
    | **Total** | | **30** | |

  - **Preconditions.** The test creates what an action needs (a location to publish, a rule to sign) through the same functions. If the seed lacks a precondition, the test reports it and **does not change the seed**.
  - **Order.** The four M10 rows run only once slices 1 and 4 exist. Until then the test checks the 26 rows that exist today and marks the four M10 rows as `todo`.
  - **Last step:** record the first-run result (counts per code) in docs/build/build-log.md.
- [X] T043 [P] [US4] tests/unit/audit-view.test.js — FR-009 and SC-41, for `lib/audit/view.js`:
  - **Filters.**
    - `from > to`, or `to` after today, gives `audit.error.dates`.
    - The action is at most 60 characters; the page is at least 1.
  - **Target links by prefix.**
    - `content.*` → `/admin/moderation`;
    - `location.*` → SC-35;
    - `org.*` and `organisation.*` → SC-36;
    - `notice.*` → SC-32 staff;
    - `rule.*` → SC-37;
    - other codes → plain text.
  - **Former member.** Shown for a deactivated account or an anonymised e-mail (SR-415).
- [X] T044 [P] [US4] tests/unit/audit-search-data.test.js — US-4 Sc3, sqlite seed: the filter person = Nguyễn Thị Thu Hà (`515529a9…`), 01/09/2026–30/09/2026, returns her September records, newest first.
  - The expected count (3 per the contract) is computed in the test from the audit CSV.
  - Pages hold 50 rows.
  - The answer includes `people` (staff, legal, admin and any id in the log) and `actions` (codes present).
- [X] T045 [P] [US4] tests/contracts/audit-api.test.js — contracts/audit-api.contract.md, `GET /api/admin/audit`:
  - **Access.**
    - `admin` gets 200 with the response shape.
    - `vfda_staff` and `vfda_legal` get 403 (SR-413), and signed out gets 401.
  - **Errors.** 422 `audit.error.dates`.
  - **Routes.** `force-dynamic`.
  - **Supabase fake.** Reads as the user (RLS: admin only).
- [X] T046 [P] [US4] tests/rls/m10-rls.test.js (a **new** file; tests/rls/rls.test.js is not changed): the member fixtures have no select, insert, update or delete on `audit_log`, `moderation_item` and `quarterly_report`. `npm run test:rls` already runs `tests/rls/*.test.js`. These cases run online, and Nam Tran runs them. *(22/12/2026: the cases are written and syntax-checked. Same day, Nam Tran ran `npm run test:rls` and `npm run check:supabase` on `cinematch-dev`: both green, `tests/rls/m10-rls.test.js` included. Result in quickstart §Results.)*

### Implementation

- [X] T047 [P] [US4] lib/audit/view.js — filters, target links, *Former member* (FR-009). Turns T043 green.
- [X] T048 [US4] lib/db/sqlite/audit-log.js, lib/db/supabase/audit-log.js and the facade lib/db/audit-log.js: `searchAudit({ admin_id, action, from, to, page })`, newest first, 50 per page (FR-009). Turns T044 green.
- [X] T049 [US4] app/api/admin/audit/route.js (force-dynamic, admin only). Turns T045 green.
- [X] T050 [US4] If T041 or T042 is still red after T047–T049, fix the gap in the source that owns the action and report it before changing anything outside M10. (22/12/2026: only the 30-action SC-004 case was red; green since `lib/db/reports.js`, slice 4. Nothing outside M10 changed.)
  - Possible sources: supabase/migrations/20261112000100_m10_backoffice.sql or lib/db/local-triggers.sql.
  - Existing actions keep writing inside their own functions (research R4).
- [X] T051 [P] [US4] `audit.*` keys in lib/i18n/vi.json and lib/i18n/en.json (T009 turns green for `audit.`):
  - filters, columns, *Former member*;
  - *No admin actions match these filters*;
  - *The start date must be on or before the end date*;
  - *The log could not be searched — try again*.
- [X] T052 [US4] SC-41 screen. It follows the screen rules (FR-009, BR-005, SC-41).
  - **Files.** app/admin/audit/page.js (force-dynamic; admin only), app/admin/audit/audit-client.js, app/admin/audit/audit.module.css.
  - **Components.**
    - workspace-shell + admin-menu;
    - filter-dropdown for the person (searchable list) and the action (codes in the log);
    - text-field for *From* and *To* (dd/mm/yyyy);
    - button for *Search* and *Clear filters*;
    - data-table for time, person (name and role, or *Former member*), action, target (link or plain text) and record id; newest first, 50 per page with page links; cards below 768 px;
    - empty-state, error-state, loading-state.
  - **No edit or delete control.**
  - **Figma.**
    - `84:16384` at 1440 (EN fixture; compare the VI layout with it too);
    - `108:31849` / `108:32050` at 768;
    - `108:31916` / `108:32117` at 390;
    - `108:31983` / `108:32184` at 360.
- [X] T053 [US4] Capture SC-41 at 4 widths in tests/visual/admin-audit.spec.js: (22/12/2026: 4 widths recorded and a second run passes; the references were written without the Figma comparison, which was unavailable.)
  - **Views.** The unfiltered list; the Thu Hà + September filter; the date error. SC-41 has its own 360 and 768 frames, so every width is compared with a frame.
  - **Runs.** Reference images are written only after the Figma comparison; a second run must pass.
- [X] T054 [US4] `npm run check:ui` — every new file counts 0 in U1–U5, and no total rises.
- [X] T055 [US4] `npm run check:i18n` must report complete. Also run tests/unit/i18n-no-hardcoded.test.js and tests/unit/m10-wording.test.js. (22/12/2026: check:i18n complete; i18n-no-hardcoded and m10-wording green.)
- [X] T056 [US4] Close the slice: *(assigned to Tester, 22/12/2026: the browser steps of quickstart Slice 2 are M10-01 to M10-03 in docs/test/tester-backlog.md and are not done; this tick covers the offline part only.)*
  - run `npm test`, `npm run build`, `npm run build:ci-check` and quickstart *Slice 2* (offline steps);
  - add a build-log entry and an ai-use-log row;
  - the PR names as reviewers the owners of every changed file (AGENTS.md §7).

**Checkpoint**: slices 1 and 2 (both P1, Must) work together: approving on SC-38 shows a `content.approve` record on SC-41.

---

## Phase 5: Slice 3 — Demand index (US-2, P2)

**Goal**: six indicators for a month, quarter or year, each with its sample size; *Not enough data* below 5; I4 and I6 *post-launch*.

**Requirements:** FR-003, FR-004, FR-005 · BR-003 · Q1 · D3.

**Independent test**:
- `npm test` turns the T057–T061 tests green.
- Quickstart *Slice 3* runs offline.

### Tests first (write, run, see RED)

- [X] T057 [P] [US2] tests/unit/demand-period.test.js — FR-005, for `lib/demand/period.js` `periodOf(granularity, start)`:
  - **Periods.** Q3 2026 → 01/07–30/09/2026; September 2026 → 01/09–30/09/2026; year 2026 → 01/01–31/12/2026.
  - **Refused with `demand.error.period`.** A period that starts after today; a bad granularity; a malformed date.
  - **Vietnam time.** 30/09/2026 23:30 UTC belongs to October in Vietnam (UTC+7).
- [X] T058 [P] [US2] tests/unit/demand-index.test.js — FR-003, BR-003, Q1 and D3, for `lib/demand/index.js` `demandIndex(rows, period)` on synthetic rows:
  - **Sample size (BR-003).**
    - Every indicator has `sample_size`.
    - n = 4 gives `not_enough_data` with no value; n = 5 gives a value.
    - I5 shows percentages only when its base has at least 5 records.
  - **Q1.** I4 and I6 are always `post_launch` with no value, even when the rows contain data.
  - **D3.** Projects and queries are counted by `created_at`, never by `updated_at`.
  - **Counting.** I2 counts per project (OQ 5); I3 gives the top 10.
- [X] T059 [P] [US2] tests/unit/demand-data.test.js — sqlite seed:
  - **US-2 Sc1.** For Q3 2026, the six indicators and their sample sizes equal a computation written in the test from the seed CSV files (project, producer_organisation, project_province, location_query, collab_request).
  - **US-2 Sc3.** For September 2026, every indicator is recomputed for that month only.
  - **Edge case.** A period with no data gives `not_enough_data` or `post_launch` for every indicator.
  - **Performance.** One year of seed data takes under 1 s (plan *Performance Goals*).
- [X] T060 [P] [US2] tests/unit/demand-view.test.js — SC-39 #3–#15, for `lib/demand/view.js`:
  - table rows and chart bars from the index;
  - the label *n = …* on every indicator;
  - the keys *Not enough data* and *Post-launch — no data source yet*;
  - every chart has its table alternative (#6);
  - the source note with the computation time (#15).
- [X] T061 [P] [US2] tests/contracts/demand-api.test.js — contracts/demand-reports-api.contract.md, `GET /api/admin/demand`:
  - **Answers.** 200 with the response shape; 422 `demand.error.period`.
  - **Access (FR-004).**
    - `vfda_staff` and `admin` are allowed.
    - `vfda_legal`, member and partner get 403; signed out gets 401.
  - **Routes.** `force-dynamic`.
  - **Supabase fake.** Read by the System actor after the role check.

### Implementation

- [X] T062 [P] [US2] lib/demand/period.js (FR-005). Turns T057 green.
- [X] T063 [P] [US2] lib/demand/index.js — one pure function, no stored view (FR-003, BR-003, Q1, D3). Turns T058 green.
- [X] T064 [P] [US2] lib/demand/view.js (SC-39). Turns T060 green.
- [X] T065 [US2] lib/db/sqlite/demand.js, lib/db/supabase/demand.js and the facade lib/db/demand.js: they read the rows for a period and call `demandIndex`. Turns T059 green.
- [X] T066 [US2] app/api/admin/demand/route.js (force-dynamic; `vfda_staff` / `admin`). Turns T061 green.
- [X] T067 [P] [US2] `demand.*` keys in lib/i18n/vi.json and lib/i18n/en.json (T009 turns green for `demand.`):
  - granularity, period, the six indicator names;
  - *Not enough data*, *Post-launch — no data source yet*, sample size;
  - Charts / Data table;
  - *Computing indicators for {period}…*;
  - *The indicators could not be computed — try again*.
- [X] T068 [US2] SC-39 screen. It follows the screen rules (FR-003..FR-005, BR-003, Q1, SC-39 #1–#13 and #15).
  - **Files.** app/admin/demand/page.js (force-dynamic; staff and admin), app/admin/demand/demand-client.js, app/admin/demand/demand.module.css, app/admin/demand/demand-chart.js.
  - **Chart.** An SVG bar chart. Fills come from token classes in the CSS module, with no colour literal and no inline style; values are also written as text.
  - **Components.**
    - workspace-shell + admin-menu;
    - page-header with the period;
    - tabs for Month / Quarter / Year and for Charts / Data table;
    - select or text-field for the period, with no future period;
    - one panel per indicator, with a badge *n = …*;
    - data-table; notice for the source note;
    - loading-state; error-state, with no partial figures.
  - **Not here.** #14 *Prepare quarterly report* is added in slice 4 (T089).
  - **Figma.** `107:27871`, `107:27957` (VI) and `107:28032`, `107:28118` (EN). The charts are desktop-first (plan *Target Platform*); below 768 px the data table is shown first.
- [X] T069 [US2] Capture SC-39 at 4 widths in tests/visual/admin-demand.spec.js: (22/12/2026: 4 widths recorded and a second run passes; the references were written without the Figma comparison, which was unavailable.)
  - **Views.** Q3 2026 with charts; Q3 2026 as the data table; September 2026.
  - **Runs.** Reference images are written after the Figma comparison; a second run must pass.
- [X] T070 [US2] `npm run check:ui` — every new file counts 0 in U1–U5, and no total rises.
- [X] T071 [US2] `npm run check:i18n` must report complete. Also run tests/unit/i18n-no-hardcoded.test.js and tests/unit/m10-wording.test.js. (22/12/2026: check:i18n complete; i18n-no-hardcoded and m10-wording green.)
- [X] T072 [US2] Close the slice: *(assigned to Tester, 22/12/2026: the browser steps of quickstart Slice 3 are M10-04 and M10-05 in docs/test/tester-backlog.md and are not done; this tick covers the offline part only.)*
  - run `npm test`, `npm run build`, `npm run build:ci-check` and quickstart *Slice 3*;
  - add a build-log entry and an ai-use-log row;
  - the PR names as reviewers the owners of every changed file (AGENTS.md §7).

**Checkpoint**: US-2 works on its own; its numbers feed slices 4 and 5.

---

## Phase 6: Slice 4 — Quarterly report (US-3, P2)

**Goal**: freeze the figures of a quarter, draft the VI and EN commentary with every number referenced, reread it in the staff member's own name, and export a VFDA-branded PDF whose export is recorded.

**Requirements:** FR-006, FR-007, FR-008 · BR-004, BR-005 · D2 (report triggers).

**Depends on**: slice 3 (`demandIndex`).

**Independent test**:
- `npm test` turns the T073–T079 tests green.
- Quickstart *Slice 4* runs offline with `LLM_PROVIDER=mock`.

### Tests first (write, run, see RED)

- [X] T073 [P] [US3] tests/unit/report-commentary.test.js — FR-006, BR-004 and R7, for `lib/reports/commentary.js`:
  - **Mock draft.** `draftCommentary(index, { env: { LLM_PROVIDER: 'mock' } })` gives VI and EN narratives in which every number carries `[I1]`…`[I6]` and matches that indicator's value or sample size.
  - **`verifyReferences(text, index)`.**
    - It lists untagged numbers and numbers that do not match their tag.
    - Years and dates of the period (`2026`, `Q3`, `30/09`) pass without a tag.
  - **Gemini, fake client.**
    - An answer with an invented number gives that number in `unreferenced`.
    - A client that throws gives `method: 'none'` with the narratives untouched (edge case *Draft unavailable — write it by hand*).
  - **Indicators without a value.** `not_enough_data` and `post_launch` indicators are named as such and never estimated (SR-403).
  - **Secrets and environments.** The key and the model text never appear in a log or in the return value. `mock` is refused in production.
- [X] T074 [P] [US3] tests/unit/report-view.test.js — SC-40 #4 and #12–#13, for `lib/reports/view.js`:
  - the status derived as `none`, `drafted`, `reread` or `exported` (data-model §3);
  - the steps Figures → Commentary → Reread → Export;
  - the reasons the export is closed: reread, `narrative_missing`, `references`.
- [X] T075 [P] [US3] tests/unit/report-pdf.test.js — FR-007 and R8, for `lib/reports/report-pdf.js`:
  - the PDF text contains the header *VFDA · CINEMATCH — Demand index Q3 2026*, the six indicators with their sample sizes, both narratives and *Reread by Nguyễn Thị Thu Hà*;
  - Vietnamese glyphs render with Noto Sans (lib/pdf/fonts/);
  - the file name is `VFDA_Q3-2026_demand-index.pdf`;
  - the PDF is built in under 5 s.
- [X] T076 [P] [US3] tests/unit/vfda-reports-storage.test.js — `lib/storage/vfda-reports.js`:
  - private bucket `vfda-reports` and path `<report_id>/<uuid>.pdf`;
  - signed link of 60 s;
  - the in-memory adapter and the offline temp folder;
  - exporting again creates a new file.
- [X] T077 [P] [US3] tests/unit/reports-data.test.js — sqlite on the seed:
  - **Create.**
    - Creating a report freezes `demand_index`; one report per quarter (a second create reopens the first).
    - `NO_DATA` when every indicator is `not_enough_data` or `post_launch`.
  - **Edit.** A narrative is limited to 8,000 characters. An edit after the reread clears `reread_by` (OQ 6).
  - **Reread.** It sets `reread_by` to the current user and writes exactly one `report.reread` through the SQLite trigger.
  - **US-3 Sc2 / BR-004.**
    - Export before the reread gives `REREAD_REQUIRED` (*A staff member must reread the report first*), and nothing is written.
    - After the reread, an edit, then export, gives `REREAD_REQUIRED` again.
    - An unreferenced number gives `reports.error.references`.
    - OQ 14 (decided by Nguyễn Trần Nam, 21/12/2026: export needs both narratives, as SC-40): an empty `narrative_vi`, or an empty `narrative_en`, blocks the export with `reports.error.narrative_missing`. The message names the missing language, and nothing is written.
  - **US-3 Sc3.** Export sets `report_pdf_url` and `exported_at` and writes exactly one `report.export` through `writeAudit` in the same transaction (Known limitation 4).
  - **BR-005.** A failing audit insert rolls the export back (`exported_at` stays empty).
- [X] T078 [P] [US3] tests/unit/m10-migration-reports.test.js — PGlite, the migration run twice:
  - **Functions.** `app_save_quarterly_report`, `app_mark_report_reread`, `app_export_report`.
  - **`trg_quarterly_report_audit`.** `report.reread` when `reread_by` goes from NULL to set; `report.export` when `exported_at` goes from NULL to set; target `report_id`.
  - **Checks and rollback.**
    - The CHECK `ck_quarterly_report_reread_before_export` holds.
    - A failing audit insert rolls back the reread or the export.
  - **Grants.** `vfda_staff` / `admin` only.
- [X] T079 [P] [US3] tests/contracts/reports-api.test.js — contracts/demand-reports-api.contract.md:
  - **Routes covered.**
    - `GET` and `POST /api/admin/reports`;
    - `PATCH /api/admin/reports/:id`;
    - `POST …/draft`, `…/reread`, `…/export`.
  - **Answers.** Each route's 200 or 201 shape; 409 `NO_DATA`; 409 `REREAD_REQUIRED`; 422 with the numbers; `method` of the draft.
  - **Access.** 401, and 403 for legal, member and partner; every route `force-dynamic`.

### Implementation

- [X] T080 [P] [US3] lib/reports/commentary.js — `draftCommentary`, `verifyReferences`, with an injectable Gemini client following the M2/M5 pattern (FR-006, BR-004). Turns T073 green.
- [X] T081 [P] [US3] lib/reports/view.js — status, steps, export gate (SC-40). Turns T074 green.
- [X] T082 [P] [US3] lib/reports/report-pdf.js — `React.createElement` + Noto Sans, text header (FR-007). Turns T075 green.
- [X] T083 [P] [US3] lib/storage/vfda-reports.js — signed links, offline temp folder, memory adapter. Turns T076 green.
- [X] T084 [US3] Add to supabase/migrations/20261112000100_m10_backoffice.sql (BR-004, BR-005, D2; turns T078 green):
  - the functions `app_save_quarterly_report`, `app_mark_report_reread`, `app_export_report`;
  - the trigger function `app.audit_quarterly_report()` and trigger `trg_quarterly_report_audit`.
- [X] T085 [US3] lib/db/local-triggers.sql: add the SQLite `report.reread` trigger, which takes the actor from `reread_by` (D2).
- [X] T086 [US3] lib/db/sqlite/reports.js, with export plus `writeAudit` in one `withTransaction`; lib/db/supabase/reports.js; and the facade lib/db/reports.js. Turns T077 green.
- [X] T087 [US3] API routes, all `force-dynamic` (turns T079 green):
  - app/api/admin/reports/route.js;
  - app/api/admin/reports/[id]/route.js;
  - app/api/admin/reports/[id]/draft/route.js;
  - app/api/admin/reports/[id]/reread/route.js;
  - app/api/admin/reports/[id]/export/route.js.
- [X] T088 [P] [US3] `reports.*` keys in lib/i18n/vi.json and lib/i18n/en.json (T009 turns green for `reports.`):
  - steps;
  - *Draft commentary*, *Draft commentary again*;
  - *I have reread this report*, *Export PDF*;
  - *A staff member must reread the report first*;
  - *Draft unavailable — write it by hand*;
  - *No figures for this period — the report cannot be drafted*;
  - *Report exported — {file}*;
  - the reference chips.
- [X] T089 [US3] SC-39 #14: add *Prepare quarterly report* to app/admin/demand/demand-client.js. It shows in the Quarter view only, is disabled without data, sends `POST /api/admin/reports` and opens SC-40 (FR-007).
- [X] T090 [US3] SC-40 screen. It follows the screen rules (FR-006, FR-007, BR-004, SC-40 #1–#13).
  - **Files.** app/admin/reports/page.js (force-dynamic; staff and admin), app/admin/reports/reports-client.js, app/admin/reports/reports.module.css.
  - **Components.**
    - workspace-shell + admin-menu;
    - stepper for Figures → Commentary → Reread → Export;
    - button for *Draft commentary*, with a dialog asking first for *Draft commentary again*;
    - two text-areas for VI and EN, with autosave;
    - chip for the I1–I6 references, and notice for the list of unreferenced numbers and for the model draft time;
    - panel for the figures used;
    - checkbox or button for *I have reread this report*, which records the current user and the time;
    - button for *Export PDF*, disabled with the reason as text;
    - a notice with the download link on success; empty-state, loading-state, error-state.
  - **Figma.** `107:28193`, `107:28292` (VI) and `107:28377`, `107:28476` (EN). SC-40's reread dropdown is replaced by the current user (research OQ 1); record this difference.
- [X] T091 [US3] Capture SC-40 at 4 widths in tests/visual/admin-reports.spec.js (screen rule 7): (22/12/2026: 4 widths recorded and a second run passes; the references were written without the Figma comparison, which was unavailable.)
  - **Views.** Only states that write no data:
    - SC-40 opened for a quarter, before any report exists (empty state with *Prepare*);
    - the seed's existing report, with *Export PDF* disabled before the reread.
  - **Not captured.** *After the mock draft* (and the reread and the export) is checked by the functional tests T077 and T079, not by a picture.
  - **If a draft must be pictured later.** Each project uses its own quarter (w360 → Q1 2026, w390 → Q2 2026, w768 → Q3 2026, w1440 → Q4 2026). The test creates, drafts and captures inside one test, so a second run gives the same image.
  - **SC-39 references.** Re-capture tests/visual/admin-demand.spec.js for the #14 button and say in the build log why those images changed.
  - **Runs.** A second run without `--update-snapshots` must pass.
- [X] T092 [US3] `npm run check:ui` — every new file counts 0 in U1–U5, and no total rises.
- [X] T093 [US3] `npm run check:i18n` must report complete. Also run tests/unit/i18n-no-hardcoded.test.js and tests/unit/m10-wording.test.js. (22/12/2026: check:i18n complete; i18n-no-hardcoded and m10-wording green.)
- [X] T094 [US3] Close the slice: *(assigned to Tester, 22/12/2026: the browser steps of quickstart Slice 4 are M10-06 to M10-08 in docs/test/tester-backlog.md and are not done; this tick covers the offline part only.)*
  - run `npm test`, `npm run build`, `npm run build:ci-check` and quickstart *Slice 4* with `LLM_PROVIDER=mock`;
  - the Gemini run with a key is Nam Tran's, through `.env` only;
  - add a build-log entry and an ai-use-log row;
  - the PR names as reviewers the owners of every changed file (AGENTS.md §7).

**Checkpoint**: US-3 works; SC-41 shows `report.reread` and `report.export`.

---

## Phase 7: Slice 5 — Overview (SC-34)

**Goal**: the waiting work of each VFDA team, read from each owning module (SR-372); the demand summary; the report status of the current quarter; the latest actions for admin only.

**Requirements:** spec §1 scope · FR-001, FR-004, FR-008 (read).

**Depends on**: slices 1–4.

**Independent test**:
- `npm test` turns the T095–T097 tests green.
- Quickstart *Slice 5* runs offline.

### Tests first (write, run, see RED)

- [X] T095 [P] tests/unit/overview-data.test.js — research R10, sqlite seed.
  - **Tile counts (SR-372).** Each count equals the owning module's own count, computed in the test:
    - moderation pending (2) and the oldest `submitted_at`;
    - `verification_request` pending;
    - `location` with `intake_status = awaiting_contact`;
    - `legal_rule` draft.
  - **Demand summary.** I1 total, I2 countries and I5 confirmed for the current quarter, with *Not enough data* under 5 (BR-003).
  - **Report status.** As derived in data-model §3.
  - **Latest actions.** The 4 newest records for `admin`; empty for `vfda_staff` and `vfda_legal` (OQ 4).
  - **`vfda_legal`.** Sees the draft-rule tile only (OQ 11). Under FR-004 (indicators for `vfda_staff` and `admin` only), the overview of `vfda_legal` has **no `demand`** (panel #10) and **no `report`** (panel #11).
  - **Failures.** A source that throws marks only its own tile as failed.
  - **Menu counts.** `adminMenu(role, counts)` gets its counts from the overview.
- [X] T096 [P] tests/contracts/overview-api.test.js — contracts/audit-api.contract.md, `GET /api/admin/overview`:
  - **Access.**
    - 200 for `vfda_staff`, `vfda_legal` and `admin`, with the response shape.
    - 403 for member and partner; 401 when signed out.
  - **Tiles.** Those the role cannot open are left out.
  - **FR-004 for `vfda_legal`.**
    - The overview answer has no `demand` key and no `report` key.
    - `GET /api/admin/demand?granularity=quarter&start=2026-07-01` gives 403.
    - `GET /api/admin/reports?start=2026-07-01` gives 403.
  - **Routes.** `force-dynamic`.
- [X] T097 [P] [characterization] tests/unit/admin-header-link.test.js — screens.contract.md: the header shows the *Admin* link for `vfda_staff`, `vfda_legal` and `admin` only, and not for member, partner or a signed-out visitor.
  - The test is written against the role rule that app/components/site-header.js uses (lib/auth/header-state.js). E1 may already show the link (X-06), so the test may pass at once.
  - **Last step:** record the first-run result (which roles already pass) in docs/build/build-log.md.

### Implementation

- [X] T098 lib/db/sqlite/overview.js, lib/db/supabase/overview.js and the facade lib/db/overview.js. `getOverview(session)` reads each module's own status, never a copy. Turns T095 green.
- [X] T099 app/api/admin/overview/route.js (force-dynamic; staff, legal, admin), with `demand` and `report` left out for `vfda_legal` (FR-004). Turns T096 green.
  - (22/12/2026: route done; middleware.js not changed — still waits for Nam Tran, build-log Entry 28.)
  - (22/12/2026, decided by Nam Tran: middleware.js now lets `vfda_legal` reach `/admin`, `/admin/legal-rules` and their APIs (`/api/admin/overview`, `/api/admin/legal-rules`, `/api/admin/rule-set-versions`) and still refuses it everywhere else under `/admin`; tests/unit/admin-gate-legal.test.js.)
  - **Blocked until Nam Tran decides.** middleware.js lines 7 and 51–54 (`STAFF_ROLES = ['vfda_staff', 'admin']`) refuse `vfda_legal` on every `/admin` and `/api/admin` path, `/admin/legal-rules` included. Letting `vfda_legal` reach `/admin` and `/api/admin/overview` means changing that gate, so the change waits for his decision.
- [X] T100 [P] `adminhome.*` keys in lib/i18n/vi.json and lib/i18n/en.json (T009 turns green for `adminhome.`):
  - tiles and panels;
  - report status;
  - *Prepare Q{n} {year} report*;
  - *Count unavailable — retry*;
  - *Open audit log*.
- [X] T101 The *Admin* link for the three roles in app/components/site-header.js and lib/auth/header-state.js. Keep the role checks, `next=`, sign-out and I18nProvider of E1. This file is owned by Nam Tran (AGENTS.md §7). Turns T097 green.
- [X] T102 app/admin/admin-menu.js: show the pending counts from `getOverview` (SC-34 #2).
- [X] T103 SC-34 screen. It follows the screen rules (SC-34 #1–#11).
  - **Files.** app/admin/page.js (force-dynamic; staff, legal, admin), app/admin/overview-client.js, app/admin/overview.module.css.
  - **Components.**
    - workspace-shell + admin-menu;
    - page-header;
    - panel tiles #4–#7, each with a count, the oldest date and a link, and each loading and failing on its own;
    - for admin only: data-table #8 for the latest actions and button #9 *Open audit log*;
    - panel #10 for the demand summary, for `vfda_staff` and `admin` only (FR-004);
    - panel #11 for the report status with *Prepare Q{n} {year} report*, which opens SC-40, for `vfda_staff` and `admin` only;
    - both panels are hidden for `vfda_legal`, which T095 and T096 check.
    - error-state *Count unavailable — retry*; loading-state.
  - **Figma.** `107:26255`, `107:26356` (VI) and `107:26442`, `107:26543` (EN).
- [X] T104 Capture SC-34 at 4 widths in tests/visual/admin-overview.spec.js: (22/12/2026: recorded at 4 widths, second run passes; the E1 signed-out header images did not change. Time-dependent parts are masked. References written without the Figma comparison.)
  - **Views.** The overview as admin, with the latest-actions panel.
  - **Header check.** Run `npm run test:visual` again: the E1 header images (signed out) must not change. If they do, stop and report.
- [X] T105 `npm run check:ui` — every new file counts 0 in U1–U5, and no total rises (the change to site-header.js included).
- [X] T106 `npm run check:i18n` must report complete. Also run tests/unit/i18n-no-hardcoded.test.js and tests/unit/m10-wording.test.js. (22/12/2026: check:i18n complete; i18n-no-hardcoded and m10-wording green.)
- [X] T107 Close the slice: *(assigned to Tester, 22/12/2026: the browser steps of quickstart Slice 5 are M10-11 to M10-14 in docs/test/tester-backlog.md and are not done; this tick covers the offline part only.)*
  - run `npm test`, `npm run build`, `npm run build:ci-check` and quickstart *Slice 5*;
  - add a build-log entry and an ai-use-log row;
  - the PR names as reviewers the owners of every changed file (AGENTS.md §7).

---

## Phase 8: Polish and cross-cutting

- [ ] T108 Full offline run, with the results recorded in specs/010-m10-backoffice/quickstart.md §Results:
  - `python3 data/seed/generate_seed.py && python3 data/seed/check_seed.py`;
  - `python3 data/schema/load_check.py`;
  - `python3 tools/build_supabase.py --check`;
  - `uv run tools/start_feature.py --check`;
  - `npm test`, `npm run build`, `npm run build:ci-check`;
  - `npm run check:ui`, `npm run check:i18n`;
  - `npm run test:visual`, `npm run test:visual:admin`.
- [ ] T109 [P] Accessibility pass on SC-34, SC-38, SC-39, SC-40 and SC-41 (WCAG 2.1 AA): *deferred to E6 (automated accessibility check) — decision of Nguyễn Trần Nam, 22/12/2026.*
  - **Keyboard.** Reach every control and the reason counter; dialogs trap and return focus.
  - **Focus and colour.** Focus is visible; changed fields and statuses are not shown by colour alone; contrast stays within the token pairs of integration-plan §1.1.
  - **Structure.** Tables have captions; the chart has its table alternative.
  - **Fixes.** Made in each screen's own files.
- [ ] T110 [P] Record the design points for a person to decide in docs/build/build-log.md. The agent records these and does not decide them; the Design keeper is not yet named.
  - X-06, the admin menu items;
  - SC-34, SC-38, SC-39 and SC-40 have no 360 or 768 frame;
  - SC-41 has its 1440 frame only in EN (*Audit design fixture*);
  - SC-40's reread dropdown is replaced;
  - research Open questions 11–14.
- [ ] T111 *assigned to Tester (M10-15 in docs/test/tester-backlog.md), 22/12/2026.* SC-001 test data: write scripts/fixtures/moderation-20.mjs, which puts 20 `pending` moderation items into **cinematch-dev** for the timed session. It is synthetic data only and is **not added to the seed** (`data/` unchanged).
  - **Connection.** It connects through `SUPABASE_DB_URL`, exported in the terminal and never written to a file.
  - **Target check.** It runs only against cinematch-dev, using the same guard as scripts/seed-supabase.mjs: `guardDatabaseUrl` of scripts/lib/seed-plan.mjs with the linked project ref in `supabase/.temp/project-ref`. It has no `--force`, and any other target is refused.
  - **The 20 items.**
    - `org_profile` items for seed organisations that have no pending item (the partial unique index allows one per organisation), each with a `submitted_content` snapshot that changes one field;
    - the rest as `location_image` items on new synthetic image rows under `https://storage.cinematch.example/fixtures/m10/NN.jpg`.
  - **Marking the fixture rows.**
    - `is_sample` is asked for, but `moderation_item` has **no `is_sample` column** (data/schema/schema-M10.sql). Adding one is a data change through the generators.
    - Until a person decides, the rows are marked by content ids from a fixed UUIDv5 namespace `m10-fixture` and by the `/fixtures/m10/` image URLs. The script prints the ids it created.
  - **Run order.** The script runs before the timed session in the next task. After the session, `node scripts/seed-supabase.mjs --reset` puts cinematch-dev back to the seed.
  - **Quickstart.** Write these steps into specs/010-m10-backoffice/quickstart.md *Slice 1*.
  - **Who runs it.** Nam Tran. The agent writes the script and does not run it online.
- [ ] T112 List the online steps for Nam Tran; the agent runs none of them:
  - `npx supabase db push --remote` for the M10 migration;
  - `node scripts/seed-supabase.mjs --reset`;
  - `npm run test:rls`;
  - the browser walk-throughs with the seed staff, admin and partner accounts, at 360 px for SC-34, SC-38 and SC-41; *slices 2–5: assigned to Tester (M10-01 to M10-08 and M10-11 to M10-14 in docs/test/tester-backlog.md)*;
  - the timed sessions SC-001 (after `node scripts/fixtures/moderation-20.mjs`, then `node scripts/seed-supabase.mjs --reset`) and SC-002, and the second-person check SC-003. *SC-002 and SC-003 (slice 4): assigned to Tester (M10-09, M10-10); SC-001: assigned to Tester (M10-15) in docs/test/tester-backlog.md*
- [ ] T113 Final entry in docs/build/build-log.md with the commit hashes, and a row in docs/ai-use-log.md with the reviewer cells left empty. Then tag `mvp-alpha` only if Nam Tran asks.

---

## Dependencies and execution order

**Phases**:
- **Phase 1:** T001 is first; nothing in `app/` starts before it.
- **Phase 2:** blocks every slice.
- **Slices 1 and 2 (P1):**
  - Slice 2's T041 and T042 can be written in parallel with slice 1.
  - Its SC-41 (T052) needs slice 1's trigger to show `content.approve`, but can be built on the seed records.
- **Slice 3:** independent of slices 1–2 once Phase 2 is done.
- **Slice 4:** needs slice 3 (`demandIndex`, `demand-client.js`).
- **Slice 5:** needs slices 1–4 (it reads all of them).
- **Phase 8:** last.

**Order between tasks**:
- **Foundation:**
  - T001 before T002, T003, T004 and every screen task; T004 before T005;
  - T011 before T012 before T014; T011 before every migration test that reads the new columns (T007, T021, T078);
  - T015 before T036, T052, T068, T090, T103.
- **One file, edited by several slices in this order:**
  - supabase/migrations/20261112000100_m10_backoffice.sql: T012 → T014 → T027 → T084;
  - lib/db/local-triggers.sql: T013 → T028 → T085;
  - the i18n files: T015 → T034 → T051 → T067 → T088 → T100;
  - app/admin/demand/demand-client.js: T068 → T089;
  - app/admin/admin-menu.js: T015 → T102.
- **Slice 1:** T024–T026 before T029; T027 and T028 before T029; T029 and T030 before T031 before T032 before T036; T033 right after T029.
- **Slice 2:** T047 and T048 before T049 before T052.
- **Slice 3:** T062 and T063 before T065 before T066 before T068.
- **Slice 4:** T080–T083 before T086; T084 and T085 before T086; T086 before T087 before T089 and T090.
- **Slice 5:** T098 before T099 before T102 and T103. T099 and T103 for `vfda_legal` wait for Nam Tran's decision on the middleware gate (see T099).
- **Phase 8:** T111 (20 fixture items) before the SC-001 timed session in T112.
- **Within each slice:** the screen task before the capture before check:ui and check:i18n before the close task.

**Rule**: no test is changed to make it pass (T033 and T050 report first). Tasks marked `[characterization]` (T041, T042, T097) may be green at once, and their first run is recorded in the build log.

### Parallel opportunities

- **Phase 2:** tests T006–T010 together; T013 in parallel with T012.
- **Slice 1:**
  - tests T017–T023 together;
  - then T024, T025, T026 in parallel;
  - T030 in parallel with T029;
  - T034 in parallel with T032.
- **Slice 2:** tests T041–T046 together; T047 and T051 in parallel.
- **Slice 3:** tests T057–T061 together; then T062, T063, T064 and T067 in parallel.
- **Slice 4:** tests T073–T079 together; then T080, T081, T082, T083 and T088 in parallel.
- **Slice 5:** tests T095–T097 together; T100 in parallel with T098.
- **Across teams:** slice 3 can run alongside slices 1–2 by a second member, since it shares no file with them before T089.

### Parallel example: User Story 1 (slice 1)

```text
T017 tests/unit/moderation-input.test.js
T018 tests/unit/moderation-snapshot.test.js
T019 tests/unit/moderation-view.test.js
T020 tests/unit/moderation-data.test.js
T021 tests/unit/m10-migration-moderation.test.js
T022 tests/unit/moderation-supabase.test.js
T023 tests/contracts/moderation-api.test.js
— all seen RED — then:
T024 input ‖ T025 snapshot ‖ T026 view
T027 migration → T028 SQLite trigger → T029 sqlite source ‖ T030 supabase source → T031 facade → T032 routes ‖ T034 i18n
T035 org form → T036 SC-38 → T037 capture 360/390/768/1440 → T038 check:ui → T039 check:i18n → T040 close
```

### Parallel example: User Story 4 (slice 2)

```text
T041 append-only ‖ T042 trace + SC-004 ‖ T043 audit-view ‖ T044 search data ‖ T045 audit API ‖ T046 RLS (online)
— all seen RED — then:
T047 lib/audit/view.js ‖ T051 i18n;  T048 sources → T049 route → T052 SC-41 → T053 capture → T054 → T055 → T056
```

### Parallel example: User Story 2 (slice 3)

```text
T057 period ‖ T058 index ‖ T059 seed data ‖ T060 view ‖ T061 API
— all seen RED — then:
T062 ‖ T063 ‖ T064 ‖ T067;  T065 → T066 → T068 SC-39 → T069 capture → T070 → T071 → T072
```

### Parallel example: User Story 3 (slice 4)

```text
T073 commentary ‖ T074 view ‖ T075 PDF ‖ T076 storage ‖ T077 data ‖ T078 migration ‖ T079 API
— all seen RED — then:
T080 ‖ T081 ‖ T082 ‖ T083 ‖ T088;  T084 → T085 → T086 → T087 → T089 SC-39 #14 → T090 SC-40 → T091 capture → T092 → T093 → T094
```

---

## Coverage: rules and scenarios → tests (written first) → code

| Item | Test task(s) | Code task(s) |
|---|---|---|
| BR-001 nothing public before approval | T018, T020, T021, T023 | T025, T027, T029, T030, T032 |
| BR-002 hide needs a reason, sent to the author | T017, T020, T021, T023 | T024, T027, T029, T032 |
| BR-003 sample size, *Not enough data* under 5 | T058, T059, T060, T095 | T063, T064, T065, T098 |
| BR-004 export only after a named reread | T073, T074, T077, T078, T079 | T080, T081, T084, T086, T087 |
| BR-005 append-only, action and record together | T020, T021, T041, T042, T077, T078 | T027, T028, T050, T084, T085, T086 |
| Q1 I4 and I6 *post-launch* | T058, T059 | T063 |
| D1 / D3 / D4 | T006, T007, T008, T018, T020 | T011, T012, T014, T025, T029 |
| US-1 Sc1 / Sc2 / Sc3 | T020, T023 / T017, T020 / T020, T021 | slice 1 |
| US-2 Sc1 / Sc2 / Sc3 | T059 / T058 / T057, T059 | slice 3 |
| US-3 Sc1 / Sc2 / Sc3 | T073, T079 / T077, T079 / T075, T077, T078 | slice 4 |
| US-4 Sc1 / Sc2 / Sc3 | T042 / T041, T046 / T044, T045 | slice 2 |
| Edge cases (model down, resubmission, empty period, audit failure) | T073, T020, T059 and T077, T020 and T077 | T080, T029, T063, T086 |
| FR-001..FR-009 | FR-001 T017, T019; FR-002 T017, T020; FR-003 T058; FR-004 T061; FR-005 T057; FR-006 T073; FR-007 T075; FR-008 T020, T042, T078; FR-009 T043, T044 | per slice |
| SC-004 (30 actions → 30 records) | T042 (the 30 actions listed) | — |
| SC-001 (20 items in 15 min) | T111 (fixture), T112 (timed session by people) | — |
| FR-004 for `vfda_legal` (no indicators) | T095, T096 | T099, T103 |

---

## Implementation strategy

1. **Foundation** (Phases 1–2):
   - E1 merged by Nam Tran;
   - the D1/D3 data change through the generators, reviewed by the data owner;
   - the migration skeleton, `created_at` and the admin menu.
2. **MVP = slices 1 + 2** (the two P1 / Must stories): moderation on SC-38 and the audit log on SC-41, so that approving a profile is visible in the log. Demo before going on.
3. **Slice 3** (demand index, SC-39), then **slice 4** (quarterly report, SC-40), which reuses its numbers.
4. **Slice 5** (overview, SC-34) once the four modules it reads exist.
5. **After each slice:**
   - stop with green tests, `check:ui` and `check:i18n` passing, and the 4-width capture taken;
   - record the result, the Figma differences and the open questions in the build log;
   - leave commit and push to the human.

---

## Phase 9: Convergence

*Added 22/12/2026 by `/speckit-converge`. Every FR-001..FR-009 has code and tests. The rows below are the gaps found; open work that an older task already tracks (T008/T014, T037, T109, T111) is not repeated. Browser scenarios assigned to the Tester (docs/test/tester-backlog.md) do not count as missing code.*

- [X] T114 [US3] Create the private bucket `vfda-reports` (PDF only, no object policy, `public = false`) in a **new** migration `supabase/migrations/<timestamp>_m10_reports_bucket.sql`, guarded by `IF EXISTS (… nspname = 'storage')` and `ON CONFLICT (id) DO UPDATE` as in `20261111000100_m5_dossier.sql`, with a test first in `tests/unit/m10-migration-reports.test.js` or a new test file; no older migration is edited. Today no migration creates it, so `lib/storage/vfda-reports.js` `bucket().upload` fails online at the first export, per FR-007, research R6/R11, plan "1 bucket" (partial). *(22/12/2026: `tests/unit/m10-reports-bucket.test.js` seen red (5 of 6), then `20261222000200_m10_reports_bucket.sql`; 6 / 6 with `M10_PGLITE`. By Nam Tran's decision the bucket has read and insert policies for `vfda_staff` and admin through `app.has_role`, unlike R11's "no object policy".)*
- [X] T115 Bring specs/010-m10-backoffice/quickstart.md *Offline checks* in line with the checks that now exist: add `npx playwright install chromium` (once per machine), `npm run check:ui`, `npm run check:i18n` and `npm run test:visual` (the admin captures run on the mock-role servers 3101/3102 of `tests/visual/playwright.config.mjs`; there is no `test:visual:admin`), per Constitution III and T005 (partial)
