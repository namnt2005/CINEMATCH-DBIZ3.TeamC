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
| Member (`member`, owner of *Lantern Street*) | `yui.tanaka@sakuralane.example.jp` |
| Member (`member`, owner of *The Last Ferry*, *Quiet Harbour Blues*, *Monsoon Signal*) | `lena.park@harbourline.example.kr` (Lena Park) |
| Member (`member`, *view* member of *Rice and Salt*) | `daniel.okafor@kestrelpictures.example.co.uk` (Daniel Okafor) |
| Member (`member`, owner of *Rice and Salt*) | `sophie.laurent@lumierenord.example.fr` (Sophie Laurent) |
| Partner (Bến Xưa Production Service) | `lan.pham@benxua.example.vn` |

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

### E3 batch 1 — screens of the batch and closing quickstart steps (`docs/design/review/integration-ui-batch1/PR.md`)

Added 22/12/2026 when `integration/ui-batch1` was closed. Rows E3-07..E3-12 check the restyled screens (G-AUTH, G-PUB, G-LOC) on a real phone and with the keyboard; the automated captures (`npm run test:visual`) only cover a desktop browser engine offline. Rows E3-13..E3-45 are the quickstart steps that are still unrun for the tasks closed with this batch; those tasks are marked *assigned to Tester* in their `tasks.md`. A step that reads the database or runs a terminal command is done by Nam Tran, who tells the Tester the result. For the M1 rows Nam Tran first runs `node scripts/seed-supabase.mjs --reset` (task T018). Rows E3-42..E3-45 (M3 T042) are run on **macOS and Windows**; write the OS before each result, for example `macOS: L pass · P pass · Pr pass; Windows: …`.

