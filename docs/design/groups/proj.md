# G-PROJ — checklist (E3 batch 2)

Group G-PROJ of `docs/design/integration-plan.md` §3: workspace shell and project navigation, SC-10, SC-11, SC-12, SC-13, `/projects/[id]/content`, SC-26, SC-27, SC-28, SC-29, SC-32 (and its print page), SC-33. Written 22/12/2026, before the build, on branch `integration/ui-batch2`.

Sources:
- `docs/design/integration-plan.md` §3 (the *States to build* column) and §6 decisions X-05, X-07, X-09, X-13, X-14, X-15, X-16, X-18;
- `docs/design/handoff/00-Huong-dan-tich-hop.md` §5 (the project flow and the M5 flow) and §6 (the order of SC-26 and SC-28), `docs/design/handoff/FRONTEND_INTEGRATION.txt`;
- `docs/screens/screen-spec-SC-10.md`, `-12`, `-13`, `-26`, `-27`, `-28`, `-29`, `-32`, `-33`;
- frames: `docs/design/figma/index.md` lists frames for every screen of the group, but none of them is exported as PNG. Only SC-12 1440 (`85:22839`) was opened, on 22/12/2026, before the Figma MCP allowance ran out again. The project sidebar follows that frame: a panel with the eyebrow *Project workspace*, the project name in the serif face, *Segment A · Owner*, then the items. Every other screen is built from its Screen Spec, the tokens and the components (build-log §3).

## Shared to the group

- [x] Only `app/components/ui/`, CSS Modules and tokens; check:ui U1, U2, U5 at 0 in every file of the group.
- [x] Every word is in `lib/i18n` (vi + en); new keys are listed in *Result*.
- [x] Field names, routes, `next=`, `project=`, `segment=` and `docCode` are kept. No change in `lib/` (other than the dictionaries), `app/api/`, `supabase/`, `data/`, `docs/spec/`, `docs/screens/`. No existing test changed.
- [x] No score is computed in the interface: every number comes from `v_project_readiness` through the existing view rules (`dashboard-view.js`, `projects-view.js`). *Logistics* shows `—` with *Phase 2*, never 0 %.
- [x] Focus is visible on every control; no horizontal overflow at 360 px.
- [x] Captures in `tests/visual/` at 360, 390, 768 and 1440 px. The project screens need a signed-in member with projects. The offline mock gives a user id only to `vfda_staff` (`MOCK_STAFF_USER_ID`), so two more dev servers run with the user id of a seed member: the owner of *The Last Ferry*, *Quiet Harbour Blues* and *Monsoon Signal*, and a *view* member of *Rice and Salt*. Their header is the staff header; the page body is the member's.

## Workspace shell and project navigation (X-05)

- [x] `app/projects/[id]/project-nav.js` renders `ui/project-nav` inside a sidebar panel: eyebrow, project name, segment and the viewer's role when the page has them.
- [x] Items in the X-05 order: Overview · Content check · Dossier · Document kit · Bilingual drafts · Deadline · Locations (`/locations?project=<id>`) · Partners (`/partners?project=<id>`) · Provinces · VFDA consultation (`/consult?project=<id>`) · Settings. Locations, Partners and Consultation carry `project=`.
- [x] `ui/workspace-shell`: navigation column at ≥ 1280 px, a scrolling row above the content below. `ui/project-nav` gains an optional vertical layout; the `/dev/ui` gallery keeps the row.
- [ ] `/requests?project=` keeps the sidebar with *Partners* marked current. *Not done:* `/requests` belongs to G-PART (M4), not to this group (see *Result*).

## SC-10 My projects and SC-11 Create project (`/projects`, `?new=1`, `?segment=`, `?stage=`)

States: Default, stage tabs Draft / Preparing / Archived (X-13), Empty, Error with *Try again*, Create panel (SC-11) with field errors and the failure strip, Success strip (archived, invitation accepted).

- [x] Page header with *+ New project*; invitations block; `ui/tabs` with counts; project cards (name, format, segment, readiness number and bar from the view, shoot date line, one next step).
- [x] Create panel: `ui/panel`, `ui/text-field`, `ui/select`, `ui/checkbox` for the provinces, *redo the router* link, *Cancel* / *Create project*. Full width below 768 px. The three required fields and the field names stay.

## SC-12 Readiness dashboard (`/projects/[id]`)

States: readiness available, no readiness data (`—` *not calculated yet*), readiness unavailable (error with *Try again*), archived note, created strip.

- [x] Name, segment and organisation, shoot date line with *Set date*, deadline strip (same `getTimeline` as SC-29), overall `ui/readiness-gauge`, one gauge per shown gauge with its next step and action link, *Logistics* `—` · *Phase 2*, *Book a consultation* (to `/consult?project=`).

## SC-13 Project settings (`/projects/[id]/settings`)

States: owner editing, editor, viewer (read-only), confirm archive (`ui/dialog`), archived (read-only), save / invite / archive failures.

