# Research: VFDA back office (M10)

Phase 0 of [plan.md](plan.md). Every *NEEDS CLARIFICATION* of the Technical Context is resolved below or carried as an open question with an interim choice. Nothing here adds a requirement: where the spec is silent, the choice is the narrowest one that satisfies the FR, and it is listed under *Open questions*. Decisions D1–D4 were taken by Nam Tran on 11/11/2026.

## R1 — Submitted profile versions (BR-001, US-1 Sc1, D1)

**Decision**:
- **Save.** `app_save_org_profile` (M4, replaced in the M10 migration) and its sqlite twin split a partner's save in two:
  - the **private layer** (`rate_card`, `past_clients`, `direct_contact`) is written at once, because it is never public;
  - the **public and member-layer fields** (`org_name`, `legal_form`, `founded_year`, `hq_province`, `service_groups`, `provinces`, `capability_desc_vi`, `capability_desc_en`, `portfolio`, `working_languages`) go into `moderation_item.submitted_content` of the organisation's single `pending` item, created on the first save and updated on the next ones.
- **Updates to a pending item.** Each update sets `submitted_at` to now and `submitted_content.resubmissions + 1`, so SC-38 shows *Updated after submission* (SR-385).
- **One pending item per organisation.** A partial unique index on `organisation_id WHERE content_status = 'pending'` enforces it.
- **Approve.** `app_decide_moderation` copies the snapshot into `organisation` and `organisation_member_layer`, sets `content_status = approved`, `decided_by` and `decided_at`, all in one transaction.
- **Hide.** The snapshot stays as it was, for the record.
- **Readers.** Directory, profile and the partner's own page read the tables, i.e. the last approved version. The partner's form (SC-21) shows its pending submission with *Waiting for VFDA review* (`org.no_moderation` is replaced).