| # | Module | Screen / step | Task ID | Account | Steps | Expected | Result |
|---|---|---|---|---|---|---|---|
| E3-07 | SYS | SC-04, SC-05 | G-AUTH (E3 batch 1) | Guest, then the member | On a phone (about 360 px) and at 1280 px, keyboard only (Tab, Shift+Tab, Enter, Space): submit `/signup` with one field empty, then fix it. Open `/login?next=/locations/match`, enter a wrong password, then the right one. | A focus ring is visible on every field, chip and button. Each error shows under its field. No sideways scrolling. After sign-in the page is `/locations/match` (`next=` kept). | |
| E3-08 | SYS | SC-06, SC-07 | G-AUTH (E3 batch 1) | The member | `/forgot-password` with the member's email, then with an unknown email. Open the reset link; type two different passwords, then the same new password twice. Nam Tran sets the old password back afterwards. | The same message for both emails. The mismatch shows an error under the field. The new password is saved and *Log in* follows. Both languages. | |
| E3-09 | SYS | SC-08, SC-09 | G-AUTH (E3 batch 1) | The member | `/account` and `/notifications`, then *Unread*, at 360 px and 1280 px, keyboard only. | No sideways scrolling; focus visible; the address keeps `?filter=unread`. | |
| E3-10 | M1, M2 | SC-01, SC-02, SC-03, SC-48 | G-PUB (E3 batch 1) | Guest | At 360 px and 1280 px, in VI and EN, keyboard only: on `/` open each of the four *uncertainties* items and *Quick content check*; answer the three questions of `/start`; paste a summary on `/pre-check` and check it. | The four items open `/pre-check`, `/locations/match`, `/partners`, `/projects`, and *Quick content check* opens `/pre-check`. No *coming soon* label, no VFDA name or logo (X-01, X-02). Focus visible; no sideways scrolling. | |
| E3-11 | M2, SYS | SC-30, SC-31, SC-42, SC-43, `/legal/nda` | G-PUB (E3 batch 1) | Guest | At 360 px and 1280 px: on `/requirements` toggle the topic and segment chips with Enter and Space; open one rule. Open `/privacy`, `/terms`, `/legal/nda` and change the language with the language chips. | Each chip shows whether it is on; the list follows. The rule page shows both descriptions and its citation. The documents change language. No sideways scrolling. | |
| E3-12 | M3 | SC-14, SC-15, SC-16 | G-LOC (E3 batch 1) | Guest | At 360 px and 1280 px: on `/locations` open *Filters* (below 1024 px), choose a scene type, then remove its chip. On `/locations/match` describe a scene, remove one understood chip. Open a location; zoom the map with the keyboard. | The filter panel opens and closes; removing a chip updates the list. The map tiles load (they are masked in the automated captures). Focus visible; no sideways scrolling. | |
| E3-13 | SYS | Slice 3 step 2 | T065 | The member | Open any page in Vietnamese, scroll down, choose EN. Close the browser and open the site again. | All interface text in English, scroll position kept; still English after reopening (US-3 Scenario 1). | |
| E3-14 | SYS | Slice 3 step 3 | T065 | Nam Tran (terminal), then the member | Nam Tran calls `notify()` for the member (quickstart step 3). The member opens `/notifications`. | One notification and one `email_delivery` row `queued` (FR-007, FR-008); the notification is listed. | |
| E3-15 | SYS | Slice 3 step 4 | T065 | The member, then another member | `/notifications` as the member; *Mark all as read*. Then sign in as another member. | Newest first, with the unread count; the count goes to 0 (US-4 Scenario 2). The other member sees none of these notifications. | |
| E3-16 | SYS | Slice 3 step 5 | T065 | Nam Tran (terminal) | With `RESEND_API_KEY` and a verified domain: `npm run send-emails`. Then without the key. | With the key: `sent` with `provider_message_id` within 1 minute (US-4 Scenario 1). Without it: the rows stay `queued`. | |
| E3-17 | SYS | Slice 3 step 6 | T065 | A temporary member made by Nam Tran (never a seed account) | `/account`: change the name and the language, save. Type `DELETE` and confirm. Try to sign in again. Nam Tran removes the account afterwards. | Changes saved. The account is deactivated and signed out, and cannot sign in again (BR-005). | |
| E3-18 | SYS | Slice 3 step 7 | T065 | Guest | `/privacy`, `/terms` in VI and EN. | The current version is shown in both languages (SR-251, SR-254). | |
| E3-19 | M1 | Slice 1 step 2 | T018 | Guest | Open `/` in VI and EN at 1280 px and 360 px. | Headline, *Get started*, the four-uncertainties block with **four live items** (X-01, 22/12/2026: replaces *one live item, three coming soon* in the quickstart), the 5-step journey. No VFDA name or logo (X-02: the CINEMATCH logo is allowed). | |
| E3-20 | M1 | Slice 1 step 3 | T018 | Guest | *Get started* → `/start`; answer Yes, Outside Vietnam, Foreign company. 1280 px and 360 px. | Result **A** with *Based on answers 1, 2 and 3*; *Needed / Not needed* from the table (US-1 Scenarios 1–2). | |
| E3-21 | M1 | Slice 1 step 4 | T018 | Guest | The same answers again in a new tab. | **A** again (US-1 Scenario 3). | |
| E3-22 | M1 | Slice 1 step 5 | T018 | Guest | Change question 4 in every way. | The segment does not change (BR-002). | |
| E3-23 | M1 | Slice 1 step 6 | T018 | Guest | Answer No to question 1. | **C** with *Based on answer 1*, the commercial checklist and *Not legal advice — confirm with VFDA.* (Q2). | |
| E3-24 | M1 | Slice 1 step 7 | T018 | Guest | Yes, In Vietnam, Co-production (after the reseed). | **A** (Q1, D1). | |
| E3-25 | M1 | Slice 1 step 8 | T018 | Guest | No, and *Locations* in question 4. | *We couldn't classify this* with the three cards. | |
| E3-26 | M1 | Slice 1 step 9 | T018 | Guest; Nam Tran reads the database | Leave `/start` after question 2. | No `segment_decision` row for the session (spec §3). | |
| E3-27 | M1 | Slice 1 step 10 | T018 | Guest; Nam Tran reads the database | Complete the answers. | One `segment_decision` row with `session_key`, the answers, `decided_by`, no `project_id` (SC-001). | |
| E3-28 | M1 | Slice 2 step 1 | T023 | Guest; Nam Tran reads the database | From result A, click card B. | Result B, *Chosen by you*; the row has `segment_override = B`, `segment = B` (US-2 Scenario 1, BR-003). | |
| E3-29 | M1 | Slice 2 step 2 | T023 | Guest; Nam Tran reads the database | Click card C, then card A. | Each choice is recorded; back on A the override is cleared. | |
| E3-30 | M1 | Slice 2 step 3 | T023 | Nam Tran (terminal) | PATCH another session's row id. | 404. | |
| E3-31 | M1 | Slice 2 step 4 | T023 | Guest | *That's right — create…* | `/signup?next=/start`; the choice is still there after coming back (SC-003). | |
| E3-32 | M2 | Slice 2 step 1 | T043 | Guest | `/pre-check`: paste an invented 96-word summary that mentions a border post and soldiers; *Check content*. | SC-48 in under 30 s: level, numbered highlighted passages, one card per finding with citation, code and *Points to consider* (US-1 Scenario 1). | |
| E3-33 | M2 | Slice 2 step 2 | T043 | Guest | A 19-word summary, then a 201-word summary. | 19 words: the button stays disabled. 201 words: the counter is red. | |
| E3-34 | M2 | Slice 2 step 3 | T043 | Guest | A summary with nothing to flag, in VI and EN. | *Low* and *No points needing attention were found under rule set {v}*; no *approved*, *accepted*, *legally compliant*, *safe* in either language (US-1 Scenario 3, BR-003). | |
| E3-35 | M2 | Slice 2 step 4 | T043 | Nam Tran (database, secret key) | Read the new `precheck_run` and its `precheck_finding` rows. | A hash and no text; findings with `rule_id` and span only (Q6). | |
| E3-36 | M2 | Slice 2 step 5 | T043 | Guest | Close the tab; open the result link again. | Level and cards; *The text is not kept…* (D3). | |
| E3-37 | M2 | Slice 2 step 6 | T043 | The member | Sign in, check again, *Save to project* → *Lantern Street* → `/projects/…/content`; *Mark reviewed* with a note; open SC-12. | The findings are listed with their passages; the Content gauge on SC-12 rises (FR-014). | |
| E3-38 | M2 | Slice 2 step 7 | T043 | Guest; Nam Tran sets `LLM_PROVIDER=gemini` and `GEMINI_PAID_TIER=true` | Check with the consent box unticked, then ticked; then with a wrong key; then without the paid plan. | Unticked → *checked by keyword matching*; ticked → the model runs; wrong key → falls back to keyword matching (R3, D12). Without the paid plan the box is not shown. | |
| E3-39 | M2 | Slice 2 step 8 | T043 | Nam Tran (database, secret key) | Find a check whose model answer was partly dropped. | `dropped_count` and `dropped_rule_codes` kept, no text (D11). | |
| E3-40 | M2 | US-5 list (no quickstart slice 5 yet; from the US-5 *Independent Test*) | T077 | Guest | `/requirements`, choose segment A, then a topic. | Only approved, active rules whose segments include A, each with both descriptions and its citation, and *Sample* on sample rules; draft and retired rules never in the list (FR-015, US-5 Scenario 1). | |
| E3-41 | M2 | US-5 detail | T077 | Guest | Open an approved rule; then a retired code (seed `a9-map`); then a draft-only code (seed `a9-drug`). | The rule shows both descriptions, guidance, citation and at most 3 related rules. The retired rule opens marked retired with its version and date (SC-31 SR-293). The draft-only code shows the notice *This rule does not exist or is not public.* (FR-016). | |
| E3-42 | M3 | T042 (a) | T042 | Guest | Open `/locations/trang-an`; view the page source. | No `+84` anywhere in the source. | |
| E3-43 | M3 | T042 (b) | T042 | The member | Open `/locations/trang-an`. | The authority contact with *Verified by VFDA on* and its date. | |
| E3-44 | M3 | T042 (c) | T042 | Guest | Open `/locations/tam-coc`. | *Ask the local authority* and *No rainy months recorded*. | |
| E3-45 | M3 | T042 (d) | T042 | Guest | `/locations` (and `/locations/match` if the card shows there) at 1280 px and about 375 px; find the `ca-mau-cape` card (200-character name). | The name is clamped to 2 lines with "…"; the full name shows on hover (`title`). | |