- [x] Details card (`ui/text-field`, `ui/text-area` with counter, `ui/select` stage), segment card, members (`ui/data-table`, cards below 768 px; `ui/badge` for role and status), invite row for the owner, archive card with a confirmation dialog in place of `window.confirm`.

## `/projects/[id]/content` (pattern of SC-48, X-07)

- [x] Same finding cards and level as SC-48 inside the workspace shell; empty and error states.

## SC-27 Dossier, SC-26 Document kit, SC-28 Bilingual draft, SC-29 Deadline

- [x] SC-26 (`/projects/[id]/documents`, `segment=` read-only): the order *upload-url → signed PUT → POST documents* is kept; a failed PUT stops before the POST and lets the user choose again; PDF / DOCX ≤ 25 MB; the three groups law / common / location; four document states in words (`ui/badge`); province notice copies link to SC-32.
- [x] SC-27 (`/projects/[id]/dossier`): components with their states, deadline from `getTimeline`.
- [x] SC-28 (`/projects/[id]/bilingual/[docCode]`): source column read-only; two columns from 768 px; DOCX ≤ 4 MB or pasted text; the paid-service consent shows only when needed and starts unticked; autosave after 2 s; a failed save keeps the text and retries that paragraph; editing a proofread paragraph sets it back to not proofread; *Confirm whole document* only for a confirmed partner with both NDA acceptances; the PDF watermark on every page.
- [x] SC-29 (`/projects/[id]/timeline`): `ui/timeline`; no BR-003 word (X-14); SC-12, SC-27 and SC-29 show the same dates.

## SC-32 Province notices and print page; SC-33 Consultation

- [x] SC-32 (`/projects/[id]/provinces`): crew draft blocked, crew submission (staff review is `/admin/notices`, G-ADMIN, not rebuilt here). The system never sends the letter, and the line *does not replace a permit* is always shown.
- [x] Print page (`/projects/[id]/provinces/[noticeId]/print`): keeps the print style (serif), no site header or footer.
- [x] SC-33 (`/consult`, keeps `project=`): one proposed time by default, from a content pre-check; topic, time zone, 1–3 times with the Hanoi time, *Your requests*.

## Result

Built 22/12/2026 on `integration/ui-batch2` in three commits: `a25c59d` *feat(ui): G-PROJ shell and dashboard*, `ce7254f` *feat(ui): G-PROJ content, dossier, documents, bilingual, timeline*, and *feat(ui): G-PROJ notices and consultation*.

- **Files of the group at 0 for U1, U2, U5:** `app/projects/**` (except the print page, exempt as `PRINT_PAGES`) and `app/consult/consultation-form.js`. `check:ui` totals before → after the batch: U1 333 → 198, U2 767 → 422, U3 0 → 0, U4 1 → 1, U5 193 → 121 (`docs/design/ui-baseline.json`).
- **Shared code:** `app/projects/[id]/project-nav.js` (`ProjectNav`, `ProjectWorkspace`), `app/projects/[id]/project-not-found.js`, `app/projects/plain.js`, `app/projects/projects.module.css`; `ui/project-nav` gained `vertical`.
- **New i18n keys (vi + en, 19):** `dashboard.nav.eyebrow`, `.dossier_short`, `.bilingual`, `.deadline`, `.locations`, `.consult`; `projects.panel.discard_confirm`, `.keep_editing`; `settings.members.col_member`, `.col_status`; `drafts.save_again`; `timeline.state.next`, `.upcoming`, `.late`, `timeline.table.show`; `notices.steps.label`, `notices.step_state.done`, `.current`, `.todo`.
- **Kept:** field names, routes, `next=` (now with `project=` on `/consult`), `project=`, `segment=` (read-only chips), `docCode`; the SC-26 order *upload-url → signed PUT → POST documents* (a failed PUT stops before the POST, checked by a capture test); SC-28 autosave 2 s, consent box only when the server asks for it and unticked, *Confirm whole document* only when the server allows it; SC-12, SC-27 and SC-29 read `getTimeline`; the print page records nothing.
- **Changed behaviour on screen (no API change):** `window.confirm` replaced by `ui/dialog` (SC-11 discard, SC-13 archive, SC-28 confirm and create again); SC-28 shows *Save this paragraph again* on a failed save; SC-29 shows the milestones with `ui/timeline` and the table behind *Show as a table*; the print page hides the site header and footer on screen too; `/consult?project=` shows the project workspace.
- **Captures:** `tests/visual/projects.spec.js` (40 images), `project-files.spec.js` (48), `project-notices.spec.js` (32), each at 360, 390, 768, 1440 px. Date-dependent parts are masked (days left, the SC-27 check time, the SC-29 card and axis, the SC-33 typed time).
- **Not built or not captured:** SC-12 recent activity (#11, not built before either); `/requests?project=` sidebar (G-PART); the SC-32 staff review (G-ADMIN); states that the seed cannot show offline: SC-10 Empty and Error, SC-12 readiness unavailable, SC-13 editor and archived, SC-28 partner with *Confirm whole document*, SC-32 empty. These go to the Tester (`docs/test/tester-backlog.md`).
- **Frames:** only SC-12 1440 seen (build-log §3 row 95).
