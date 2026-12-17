# Data model: VFDA back office (M10)

Feature: `010-m10-backoffice`
- **Source of truth**: `data/data-model-M10.md`, `data/schema/schema-M10.sql`.
- **Changes D1 and D3** (decided by Nam Tran, 11/11/2026) are made **only through the generators**: `tools/dm_model.py`, `tools/dm_model2.py`, `tools/build_schema.py`, `tools/dm_rules.py`, `tools/specs_types.py`, `data/seed/generate_seed.py`, `data/seed/seed_rules.py`.
- **Review**: the data owner (Nguyễn Huy Trung) reviews before merge.

## 1. Tables used

| Table | Owner | Use here |
|---|---|---|
| `moderation_item` | M10 | the queue; **+ `submitted_content`** (D1) |
| `audit_log` | M10 | append-only record; written by triggers for M10 actions (D2), by functions for the others |
| `quarterly_report` | M10 | frozen figures, narratives, reread, export |
| `organisation`, `organisation_member_layer` | M4 | written on approval only (D1) |
| `organisation_private_layer` | M4 | still saved at once by the partner |
| `location_image` | M3 | `status` set by the photo decision (D4) |
| `project` | M0 | **+ `created_at`** (D3); segment, format, producer |
| `location_query` | M3 | **+ `created_at`** (D3); `attributes.scene_types` |
| `producer_organisation` | SYS | country (I2) |
| `project_province` | M0 | provinces (I3) |
| `collab_request` | M4 | sent and confirmed (I5) |
| `verification_request`, `location`, `legal_rule` | M4, M3, M2 | overview counts (SC-34) |
| `user_account`, `profile` | SYS | names, roles, *Former member* |
| `notification` | SYS | `moderation.hidden` to the author |

## 2. Changes

| Table.column | Type | Required | Notes |
|---|---|---|---|
| `moderation_item.submitted_content` | `JSONB` | No | D1: the submitted public and member-layer fields of an `org_profile` item plus `resubmissions` (integer); empty for `location_image`. CHECK `ck_moderation_item_snapshot`: `(content_type = 'org_profile') = (submitted_content IS NOT NULL)` |
| `project.created_at` | `TIMESTAMPTZ` | Yes | D3; set by `app_create_project` (M0) and its twin |
| `location_query.created_at` | `TIMESTAMPTZ` | Yes | D3; set by the query logging of M3 (`lib/db/*/queries.js`) |

Partial unique index `uq_moderation_item_one_pending_org` on `moderation_item (organisation_id) WHERE content_status = 'pending'` (migration and `lib/db/local-triggers.sql`).

**Seed (`data/seed/generate_seed.py`)**:
- both `org_profile` items get a snapshot; the pending one differs from the live text in `capability_desc_en` and has `resubmissions = 1`, so SC-38 shows *Updated after submission*;
- `project.created_at` before or equal to `updated_at`, at least 5 projects in Q3 2026 and some outside it;
- `location_query.created_at` in Q3 2026 and one in June.

`seed_rules.py` checks `created_at ≤ updated_at` and the snapshot rule. `tools/specs_types.py` gets the §6.1 types of the three columns, which needs Nam Tran's authorisation in the implement prompt because it changes the spec text.

## 3. States

### `moderation_item.content_status`

```text
(partner save) ──▶ pending ──Approve (staff/admin)──▶ approved   (snapshot copied / image approved; audit content.approve)
                     │  └──partner saves again──▶ pending (same row, snapshot replaced, resubmissions + 1)
                     └──Hide with reason (10–1000)──▶ hidden   (author notified; audit content.hide)
```

A decided item is final; the next partner save opens a new `pending` item.

### `quarterly_report`

```text
(created for a quarter: figures frozen, narratives '') ──draft / edit──▶ drafted
drafted ──"I have reread this report" (reread_by = me; audit report.reread)──▶ reread
reread ──edit of a narrative──▶ drafted (reread_by cleared)
reread ──Export (narratives present, every number referenced)──▶ exported (report_pdf_url, exported_at; audit report.export)
```

The status shown is derived: `exported_at` → exported; `reread_by` → reread; a narrative → drafted; else none.

## 4. Derived values (computed on read, not stored)

| Value | Computed from | Used by |
|---|---|---|
| Six indicators with sample sizes | research R5, `lib/demand/index.js` | SC-39, SC-34, report creation |
| Changed fields | snapshot vs live columns | SC-38 #7, #8 |
| Last approval date | latest `approved` item of the same organisation | SC-38 #9 |
| Reread time | `audit_log` row `report.reread` of the report | SC-40 #11 |
| Report status | R6 rule above | SC-34 #11, SC-40 #4 |
| *Former member* | `account_status = deactivated` or anonymised e-mail | SC-41 |

