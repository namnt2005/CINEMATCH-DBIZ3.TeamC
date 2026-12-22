# G-ADMIN — checklist (E3 batch 3)

Group G-ADMIN of `docs/design/integration-plan.md` §3: SC-35, SC-36, SC-37, `/admin/notices` and `/admin/partners/invite`. SC-34 and SC-38 … SC-41 were built with M10 and are not part of this group. Written 22/12/2026, before the build, on branch `integration/ui-batch3`.

Sources:
- `docs/design/integration-plan.md` §3 and §6 decisions X-06, X-07, X-11, X-12, X-15, X-18;
- `docs/screens/screen-spec-SC-35.md`, `-36`, `-37` (`/admin/notices` and `/admin/partners/invite` have no Screen Spec and no frame: workspace shell and the SC-36 pattern, X-07);
- frames: SC-35 (`84:7867`, *N1 pending*, X-12), SC-36 and SC-37 are listed in `docs/design/figma/index.md`, none exported as PNG. Every screen is built from its Screen Spec, the tokens and the components (build-log §3);
- the M10 screens already on `ui/workspace-shell` + `app/admin/admin-menu.js` (SC-34, SC-38 … SC-41).

## Shared to the group

- [x] Only `app/components/ui/`, CSS Modules and tokens; check:ui U1, U2, U4, U5 at 0 in every file of the group.
- [x] Every word is in `lib/i18n` (vi + en); new keys are listed in *Result*.
- [x] Routes, field names and `next=` kept. No change in `lib/` (other than the dictionaries), `app/api/`, `supabase/`, `data/`, `docs/spec/`, `docs/screens/`. No existing test changed.
- [x] X-06: `ui/workspace-shell` with the shared `app/admin/admin-menu.js` (the M10 menu): only items with a real route, by role (`lib/admin/menu.js`), the current page marked. The old in-page bar of SC-35 (#1–#2) goes; the site header stays.
- [x] A role that may not open the page gets the not-authorised panel of the M10 screens (notice + *Log in with another account*, `next=` back to the page).
- [x] Every dialog is `ui/dialog` (no `window.confirm`, no hand-made overlay).
- [x] Focus is visible; no horizontal overflow at 360 px. Captures at the four widths on the staff (3101) and admin (3102) servers; the Legal Board role has no mock server, so SC-37 as `vfda_legal` goes to the Tester.

## SC-35 Admin — Locations (`/admin/locations`)

States: Default (table + editor), Empty / no match, Loading, Error (publish refused with the blocked reason, save failure), success strips, Unpublish dialog, Verify dialog.

- [x] Page header with counts and *+ New location*; status filter (`ui/chip` toggles with counts), `ui/search-field` (max 200), `ui/filter-dropdown` province.
- [x] Location table on `ui/data-table`: name (link when published), province, status `ui/badge`, availability, contact verification (text), photos, row action (*Edit* / *Unpublish* / *Publish again*; no *Delete*, BR-008).
- [x] Editor with **20 fields** (X-11, FR-002) in `ui/panel` sections: names, province, district, lat, lng; scene types (`ui/chip`); crew capacity, lodging, grid power, truck access, airport distance, permit complexity, availability, night shooting; months to avoid and rainy months (known / recorded + month chips); descriptions VI / EN, restriction note. `ui/text-field`, `ui/select`, `ui/text-area`; errors under their field.
- [x] Photos read-only with status, source and usage right; *+ Add photo* disabled with its *later* note (decision D3).
- [x] Authority contact (4 fields) and *Mark contact as verified* through `ui/dialog`.
- [x] *Save*; *Publish* **disabled with its reason** while the contact is not verified (`aria-describedby`); *Unpublish* through `ui/dialog` with an optional reason — it hides the location, it does not delete it.
- [x] Audit note.

## SC-36 Admin — Verification queue (`/admin/verification`)

States: Default, Empty (*Nothing waiting for review*), decision saved / failed, document missing.

- [x] Page header with the queue summary; status `ui/tabs` (pending, approved, rejected, all) with counts.
- [x] Request list (`ui/data-table`: organisation, status badge, date, head office) and the detail panel: organisation header, *Open document*, references, review guide (`ui/checkbox`, not stored), Article 13 (confirm `ui/checkbox` + button), *Approve* with the validity preview, reason `ui/text-area` + *Reject* (disabled while empty), audit note.

## SC-37 Admin — Legal rule base (`/admin/legal-rules`)

States: Default, Empty / no match, admin read-only, sign refused (citation missing), save failed, signed / retired / revised strips, sign and retire dialogs.

- [x] Page header with the rule-set summary and *+ New rule* (Legal Board only).
- [x] admin: a clear read-only notice at the top; no write control; a refused action (403) shows a danger notice that says only the Legal Board may sign or retire.
- [x] Filters (`ui/filter-dropdown` topic and status with counts); rule table on `ui/data-table` (code and title, topic, status badge, sample label, version, row actions *Retire* / *Create revision* for the Legal Board).
- [x] Editor: code, topic, segments (`ui/checkbox`), severity (`ui/radio-group`), titles, descriptions, Points to consider, keywords, citation; signed line; *Save draft*, *Approve and sign*.
- [x] Missing citation (or any required field) blocks *Approve and sign*: the button is disabled, the reason is linked to it, and the citation field is marked with its error. A database refusal (`CITATION_REQUIRED`) shows the danger strip and marks the field.
- [x] *Approve and sign* and *Retire* ask first in `ui/dialog`.
- [x] Version history (newest first) and the audit note.

## `/admin/notices` (no Screen Spec, no frame; workspace shell + SC-36 pattern)

States: tabs by review state, empty, review saved / failed, reply saved.

- [x] Page header; `ui/tabs`; one `ui/panel` per notice: project and province, locations, change note, letter preview (`<details>`), *Approve* / *Request changes* (note required, `ui/text-area`), reply on downloaded letters (`ui/radio-group` + note). The system sends nothing (BR-001).

## `/admin/partners/invite` (no Screen Spec, no frame)

States: Default, field errors, sent (email sent / queued), open invitation exists, list empty.

- [x] Page header; form: existing or new organisation (`ui/radio-group`), `ui/select` organisation or the layer-1 fields (`ui/text-field`, `ui/select`, `ui/chip` groups, provinces `ui/checkbox` list), email, note, *Send invitation*.
- [x] Invitations on `ui/data-table` with a state `ui/badge` and the dates. The one-time link is never shown.

## Result

Built 22/12/2026 on `integration/ui-batch3`, commit `feat(ui): G-ADMIN screens on Light v4`. Every box above is ticked for the code; SC-37 as the Legal Board is the Tester's.

- Files: `app/admin/staff.module.css` (new, shared by the five screens); `app/admin/locations/page.js`, `admin-locations-client.js` (the old in-page bar and nav removed; data logic kept); `app/admin/verification/page.js`, `verification-queue.js`; `app/admin/legal-rules/page.js`, `rules-client.js` (`window.confirm` replaced by `ui/dialog`); `app/admin/notices/page.js`, `notices-queue.js`; `app/admin/partners/invite/page.js`, `invite-form.js`; `app/components/ui/notice.module.css` (the action may not be wider than the notice, so a long button label wraps at 360 px).
- check:ui: U1, U2, U4, U5 at 0 in every file of the group.
- New i18n keys (vi + en, 21): `admin.months.mode`, `admin.table.action`, `invitations.col.organisation`, `.email`, `.state`, `.dates`, `queue.col.organisation`, `.status`, `.date`, `.province`, `.action`, `queue.view`, `queue.art13.yes`, `.no`, `rules.col.rule`, `.version`, `.actions`, `rules.sample_short`, `rules.readonly`, `rules.error.forbidden`, `rules.sign_blocked`.
- Captures (`tests/visual/admin-group.spec.js`, 6 tests × 4 widths, 36 images `admin-*`): SC-35 default, editor of *Mũi Né Sand Dunes* with *Publish* off and its reason, unpublish dialog; SC-36 default; SC-37 for admin (read-only notice) and for staff (not authorised); `/admin/notices`; invite default and *new organisation*.
- Fixed on the way: SC-35 fetched its list without end (`useT()` changes on every render; build-log §3 row 104); the invite table widened the page at 360 / 390 px (long e-mail addresses now wrap).
- Limits: no frame exported (build-log §3 row 101); no `vfda_legal` mock server (row 102) → `docs/test/tester-backlog.md` E3-105 … E3-109.