### E3 batch 2 — G-PROJ screens (`docs/design/groups/proj.md`)

Added 22/12/2026 with `integration/ui-batch2`. The offline captures use extra dev servers that give the member's user id to the staff mock, so they show the staff header; these rows check the screens with a real member sign-in, on a real phone and with the keyboard, and the states the seed cannot show offline. A row that changes data is run on Preview only after Nam Tran says the data may change.

Ảnh màn thành viên của đợt 2 chụp bằng vai staff (MOCK_STAFF_USER_ID); Tester kiểm header và quyền của thành viên trên các màn /projects/*. Row E3-46 checks the header; rows E3-48, E3-50 and E3-53 check the member's rights.

| # | Module | Screen / step | Task ID | Account | Steps | Expected | Result |
|---|---|---|---|---|---|---|---|
| E3-46 | M0 | Project workspace, SC-10, SC-12, SC-13 | G-PROJ | Lena Park | At about 360 px and at 1280 px, keyboard only: open `/projects`, a project, each item of the project sidebar in turn. | The header is the member header. The sidebar lists Overview … Settings in the X-05 order, the open item is marked; Locations, Partners and VFDA consultation keep `project=` in the address. Focus ring visible, no sideways scrolling. | |
| E3-47 | M0 | SC-10 Empty and Error | G-PROJ | A member with no project (Nam Tran names one) | Open `/projects`; then, with the network cut in the browser tools, press *Try again*. | Empty: the empty message and *+ New project*. Error: the error message and *Try again*; nothing is lost. | |
| E3-48 | M0 | SC-12 readiness unavailable; SC-13 editor and archived | G-PROJ | Lena Park; an edit member (Nam Tran names one) | Open SC-12 while `v_project_readiness` cannot be read (Nam Tran sets this up); open SC-13 as an edit member; open SC-13 of an archived project. | SC-12: *—* and the retry button, no 0 %. SC-13 editor: details editable, no archive card, no invite row. Archived: everything read-only. | |
| E3-49 | M5 | SC-26 upload | G-PROJ | Lena Park | Upload a PDF under 25 MB to a missing row; then a 30 MB PDF; then a .png. | First: progress bar, then *Added to document kit — rechecking against Article 13*, the row changes state, SC-27 shows the same state. Second and third: an error at the upload area stating the limit; no new row. | |
| E3-50 | M5 | SC-28 partner confirm | G-PROJ | The partner confirmed on a project with both NDA acceptances (Nam Tran names the project) | Open `/projects/<id>/bilingual/A13_SCRIPT_VI`; proofread one paragraph; press *Confirm whole document*, then *Cancel*, then confirm. | The confirm button is shown only to this partner; the dialog asks first; after confirming, every paragraph reads *Proofread by …* and the strip turns green. A member who is not this partner never sees the button. | |
| E3-51 | M5 | SC-28 export | G-PROJ | Lena Park | Press *Export two-column PDF* on *The Last Ferry*. | The PDF opens; every page carries the draft watermark while paragraphs are not proofread. | |
| E3-52 | M7 | SC-32 empty and print | G-PROJ | Lena Park | Open *Provinces* of *Monsoon Signal*; then on *The Last Ferry* press *Download PDF* for Ninh Bình and save it as PDF. | Empty: the empty message and *+ Add province*. Print: the browser print dialog opens; the page and the saved PDF have no site header or footer, serif text on A4. The permit line is on the SC-32 page in both cases. | |
| E3-53 | M7 | SC-33 from a project | G-PROJ | Signed out, then Lena Park | Open `/consult?project=<The Last Ferry id>` signed out; sign in. | After sign-in the address is still `/consult?project=…`; the project sidebar shows with *VFDA consultation* marked. | |

### E3 batch 2 — closing quickstart steps (`docs/design/review/integration-ui-batch2/PR.md`)

Added 22/12/2026 when `integration/ui-batch2` was closed. These are the quickstart steps still unrun for the tasks closed with this batch (M2 T053, T065, T066; M5 T027, T047, T050; M7 T026, T033, T044); those tasks are marked *assigned to Tester* in their `tasks.md`. A step that reads the database, changes a setting or runs a terminal command is done by Nam Tran, who tells the Tester the result. Rows that change data (E3-59, E3-67, E3-68, E3-70..E3-74, E3-76, E3-77, E3-81..E3-86, E3-89, E3-90, E3-92..E3-94) are followed by `node scripts/seed-supabase.mjs --reset` (Nam Tran). Row E3-93 sends a real email and runs only after the reviewer agrees.

| # | Module | Screen / step | Task ID | Account | Steps | Expected | Result |
|---|---|---|---|---|---|---|---|
| E3-54 | M2 | Slice 3 step 1 | T053 | Sophie Laurent | Open `/projects/<Rice and Salt>/dossier`. | 1 / 4, *Not ready to submit*, three missing components, each with its action (US-2 Scenario 1). | |
| E3-55 | M2 | Slice 3 step 2 | T053 | Lena Park | Open `/projects/<The Last Ferry>/dossier`. | Component b *Needs fixing* (paragraphs not proofread), not *Present* (US-2 Scenario 2); c *Pending*. | |
| E3-56 | M2 | Slice 3 step 3 | T053 | Lena Park, Sophie Laurent, Yui Tanaka | For each project the account can open, compare the Dossier gauge on SC-12 with SC-27. | The same percentage on both screens for every seed project (FR-010). | |
| E3-57 | M2 | Slice 3 step 4 | T053 | Lena Park | Open the dossier of *Monsoon Signal* (segment C). | No Article 13 table; the segment C notice. | |
| E3-58 | M2 | Slice 4 step 1 | T065 | Lena Park | Open `/projects/<The Last Ferry>/timeline` (first shooting day 15/03/2027, buffer 7). | *Recommended submission date* **05/01/2027**, latest **02/02/2027**; the Tết 2027 band (05–10/02, *expected*) inside the window; both paths shown (US-4 Scenario 1). | |
| E3-59 | M2 | Slice 4 step 2 | T065 | Lena Park | Change the buffer to 14; open SC-12 and SC-27. | Both dates move earlier; the SC-12 strip and the SC-27 deadline line show the same dates (SR-173). Nam Tran puts the buffer back to 7 or resets the seed. | |
| E3-60 | M2 | Slice 4 step 3 | T065 | Lena Park | Open the timeline of *Quiet Harbour Blues* (10/11/2026), in VI and EN. | *Recommended submission date passed … days ago* and the consultation button; no deadline text says *safe* / *an toàn*. | |
| E3-61 | M2 | Slice 4 step 4 | T065 | Lena Park | Open the timeline of *Monsoon Signal* (segment C); then a project with no first shooting day (Nam Tran names one). | Segment C: *no countdown*. No shooting day: the date field. | |
| E3-62 | M2 | Slice 4 step 5 | T065 | Lena Park | On a phone (about 360 px): SC-03, SC-48, SC-27, SC-29 and the SC-12 strip. | No sideways scrolling; every button reachable. The offline captures at 360 px pass (`public.spec.js`, `projects.spec.js`, `project-files.spec.js`). | |
| E3-63 | M2 | SC-37 at 360 px | T066 | `quan.tran@vfda-demo.example.vn` (Legal Board) | Open `/admin/legal-rules` and one rule's editor on a phone (about 360 px) and at 1280 px. | No sideways scrolling; the sign button and the citation field reachable. SC-37 has no offline capture; the other M2 screens are captured at 360 px. | |
| E3-64 | M5 | Slice 1 step 1 | T027 | Lena Park | Open `/projects/<The Last Ferry>/documents`. | Three groups. The four Article 13 rows *Required by law*, with the same states as SC-27; *Foreign crew list* *Commonly requested*; *Heritage-site management board consent* *Location-specific* (Tràng An shortlisted, US-1 Scenario 2). | |
| E3-65 | M5 | Slice 1 step 2 | T027 | Lena Park | Choose chip C, then chip A. | C: the segment C list, each item *awaiting VFDA confirmation*, read-only, no upload. A: back to the A list. The address keeps `segment=`. | |
| E3-66 | M5 | Slice 1 step 3 | T027 | Lena Park | Drop a 26 MB PDF; then a `.png`. | 26 MB: refused at the upload area with *25 MB*. `.png`: refused with the allowed types. No request is sent. | |
| E3-67 | M5 | Slice 1 step 4 | T027 | Lena Park | Upload an invented PDF for *Undertaking not to breach Article 9*; confirm the suggestion. | *Looks like: …*; the success strip; the row *Present*; SC-27 component d *Present*; the Dossier gauge on SC-12 rises. | |
| E3-68 | M5 | Slice 1 step 5 | T027 | Lena Park; Nam Tran (database, secret key) | Replace the document; download version 1. | Version 2; version 1 still listed and downloads. Nam Tran: one `document_access_log` row for it. | |
| E3-69 | M5 | Slice 1 step 6 | T027 | Sophie Laurent | Open the documents of *Rice and Salt* (no shortlisted location). | *Added once you confirm a location*. | |
| E3-70 | M5 | Slice 2 step 1 | T047 | Sophie Laurent | `/projects/<Rice and Salt>/bilingual/A13_SCRIPT_VI`: paste an invented 14-paragraph English synopsis → *Create Vietnamese draft*; confirm the replacement. | A dialog asks before replacing. Without the paid plan: 14 paragraphs, Vietnamese empty, *Machine draft not available…*. With `LLM_PROVIDER=mock` (Nam Tran): 14 paragraphs *Machine translation · not proofread*. | |
| E3-71 | M5 | Slice 2 step 2 | T047 | Sophie Laurent; Nam Tran sets `LLM_PROVIDER=gemini`, `GEMINI_PAID_TIER=true` | Create the draft with the consent box unticked, then ticked; then with a wrong key; fix the key and retry one paragraph. | The consent box shows only here and starts unticked; unticked → no call. Ticked → *Translating paragraph n / 14*. Wrong key → *Could not translate — retry this paragraph* on each; the retry works after the fix. | |
| E3-72 | M5 | Slice 2 step 3 | T047 | Sophie Laurent | Add the glossary term *ferry → đò*; create the draft again; type a different word in one paragraph. | *đò* in every paragraph that has *ferry* (BR-006); the changed paragraph is highlighted. | |
| E3-73 | M5 | Slice 2 step 4 | T047 | Sophie Laurent | Mark paragraphs *✓ Proofread* to 13 / 14, then 14 / 14; then edit one proofread paragraph. Cut the network once while it saves. | 13 / 14: SC-27 b *Needs fixing*. 14 / 14: green strip, b *Present* (BR-002). The edit → *not proofread*, b back to *Needs fixing*. A failed save keeps the text and *Save again* saves that paragraph only. | |
| E3-74 | M5 | Slice 2 step 5 | T047 | `lan.pham@benxua.example.vn`, then Lena Park | As Lan, open the *The Last Ferry* draft and proofread a paragraph; move the request to `confirmed` through SC-25; reopen as Lan; open it as a view member. | *✓ Proofread* records the organisation; *Confirm whole document* not offered until `confirmed`, then marks the remaining paragraphs in the partner's name. A view member cannot proofread. | |
| E3-75 | M5 | Slice 2 step 6 | T047 | Sophie Laurent | *Export two-column PDF*. | Every page shows *DRAFT — REQUIRES PROOFREADING · BẢN NHÁP — CẦN HIỆU ĐÍNH*; Vietnamese diacritics render; paragraphs not proofread are flagged (BR-001). | |
| E3-76 | M5 | Slice 2 step 6b (NDA gate) | T047 | Sophie Laurent, `lan.pham@benxua.example.vn`; Nam Tran resets the seed after | Follow quickstart step 6b.1–6b.5 (request → accept with the partner NDA only → Lan opens the draft and the API → Sophie ticks the NDA → Lan reloads). | Before both NDA rows: the *not found* page and 404 with no English text. After: the draft opens, *✓ Proofread* works, *Confirm whole document* not offered. | |
| E3-77 | M5 | Slice 2 step 7 | T047 | Sophie Laurent | Upload an invented English `.docx` instead of pasting; then a 5 MB `.docx`. | The same paragraphs as its text; the 5 MB file is refused with the 4 MB limit. | |
| E3-78 | M5 | Slice 3 step 1 | T050 | Lena Park | Open `/projects/<The Last Ferry>/timeline`. | *Recommended submission date* 05/01/2027, latest 02/02/2027; filing on 02/02/2027 with one resubmission → result 02/04/2027, after the first shooting day (US-3 Scenario 1); the Tết 2027 band *expected* (US-3 Scenario 2). | |
| E3-79 | M5 | Slice 3 step 2 | T050 | Lena Park | Open `GET /api/projects/<The Last Ferry>/countdown` in the signed-in browser; compare SC-12, SC-27, SC-29; open *Quiet Harbour Blues*. | The API returns the same `timeline_view` as SC-29; the three screens show the same dates (BR-005). *Quiet Harbour Blues*: passed, in red, with *Book a VFDA consultation*. | |
| E3-80 | M5 | Slice 3 step 3 | T050 | Lena Park | On a phone (about 360 px) open SC-26 and SC-29; open SC-28 at 768 px and 360 px. | No sideways scrolling. SC-28: two columns at 768 px, one column at 360 px. (The offline captures `proj-sc26-*`, `proj-sc28-*`, `proj-sc29-*` pass at these widths; T051 closed.) | |
| E3-81 | M7 | Slice 1 step 2 | T026 | Sophie Laurent | SC-16 *Tràng An* → *I'm interested in this location* → *Rice and Salt*. | A Ninh Bình card on SC-32 at step 1; the letter preview with the project data and the *does not replace the licence* sentence (US-1 Scenario 1). | |
| E3-82 | M7 | Slice 1 step 3 | T026 | A member with a project without a first shooting day (Nam Tran names one) | Do step 2 with that project. | *Ask VFDA to review* disabled with *A first shooting day is needed before notifying* (US-1 Scenario 2). | |
| E3-83 | M7 | Slice 1 step 4 | T026 | Sophie Laurent | *Ask VFDA to review*. | Card *Waiting for VFDA review*; no download yet. | |
| E3-84 | M7 | Slice 1 step 5 | T026 | `thuha.nguyen@vfda-demo.example.vn` (staff); Sophie Laurent; Nam Tran (database) | Staff: `/admin/notices` → *Request changes* with a note. Member: open SC-32. | The member sees the note. Nam Tran: one `audit_log` row `notice.request_changes`. | |
| E3-85 | M7 | Slice 1 step 6 | T026 | Sophie Laurent; staff | Member: *Ask VFDA to review again*. Staff: *Approve*. | Card approved; a second audit row `notice.approve`. | |
| E3-86 | M7 | Slice 1 step 7 | T026 | Sophie Laurent | Choose *Department of Culture* → *Download Word*; then *Download PDF*. | `delivery_status = downloaded`, `recipient` and `sent_at` recorded once; the .docx is addressed to the Department of Culture with the sentence; the print page saves a PDF without the site header and footer. | |
| E3-87 | M7 | Slice 1 step 7b | T026 | Daniel Okafor (view member of *Rice and Salt*); Nam Tran (database) | Download the same letter; open the print page address directly. | The letter downloads; nothing changes in `province_notice` (GET routes record nothing). | |
| E3-88 | M7 | Slice 1 step 8 | T026 | Nam Tran (database) | Read `email_delivery`. | No row for any notice: the system sent nothing (BR-001). | |
| E3-89 | M7 | Slice 2 step 1 | T033 | Sophie Laurent | On a downloaded notice, record *More info needed* with a note. | The card shows the status, date and note as entered. | |
| E3-90 | M7 | Slice 2 step 2 | T033 | Staff; a member of that project | Staff records *Received* on another downloaded notice; the member opens `/notifications`. | The project members get a notification; audit row `notice.reply` (US-2 Scenario 1). | |
| E3-91 | M7 | Slice 2 step 3 | T033 | A member who is not in *Rice and Salt* (e.g. Yui Tanaka) | Open `/projects/<Rice and Salt>/provinces` and its notices API. | 404; no notice of that project (RLS 0 rows). | |
| E3-92 | M7 | Slice 3 step 1 | T044 | Lena Park | `/consult?project=<The Last Ferry>`: topic *Dossier*, zone *Asia/Seoul*, two preferred times → *Send request*. | *Request sent — VFDA will reply by email*; the request under *Your requests* as *Waiting for VFDA*; no slot grid; both times also shown in Hanoi time. | |
| E3-93 | M7 | Slice 3 step 2 | T044 | Lena Park; **only after the reviewer agrees in the session** | Send a request with the real email set up (Nam Tran). | One email in the test inbox: topic, both times in Seoul and Hanoi time, reply-to the member; `email_delivery` `sent` with `provider_message_id`. | |
| E3-94 | M7 | Slice 3 step 3 | T044 | Lena Park; Nam Tran removes `RESEND_API_KEY` on localhost | Send a request. | The request is saved; *the email could not be sent*; `email_delivery` `queued`. | |
| E3-95 | M7 | Slice 3 step 4 | T044 | Lena Park | Time the request from opening `/consult` to *Request sent*. | Under 2 minutes (SC-003). | |