## 5. Validation

| Input | Rule | Error key |
|---|---|---|
| moderation decision | `approved` or `hidden`; item `pending` | `moderation.error.decision` / `checks.api.not_found` |
| hide reason | required for `hidden`, 10–1000 characters trimmed | `moderation.error.reason` (*A reason is required to hide content*) |
| queue filter | `org_profile`, `location_image` or none (`showcase` not offered) | `moderation.error.type` |
| period | granularity `month` / `quarter` / `year`; start a real date; the period does not start after today | `demand.error.period` |
| report narrative | ≤ 8,000 characters each | `reports.error.narrative` |
| export | `reread_by` set; `narrative_vi` and `narrative_en` not empty; no unreferenced number | `reports.error.reread` (*A staff member must reread the report first*), `reports.error.narrative_missing`, `reports.error.references` |
| audit filters | `from` ≤ `to`; `to` not after today; action ≤ 60 characters; page ≥ 1 | `audit.error.dates` |

## 6. Functions, triggers and action codes

| Object | Who | Effect |
|---|---|---|
| `app_save_org_profile(p_org_id, p_fields)` (replaced, M4) | the partner user of the organisation | private-layer fields saved at once; public and member-layer fields upserted into the organisation's `pending` item (D1); VFDA-owned fields refused as before |
| `app_decide_moderation(p_content_id, p_decision, p_reason)` | `vfda_staff` / `admin` | sets the decision; `org_profile` approval copies the snapshot; `location_image` sets `location_image.status` |
| `app_save_quarterly_report(p_report_id, p_period_start, p_period_end, p_demand_index, p_narrative_vi, p_narrative_en)` | `vfda_staff` / `admin` | creates (null id) or updates; an update of a narrative clears `reread_by` |
| `app_mark_report_reread(p_report_id)` | `vfda_staff` / `admin` | `reread_by = auth.uid()` |
| `app_export_report(p_report_id, p_pdf_path)` | `vfda_staff` / `admin` | requires `reread_by` and both narratives; sets `report_pdf_url`, `exported_at` |
| trigger `trg_moderation_item_audit` (AFTER UPDATE OF content_status) | — | `content.approve` / `content.hide`, target `content_id` |
| trigger `trg_quarterly_report_audit` (AFTER UPDATE) | — | `report.reread` (reread_by NULL → set), `report.export` (exported_at NULL → set), target `report_id` |
| `trg_audit_log_append_only` (existing) | — | refuses UPDATE and DELETE for every role |

- **Function settings**: `SECURITY DEFINER`, `search_path = ''`; EXECUTE revoked from `PUBLIC` and `anon` and granted to `authenticated`.
- **sqlite twins**: in `lib/db/sqlite/{moderation,reports}.js`; the SQLite triggers live in `lib/db/local-triggers.sql` (export recorded by `writeAudit`, D2).
- **Migration** `20261112000100_m10_backoffice.sql`: safe on the database before and after D1 / D3, run twice on PGlite.

**Action codes in use** (spec question 8, interim list):
- **M10**: `content.approve`, `content.hide`, `report.reread`, `report.export`.
- **M3**: `location.create`, `location.update`, `location.availability`, `location.contact_verify`, `location.publish`, `location.unpublish`.
- **SYS**: `role.grant`, `account.deactivate`.
- **M4**: `partner.invite`, `organisation.deactivate`, `organisation.art13_on`, `organisation.art13_off`, `org.verify.approve`, `org.verify.reject`.
- **M7**: `notice.approve`, `notice.request_changes`, `notice.reply`.
- **M2**: `rule.save`, `rule.revise`, `rule.sign`, `rule.retire`.

## 7. Read policies (source `tools/rls_policies.py`, unchanged)

| Table | Who reads |
|---|---|
| `moderation_item`, `quarterly_report` | `vfda_staff` (admin through `has_role`) |
| `audit_log` | `admin` |

The generated UPDATE policies of `moderation_item` and `quarterly_report` for staff are revoked by the migration: writes only through the functions (R11).

## 8. Dictionary keys (prefixes)

| Prefix | Content |
|---|---|
| `adminhome.*` | SC-34 tiles, panels, report status |
| `moderation.*` | SC-38 queue, labels, compare, reason, decisions, success strips, errors |
| `demand.*` | SC-39 granularity, period, the six indicator names, *Not enough data*, *Post-launch — no data source yet*, sample size, table / chart |
| `reports.*` | SC-40 steps, draft, reread, export, gate messages, references |
| `audit.*` | SC-41 filters, columns, *Former member*, errors |
| `adminmenu.*` | the shared admin menu |
| `notification.event.moderation.hidden` | the author's notice |

No banned M2 word in any of them.
