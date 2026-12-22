# Quickstart: check moderation, the audit log, the demand index and the quarterly report (M10)

Feature: `010-m10-backoffice` · [plan.md](plan.md) · contracts in [contracts/](contracts/) · data in [data-model.md](data-model.md)

## Prerequisites

- Node.js 22.x, `npm install` done; `uv` and Python 3 for the generators.
- Offline runs need no key: `LLM_PROVIDER=mock` gives a template commentary outside production; node:sqlite with the seed.
- Online (`cinematch-dev`):
  - Nam Tran pushes the M10 migrations (`npx supabase db push --remote`) and reseeds (`node scripts/seed-supabase.mjs --reset`). The migrations are `20261112000100_m10_backoffice.sql`, `20261222000100_m10_reports.sql` and `20261222000200_m10_reports_bucket.sql`.
  - After the push, the private bucket `vfda-reports` exists (Dashboard → Storage): PDF only, not public. Staff and admin may read and write it, through `app.has_role('vfda_staff')`; there is nothing for anon. The quarterly report export (slice 4) needs it.
  - The seed accounts must exist in Auth:
    - staff `thuha.nguyen@vfda-demo.example.vn` (Nguyễn Thị Thu Hà);
    - admin `ducanh.vu@vfda-demo.example.vn`;
    - partner `tuan.huynh@mekongframe.example.vn` (Mekong Frame Co.).
  - Nam Tran signs in; the agent signs in as no one, and no temporary account is created.

## Offline checks

```bash
python3 data/seed/generate_seed.py && python3 data/seed/check_seed.py   # PASS after the D1 and D3 generator change
python3 data/schema/load_check.py                                        # PASS
python3 tools/build_supabase.py --check                                  # OK
uv run tools/start_feature.py --check                                    # OK (after --refresh for the §6.1 rows)
npm test                                                                  # all pass, no network
npm run build && npm run build:ci-check                                   # OK
npx playwright install chromium                                           # once per machine, for test:visual
npm run check:ui                                                          # OK, no total above docs/design/ui-baseline.json
npm run check:i18n                                                        # vi.json and en.json complete
npm run test:visual                                                       # 0 failed; SC-34, SC-38..SC-41 on the mock staff (3101) and admin (3102) servers
```

## Slice 1 — moderation (US-1)

1. As the Mekong Frame partner, change the English description on `/partners/me` and save → *Waiting for VFDA review*. Signed out, the directory and `/partners/<mekong-frame>` still show the old text (BR-001). Save again → one queue item, *Updated after submission*.
2. As staff, `/admin/moderation` → the item first if oldest; the public and submitted texts side by side, the changed field marked.
3. *Hide with reason* with an empty reason → *A reason is required to hide content*; nothing changes (US-1 Sc2).
4. *Approve* → *Approved — public within one minute*; signed out, the profile shows the new text (US-1 Sc3). As admin, `/admin/audit` → one `content.approve` record with Thu Hà, the item and the time.
5. The pending photo `cai-rang/02.jpg`: hide with a reason → the partner gets the notice with the reason; the photo is not on the location page.
6. **SC-001 timed session (online, Nam Tran, cinematch-dev only).**
   - With `SUPABASE_DB_URL` exported in the terminal (never in a file), run `node scripts/fixtures/moderation-20.mjs`.
     - It refuses any database other than the linked cinematch-dev project (the same guard as `scripts/seed-supabase.mjs`).
     - It adds 20 synthetic `pending` items: `org_profile` items for organisations with no pending item, and `location_image` items on fixture images `…/fixtures/m10/NN.jpg`. It prints their ids.
     - Nothing is added to `data/`.
   - Two staff members clear the 20 items; the time is recorded below (target under 15 minutes).
   - Then run `node scripts/seed-supabase.mjs --reset` to put cinematch-dev back to the seed.

## Slice 2 — audit log (US-4)