**Rationale**: the spec keeps the last approved version public; a snapshot on the item that reviews it keeps the change in one row and lets SC-38 compare it with the live text (#8).

**Alternatives considered**: a separate submission table (more tables and relationships, no gain); copying the live rows into a history table (the public reads would have to change).

## R2 — Photos (D4)

**Decision**: a `location_image` moderation item is decided by setting `location_image.status` to `approved` or `hidden` together with the item.
- The public reads only `approved` images of published locations (existing RLS and `getApprovedLocationImages`).
- The audit target is `moderation_item.content_id`, because `location_image` is keyed by its URL (text) and `audit_log.target_id` is a UUID.

**Alternatives considered**: a partner upload (out of this slice, Open question 9).

## R3 — Moderation decision (FR-002, BR-002)

**Decision**: `app_decide_moderation(p_content_id, p_decision, p_reason)`.
- **Who.** `vfda_staff` or `admin` (`app.has_role('vfda_staff')`). The item must be `pending`.
- **Decision.** `approved` or `hidden`.
- **Reason.** Required for `hidden`, 10–1000 characters after trimming (SC-38 #10); refused otherwise with *A reason is required to hide content*.
- **Author notice.** The author (`submitted_by`) is notified by the API, as the System actor, with event `moderation.hidden`, payload `{ organisation | image, reason }`. The e-mail body already prints `reason`.

**Rationale**: the same function writes the item and the target, so the trigger of R4 sees one consistent change.

## R4 — Audit records by trigger (FR-008, BR-005, D2)

**Decision**:
- **PostgreSQL.**
  - `app.audit_moderation_item()` runs `AFTER UPDATE OF content_status ON public.moderation_item` when the status changes to `approved` or `hidden`, and inserts `('content.approve' | 'content.hide', COALESCE(auth.uid(), NEW.decided_by), NEW.content_id, now())`.
  - `app.audit_quarterly_report()` runs `AFTER UPDATE ON public.quarterly_report`:
    - when `reread_by` goes from NULL to a value → `report.reread` (actor `COALESCE(auth.uid(), NEW.reread_by)`);
    - when `exported_at` goes from NULL to a value → `report.export` (actor `auth.uid()`).
- **SQLite** (`lib/db/local-triggers.sql`):
  - the same moderation and reread triggers, with the actor from the row;
  - `report.export` is written by the sqlite twin with `writeAudit` inside the same `withTransaction` (no signed-in user in SQLite; Known limitation 4).
- **One transaction.** The trigger runs inside the statement's transaction, so a failing audit insert fails the action.
  - Test on PGlite: a temporary `BEFORE INSERT` trigger on `audit_log` that raises → the decision is rolled back and the item is still `pending`.
  - Same test on SQLite.
- **Append-only.** Already enforced by `trg_audit_log_append_only` (PostgreSQL) and its two SQLite triggers. Tested again for admin: PGlite `SET ROLE` as an admin user, `UPDATE` and `DELETE` refused; RLS online with member fixtures (no grant).

**Rationale**: the request asks for triggers; the triggers make the record impossible to forget for M10's actions. The existing 23 actions are already written inside their transaction and stay as they are (decided by Nam Tran).

## R5 — Demand indicators (FR-003..FR-005, BR-003, Q1, D3)

**Decision**: `demandIndex(rows, period)`, a pure function for both sources.

| # | Indicator | Records counted (n) | Value |
|---|---|---|---|
| I1 | Projects by segment and format | projects with `created_at` in the period | counts per segment × format |
| I2 | Origin market | the same projects, by `producer_organisation.country` | counts per country (per project, Open question 5) |
| I3 | Top provinces and scene types | `project_province` of those projects; `location_query.attributes.scene_types` of queries created in the period | top 10 of each |
| I4 | Budget scale | — | `post_launch` (Q1), never estimated |
| I5 | Conversion | those projects → with ≥ 1 `collab_request` sent in the period → with a `confirmed` request | counts; percentages only when the base has ≥ 5 |
| I6 | Most reported bottleneck | — | `post_launch` (Q1), never estimated |

- **Sample size.** Every indicator carries `sample_size`; under 5 → `status: not_enough_data`, no value (BR-003).
- **Periods** (FR-005, SC-39 #4–#5):
  - month, quarter or year, from a start date;
  - the period ends at its last day;
  - a period that starts after today is refused.
- **Dates.** Vietnam time.
- **Supabase.** The rows are read by the System actor after the role check (the tables have no staff policies for all these columns).

**Rationale**: one function, testable on the seed, the same numbers on SC-34, SC-39 and in the report. The data model's planned view `v_demand_index` is not needed for this.

**Alternatives considered**: a SQL view, which would need a portable SQL twin and is harder to unit-test; storing the index, which goes stale.

## R6 — Quarterly report lifecycle (FR-006, FR-007, BR-004)

**Decision**:
- **Create.** `POST /api/admin/reports` for a quarter freezes `demand_index` (the R5 output) into a new `quarterly_report` with empty narratives (`narrative_vi = ''`, because the column is NOT NULL). There is one report per quarter: an existing one is opened again.
- **Draft.** Fills both narratives (R7).
- **Edit.** `PATCH` saves the narratives (autosave); if `reread_by` was set, it is cleared (Open question 7).
- **Reread.** *I have reread this report* sets `reread_by = auth.uid()` (staff or admin). The trigger writes `report.reread`, and its time is the reread time.
- **Export.**
  - Refused unless `reread_by` is set (*A staff member must reread the report first*, also the CHECK `ck_quarterly_report_reread_before_export`), `narrative_vi` is not empty, and no number lacks a reference (R7).
  - Then it renders the PDF, stores it in `vfda-reports` at `<report_id>/<uuid>.pdf`, and sets `report_pdf_url` and `exported_at`. The trigger writes `report.export`.
  - Exporting again creates a new file and a new record.

**Deviation recorded**: SEQ-12 (spec §4.2) builds the PDF before the reread; BR-004 and SC-40 build it on export. This plan follows the business rule.

## R7 — Commentary draft and number references (FR-006, BR-004)

**Decision**: `draftCommentary(index, { env, client })`.
- **Model.** Gemini runs when `LLM_PROVIDER=gemini`, `GEMINI_API_KEY` and `GEMINI_MODEL` are set. Only aggregated numbers are sent, no user text, so the paid tier is not required.
- **Mock.** `mock` gives a deterministic template draft, outside production only. Otherwise no draft: *Draft unavailable — write it by hand* (edge case).
- **Prompt.** Two short commentaries (VI, EN) using only the given figures. Every number is written with a reference tag `[I1]`…`[I6]`; indicators that are `not_enough_data` or `post_launch` must be said to be so, never estimated (SR-403). Structured output: `{ narrative_vi, narrative_en }`.
- **Check** (`verifyReferences(text, index)`): every number in a narrative must be followed by a tag, and the number must be one of the values (or sample sizes) of that indicator.
  - Numbers that fail are listed and highlighted (SC-40 #8).
  - The export is refused while any remains.
  - Years and dates of the period (`2026`, `Q3`, `30/09`) are allowed without a tag.
- **Logging.** The model's text is never logged; the key is never returned.

## R8 — The report PDF (FR-007)

**Decision**: `lib/reports/report-pdf.js`.
- Built with `React.createElement` and the Noto Sans files of M5 (`lib/pdf/fonts/`).
- Content:
  - a fixed header *VFDA · CINEMATCH — Demand index {period}*;
  - the six indicators with their sample sizes as a table;
  - the two narratives;
  - *Reread by {name} on {date}* and the export time in the footer.
- No logo until VFDA provides one (Open question 8).
- File name: `VFDA_Q3-2026_demand-index.pdf` (SC-40 success text).

## R9 — Audit log search (FR-009, SC-41)

**Decision**: `searchAudit({ admin_id, action, from, to, page })`, admin only.
- **Filters.**
  - `admin_id` is a user of role `vfda_staff`, `vfda_legal` or `admin`, or any id present in the log.
  - `action` is one of the codes present in the log.
  - `from` ≤ `to` and `to` is not after today.
- **Results.** Newest first, 50 per page, with the person's name and role. A deactivated or anonymised account shows *Former member* (SR-415).
- **Target links by prefix** (SC-41):
  - `content.*` → SC-38;
  - `location.*` → SC-35;
  - `org.*` / `organisation.*` → SC-36;
  - `notice.*` → SC-32 staff;
  - `rule.*` → SC-37;
  - other codes → plain text.
- **Supabase.** Read as the user: RLS already lets only admin select.

## R10 — Overview (SC-34)

**Decision**: `getOverview(session)` reads each owning module's status, never a copy (SR-372):
- moderation `pending` and the oldest `submitted_at`;
- `verification_request.status = pending`;
- `location.intake_status = awaiting_contact`;
- `legal_rule.status = draft`.

It also gives:
- the demand summary (I1 total, I2 country count, I5 confirmed) from R5 for the current quarter;
- the report status of the current quarter (none / drafted / reread / exported);
- the last 4 audit records, for `admin` only (Open question 4).

Visible to `vfda_staff`, `vfda_legal`, `admin`; tiles a role cannot open are hidden.

## R11 — Access, RLS and the M4 change

**Decision**:
- **Read policies.**
  - `moderation_item` and `quarterly_report`: select for `vfda_staff` (admin through `has_role`), existing.
  - `audit_log`: select for admin, existing.
- **Writes** go through the functions. The migration revokes direct INSERT, UPDATE and DELETE on `moderation_item` and `quarterly_report` (the generated policies allow staff UPDATE; this plan is narrower, as M0, M2, M4, M5).
- **New private bucket** `vfda-reports` (PDF only), no object policy; links signed by the server after the role check.
- **The M4 change of D1** makes older M4 tests that assert *saved = shown at once* fail. They are reported and changed only with Nam Tran's approval (`tests/unit/org-profile-data.test.js`, `tests/unit/m4-migrations.test.js` and any contract test of `PATCH /api/partners/me`).

## R12 — Text and screens

**Decision**:
- All text through `lib/i18n`, with prefixes `moderation.*`, `demand.*`, `reports.*`, `audit.*`, `adminhome.*`; no banned M2 word.
- The sample-size label on every indicator.
- Charts in SVG with a table alternative (SC-39 #6).
- The admin menu (SC-34 #2) as a shared component used by the five screens; header link *Admin* for the three roles.

## Open questions

| # | Question | Interim choice | Owner |
|---|---|---|---|
| 1 | Who must reread the report: any staff member or a named VFDA leader? (spec question 2) | The signed-in staff member or admin, in their own name. SC-40 #11 dropdown not used (agent's choice). | VFDA |
| 2 | How long are audit records kept? (question 3) | Forever. | VFDA |
| 3 | Do edits by a verified partner also go through moderation? (question 4) | Yes. | VFDA |
| 4 | May VFDA staff see the latest audit entries? (question 5) | No: admin only. | VFDA |
| 5 | Indicator 2 per project or per producer organisation? (question 6) | Per project. | VFDA |
| 6 | Must the reread be recorded again after an edit? (question 7) | Yes: an edit clears it. | VFDA |
| 7 | Full list of action codes (question 8). | The codes in data-model §6. | Group C |
| 8 | VFDA logo and branding of the PDF. | Text header. | VFDA |
| 9 | How does a partner submit a photo for moderation? (D4) | Not built. | Group C |
| 10 | SEQ-12 builds the PDF before the reread (spec §4.2). | Built at export, after the reread (R6). | Group C |
| 11 | SC-34 admits `vfda_legal`; spec §2 names staff and admin only. | `vfda_legal` sees the overview with the legal-rule tile only. | Screens owner |
| 12 | Field names in the Screen Specs differ from the columns (`status_filter`, `filter_status`, `actor_id`, `at`). | Built on the columns. | Screens owner |
| 13 | SC-39 still lists indicators 4 and 6 as an open blocking question; Q1 decided them. | *Post-launch*. | Screens owner |
| 14 | SC-40 requires `narrative_en` for export; FR-007 and the schema do not. | Required for export, as SC-40. | Group C |
