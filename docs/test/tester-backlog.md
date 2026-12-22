# Tester Backlog: browser scenarios still to run

Course: DBIZ3 Session 10    Team: Team C    Product: CINEMATCH
Owner: Trịnh Loan Trang (tests)    Started: 22/12/2026    Status: open

The automated checks are green: `npm test`, `npm run test:visual`, and `npm run test:rls` on `cinematch-dev`. The browser scenarios below were not run by the agent. Nguyễn Trần Nam assigned them to the Tester on 22/12/2026. Each scenario is run on **localhost**, **Preview** and **Production**, and its result is written in the last column.

More rows are added here by the E3 groups. Keep one row per scenario and cite its task ID.

## Accounts

These are the synthetic seed accounts of `cinematch-dev` (`data/seed/01_user_account.csv`, quickstart *Prerequisites* of each feature). Nam Tran tells the Tester which accounts exist on Preview and Production. Passwords are never written in this file.

| Role | Account |
|---|---|
| VFDA staff (`vfda_staff`) | `thuha.nguyen@vfda-demo.example.vn` (Nguyễn Thị Thu Hà) |
| Admin (`admin`) | `ducanh.vu@vfda-demo.example.vn` |
| Legal Board (`vfda_legal`) | `quan.tran@vfda-demo.example.vn` (Trần Minh Quân) |
| Partner | `tuan.huynh@mekongframe.example.vn` (Mekong Frame Co.) |

## How to record a result

- `pass`, or `fail` followed by a short note, for each environment: `L` = localhost, `P` = Preview, `Pr` = Production.
- Example: `L pass · P pass · Pr fail: 403 on /admin`.
- Each failure also gets an issue on the repository.
- If a scenario changes data (an approval or a report), `node scripts/seed-supabase.mjs --reset` (Nam Tran) puts `cinematch-dev` back to the seed afterwards.

## Scenarios

### M10 — back office (`specs/010-m10-backoffice/quickstart.md`, slices 2–5, and SC-001 of slice 1)

| # | Module | Slice | Task ID | Account | Steps | Expected result | Result (L · P · Pr) |
|---|---|---|---|---|---|---|---|
| M10-01 | M10 | 2 — audit log (US-4) | T056, T112 | Admin | Open `/admin/audit`. Choose person *Nguyễn Thị Thu Hà*, From 01/09/2026, To 30/09/2026. Apply. | Only her September records are shown, newest first (US-4 Sc3). | |
| M10-02 | M10 | 2 — audit log (US-4) | T056, T112 | VFDA staff | Open `/admin/audit`. | Not authorised: the audit log is for admin only (SR-413). | |
| M10-03 | M10 | 2 — audit log (checkpoint of slices 1 and 2) | T056 | Partner, then VFDA staff, then Admin | As the partner, change the English description on `/partners/me` and save. As staff, approve the item on `/admin/moderation`. As admin, open `/admin/audit`. | One `content.approve` record with Thu Hà, the item and the time. | |
| M10-04 | M10 | 3 — demand index (US-2) | T072, T112 | VFDA staff | Open `/admin/demand`, Quarter view, Q3 2026. | Six indicators, each with *n = …*. I4 and I6 read *Post-launch — no data source yet*. An indicator with fewer than 5 records reads *Not enough data* (US-2 Sc1–2, BR-003). | |
| M10-05 | M10 | 3 — demand index (US-2) | T072, T112 | VFDA staff | On `/admin/demand`, switch to Month and choose September 2026. Then try to choose a future month. | Every indicator is computed again for September (US-2 Sc3). A future month cannot be chosen. | |
| M10-06 | M10 | 4 — quarterly report (US-3) | T094, T112 | VFDA staff | On `/admin/demand`, Q3 2026, press *Prepare quarterly report*. On `/admin/reports`, press *Draft commentary*. | VI and EN drafts appear, with I1–I6 reference chips (US-3 Sc1). With `LLM_PROVIDER=mock` the drafts are template text. Write in the result which provider the environment uses (ask Nam Tran). | |
| M10-07 | M10 | 4 — quarterly report (US-3) | T094, T112 | VFDA staff | On the Q3 2026 report, press *Export PDF* before marking the reread. | Refused: *A staff member must reread the report first* (US-3 Sc2, BR-004). No file. | |
| M10-08 | M10 | 4 — quarterly report (US-3) | T094, T112 | VFDA staff, then Admin | Tick *I have reread this report*. Edit one sentence of a commentary. Tick the reread again. Press *Export PDF* and open the file. As admin, open `/admin/audit`. | Editing clears the reread. After the second reread the export works. The file is *VFDA_Q3-2026_demand-index.pdf* and shows the header, the figures with their sample sizes, and *Reread by Nguyễn Thị Thu Hà*. The audit log shows `report.reread` and `report.export` (US-3 Sc3). | |
| M10-09 | M10 | 4 — quarterly report (SC-002) | T112 | VFDA staff, timed | Starting from `/admin/demand`, Q3 2026, produce a reread, exportable quarterly report. Time it from the first click to the exported PDF. | Under one working hour (SC-002). Write the time in the result. | |
| M10-10 | M10 | 4 — quarterly report (SC-003) | T112 | A second team member (not the author of M10-08) | Take the PDF of M10-08. For every figure, find its indicator on `/admin/demand` for Q3 2026, without asking the author. | 100 % of the figures are traced (SC-003). Write the count, for example *14 / 14*. | |
| M10-11 | M10 | 5 — overview (SC-34) | T107, T112 | VFDA staff | Open `/admin`. | Tiles with the counts of each module. No *latest actions* panel. | |
| M10-12 | M10 | 5 — overview (SC-34) | T107, T112 | Admin | Open `/admin`. | The tiles and the *latest actions* panel with the last 4 audit records. | |
| M10-13 | M10 | 5 — overview (SC-34) | T107, T112 | Legal Board | Open `/admin`, then `/admin/legal-rules`, then `/admin/audit`. | `/admin` shows the draft-rule tile only. `/admin/legal-rules` opens. `/admin/audit` is refused. | |
| M10-14 | M10 | 5 — phone width | T107, T112 | VFDA staff (SC-34, SC-38), Admin (SC-41) | Set the browser to 360 px wide (device toolbar or a phone). Open `/admin`, `/admin/moderation` and `/admin/audit`. | No horizontal scroll. No text is cut. Every control can be reached. | |
| M10-15 | M10 | 1 — moderation (SC-001), timed | T111, T112 | Two VFDA staff members | Nam Tran puts 20 synthetic `pending` items into `cinematch-dev` (T111: the script `scripts/fixtures/moderation-20.mjs` is not written yet; Nam Tran and the Tester agree how the 20 items are made). The two staff members clear the queue on `/admin/moderation`, timed from the first item to the empty queue. Then Nam Tran runs `node scripts/seed-supabase.mjs --reset`. | The queue of 20 items is cleared in under 15 minutes (SC-001). Write the time in the result. | |