1. As admin, `/admin/audit`, person *Nguyễn Thị Thu Hà*, From 01/09/2026 To 30/09/2026 → only her September records, newest first (US-4 Sc3).
2. In the SQL editor (secret key, Nam Tran): `UPDATE public.audit_log SET action = 'x' WHERE …` and `DELETE …` → refused *Audit records are append-only* (US-4 Sc2).
3. As staff, `/admin/audit` → not authorised (SR-413).
4. **SC-004, offline:** `node --import ./scripts/test-env.mjs --test tests/unit/m10-audit-trace.test.js` runs these 30 actions on the sqlite seed and expects exactly 30 new audit records, one per action:

   | Module | Action code | Times |
   |---|---|---|
   | M3 | `location.create` | 2 |
   | M3 | `location.update` | 3 |
   | M3 | `location.availability` | 1 |
   | M3 | `location.contact_verify` | 2 |
   | M3 | `location.publish` (one is *Tràng An*) | 2 |
   | M3 | `location.unpublish` | 1 |
   | M2 | `rule.save` | 2 |
   | M2 | `rule.sign`, `rule.revise`, `rule.retire` | 1 each (3) |
   | M4 | `partner.invite`, `role.grant` | 1 each (2) |
   | M4 | `org.verify.approve`, `org.verify.reject` | 1 each (2) |
   | M4 | `organisation.art13_on`, `organisation.art13_off`, `organisation.deactivate` | 1 each (3) |
   | M7 | `notice.approve`, `notice.request_changes`, `notice.reply` | 1 each (3) |
   | M10 | `content.approve`, `content.hide`, `report.reread`, `report.export` | 1 each (4) |
   | **Total** | | **30** |

   Until slice 4 exists, the four M10 rows are `todo` and 26 records are expected.

## Slice 3 — demand index (US-2)

1. As staff, `/admin/demand` → Q3 2026: six indicators, each with *n = …*; I4 and I6 *Post-launch — no data source yet*; indicators with fewer than 5 records *Not enough data* (US-2 Sc1–2).
2. Month → September 2026: every indicator recomputed (US-2 Sc3). A future month cannot be picked.

## Slice 4 — quarterly report (US-3)

1. *Prepare quarterly report* (Q3 2026) → `/admin/reports`; *Draft commentary* → VI and EN drafts with I1–I6 chips (US-3 Sc1); with `LLM_PROVIDER=gemini` and a key, the same with the model; with a wrong key → *Draft unavailable — write it by hand*.
2. *Export PDF* before the reread → *A staff member must reread the report first* (US-3 Sc2).
3. *I have reread this report*, then edit one sentence → the reread is cleared; reread again → *Export PDF* → the file *VFDA_Q3-2026_demand-index.pdf* with the header, the figures with sample sizes and *Reread by Nguyễn Thị Thu Hà*; `/admin/audit` shows `report.reread` and `report.export` (US-3 Sc3).

## Slice 5 — overview (SC-34)

1. As staff, `/admin` → tiles with the counts of each module; no *latest actions* panel. As admin → the panel with the last 4 records. As the Legal Board account → the draft-rule tile only.
2. Phone width 360 px on SC-34, SC-38, SC-41 (in an iframe of that width).

## Results

*(filled in by the person who runs it)*

### 22/12/2026 — online RLS (T046), Nam Tran, `cinematch-dev`

| Command | Result |
|---|---|
| `npm run test:rls` | green, including the new `tests/rls/m10-rls.test.js` (members have no select, insert, update or delete on `audit_log`, `moderation_item` and `quarterly_report`) |
| `npm run check:supabase` | green |

Not reported yet: the browser walk-through of slices 1–5 above and the SC-001 timed session (slice 1, step 6).

### 22/12/2026 — slices 2–5, decision of Nguyễn Trần Nam

Slice 2–5: kiểm thử tự động xanh (npm test, test:visual, test:rls trên cinematch-dev); kịch bản trình duyệt giao cho Tester.

- The browser steps of slices 2–5 above (localhost, Preview, Production) are not run by the agent. They are listed, with the accounts and expected results, in [docs/test/tester-backlog.md](../../docs/test/tester-backlog.md).
- The tasks that run them are marked *assigned to Tester* in [tasks.md](tasks.md) and are not ticked for their browser part.