Not in this backlog:
- Slice 2, step 2 of the M10 quickstart. It runs `UPDATE` and `DELETE` on `audit_log` in the Supabase SQL editor with the secret key, so it stays with Nam Tran. Its automated checks are `tests/unit/m10-audit-append-only.test.js` (PGlite) and `tests/rls/m10-rls.test.js`.
- The Gemini draft with a real key, and with a wrong key (slice 4). These need a change of server environment variables, which Nam Tran makes through `.env` or the Vercel settings.
- Slice 1 (moderation), apart from SC-001 (M10-15): its quickstart steps are tracked in `specs/010-m10-backoffice/tasks.md` (T040, T112).

### E3 batch 1 — UI states not reachable offline (`docs/design/groups/G-PUB.md`, `G-LOC.md`)

The visual tests run on SQLite + seed with `LLM_PROVIDER=mock`, so these states were built but not captured. Check each one at 360 px and at 1440 px: the look matches the other states of the screen (Light v4), there is no horizontal scroll, and focus is visible.

| # | Module | Screen | Task ID | Account | Steps | Expected result | Result (L · P · Pr) |
|---|---|---|---|---|---|---|---|
| E3-01 | M2 | SC-48 *Check unavailable* | G-PUB (E3 batch 1) | Guest | Nam Tran sets the server so that both the language model and the keyword check fail (ask Nam Tran how). Open `/pre-check`, paste a summary of 20–200 words, press *Check content*. | The result page shows the danger notice of `could_not_check`. No finding is listed, and no word *approved*, *accepted*, *legally compliant* or *safe* appears (BR-003). | |
| E3-02 | SYS | SC-42 / SC-43 *Accepted earlier version* | G-PUB (E3 batch 1) | A member whose consent record is on an earlier version (Nam Tran prepares it) | Open `/privacy`, then `/terms`. | The record section reads *accepted an earlier version* with the date, and its link opens `?version=` of that version. | |
| E3-03 | M3 | SC-16 contact *Pending* | G-LOC (E3 batch 1) | VFDA staff, then a member | As staff, change the authority contact of a published location so that it waits for verification again (decision D4). As the member, open that location. | The contact box reads *The contact is waiting for VFDA to verify it again.* No phone number is shown. | |
| E3-04 | M3 | SC-16 contact *Denied* | G-LOC (E3 batch 1) | A member | Open a published location, let the session expire (or sign out in another tab), then reload. | The contact box reads *You do not have access to this contact. Please log in again.* with *Log in to see it*. The rest of the page still shows. | |
| E3-05 | M3 | SC-16 *Contact fetch error* | G-LOC (E3 batch 1) | A member | Nam Tran makes the contact read fail with an error other than *access denied* (ask Nam Tran how). Open a published location. | The contact box reads *Couldn't load the contact right now — try again later.* with *Try again*. Photos, facts and map still show. | |
| E3-06 | M3 | SC-16 *no coordinates* | G-LOC (E3 batch 1) | Guest | Nam Tran publishes a test location without latitude and longitude. Open it. | In place of the map: *No map position for this location yet.* The nearby list still shows. | |
