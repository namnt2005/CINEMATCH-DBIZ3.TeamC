# G-PART — checklist (E3 batch 3)

Group G-PART of `docs/design/integration-plan.md` §3: SC-19, SC-20, SC-23, `/requests` (SC-24, laid out as the SC-36 table, X-07), SC-25, SC-21, SC-22 and `/invitations/partner/[code]`. Written 22/12/2026, before the build, on branch `integration/ui-batch3`.

Sources:
- `docs/design/integration-plan.md` §3 (*States to build*) and §6 decisions X-05, X-07, X-15, X-16, X-18;
- `docs/design/handoff/00-Huong-dan-tich-hop.md` and `FRONTEND_INTEGRATION.txt` (`project=` kept on SC-23 and `/requests`);
- `docs/screens/screen-spec-SC-19.md`, `-20`, `-21`, `-22`, `-23`, `-25` (SC-24 has no Screen Spec and no frame);
- frames: `docs/design/figma/index.md` lists frames for SC-19 … SC-23 and SC-25, none exported as PNG (the Figma MCP allowance ran out on 20/12/2026). Every screen is built from its Screen Spec, the tokens and the components (build-log §3).

## Shared to the group

- [x] Only `app/components/ui/`, CSS Modules and tokens; check:ui U1, U2, U5 at 0 in every file of the group.
- [x] Every word is in `lib/i18n` (vi + en); new keys are listed in *Result*.
- [x] Field names, routes, `next=`, `project=` are kept. No change in `lib/` (other than the dictionaries), `app/api/`, `supabase/`, `data/`, `docs/spec/`, `docs/screens/`. No existing test changed.
- [x] Three layers of a profile (BR-001): a guest sees the public layer; a signed-in member also the member layer; the private layer stays locked until a request is `accepted` **and** both NDA rows exist. Each layer is shown only when the server returned it; the interface never unlocks a layer itself.
- [x] *What VFDA checked* and what it did **not** check (BR-004) on SC-19 (explainer), SC-20 and SC-22. *Verified* always with its month (text, not only colour). *Not legal advice* beside the Article 13 badge.
- [x] Focus is visible on every control; no horizontal overflow at 360 px.
- [x] Captures in `tests/visual/` at 360, 390, 768 and 1440 px: guest server (3100) and the member server (3103, the owner of *The Last Ferry*). The offline mock gives a user id only to `vfda_staff`, so the partner-only screens (SC-21, SC-22, the partner inbox) and the member form of SC-23 cannot show their default state offline (build-log §3); those are captured in the state the mock reaches and the rest goes to the Tester.

## `project=` on `/locations`, `/partners`, `/requests` (as `/consult` in batch 2)

- [x] With `project=<id>` of a project the viewer can open, the page shows the project workspace (sidebar, X-05) with *Locations* or *Partners* marked. Without it, or when the project cannot be read, the page is unchanged.
- [x] Sign-in keeps `project=` through `next=` (`/partners`, `/requests`, SC-23 and the *Send request* buttons of SC-19 and SC-20).
- [x] Going on to a request keeps it: SC-19 → SC-20 → SC-23 → after sending, SC-25; on SC-23 the project of `project=` is pre-selected when it is one of the member's eligible projects. Filter links and the filter form of SC-19 keep it.
- [x] No change in `lib/` or the API: the pages read `searchParams.project` and call the existing `getProject`.

## SC-19 Partner directory (`/partners`)

States: Default, Filters open (below 768 px), Empty (with the two ways out), Error.

- [x] `ui/page-header`; filter form with `ui/search-field` (q, max 80), `ui/filter-dropdown` province, language (signed-in only; guests read *sign in to filter by language*), `ui/checkbox` *VFDA Verified only* (on by default), *Apply*. Works without JavaScript (GET form; filters in the URL).
- [x] 12 service groups: a link list with counts beside the results from 768 px; below 768 px a dropdown inside the filters, which fold behind a *Filters* button.
- [x] Organisation cards (`ui/panel`): initials, name link to SC-20, `ui/badge` *✓ VFDA Verified {month}* or *Not verified* (only when the switch is off), services, provinces, the member line (guests: *sign in to see*), *Send request* (`ui/button`).
- [x] Explainer *What does VFDA Verified mean* (sage panel) with what is and is not checked.
- [x] `ui/empty-state` with *Clear filters*.

## SC-20 Partner profile (`/partners/[slug]`)

States: guest, member (layers 1–2), accepted with both NDA (layer 3 open), not verified, deactivated, not found (existing 404).

- [x] `ui/breadcrumb` Partners › group › name; header panel: initials, name (serif), legal line, Verified badge with month and *valid until*, Article 13 badge with *not legal advice* beside it, deactivated notice, *Send collaboration request* / *View request*.
- [x] Three-layer indicator: an ordered list, each layer with a text state (*open* / *locked*), not colour alone.
- [x] Services, provinces, languages; capabilities, portfolio and international count for members; a guest box *Sign in to see capabilities and past projects* with sign-in (`next=` back here).
- [x] Private layer panel: open → rate card, past clients, direct contact; locked → lock text that says how it opens (accepted request + both NDA).
- [x] *What VFDA checked* panel: what, what not, references.

## SC-23 Send collaboration request (`/partners/[slug]/request`, keeps `project=`)

States: Default, no eligible project (empty), sending, error (duplicate, write failure), inactive organisation.

- [x] Breadcrumb, page header, recipient panel (Verified, services), `ui/select` project with its summary line, service groups as `ui/checkbox` items (real checkboxes, the organisation's own first), `ui/text-area` note with its live counter (max 1000), Article 13 `ui/notice` when the organisation is not eligible, *What happens next* (the five steps of SC-25), *Send request* (`ui/button`, busy) and *Cancel*.
- [x] Empty: `ui/empty-state` *A request is tied to a project* with *Create a project* (`/projects?new=1`).

## `/requests` (SC-24, no frame; the SC-36 table, X-07)

States: project list (with `project=`), member outgoing list, partner inbox, empty.

- [x] Page header; `ui/data-table` (partner or project, status badge, services, sent date, *Open*); cards below 768 px (the table's own layout).
- [x] Empty: `ui/empty-state`, *Find a partner* for members (`/partners`, with `project=` when given).

## SC-25 Collaboration request (`/requests/[id]`)

States: the seven request statuses by data; end states declined / withdrawn; send / confirm failure.

- [x] The producer sees the project workspace (sidebar, *Partners* marked); the partner sees the page alone.
- [x] Back link, page header with the status `ui/badge`; five steps in `ui/stepper` (Sent · Viewed · Accepted · NDA agreed · Confirmed, D7) with `aria-current="step"`.
- [x] End states (declined, withdrawn): a notice in place of the steps; no action is offered and the status does not change on this page.
- [x] Summary panel; withdraw hint after 14 quiet days; partner response panel; partner answer (`ui/text-area`, NDA `ui/checkbox`, buttons); producer NDA `ui/checkbox` and *Confirm partnership* with the consequence note always beside it; *Withdraw*.
- [x] Messages: a read-only thread (no edit or delete control, BR-009) and the composer (`ui/text-area`, 1–2000 characters, *Send*).

## SC-21 My organisation (`/partners/me`)

States: Default, pending review (*Waiting for VFDA review* while a submission waits), saved, save failed, deactivated, not a partner.

- [x] Page header with the status; verification strip (`ui/notice`) with its link to SC-22; *Waiting for VFDA review* notice when the server returns a pending submission.
- [x] Three `<fieldset>` sections whose legend names the layer and who sees it: layer 1 (`ui/text-field`, `ui/select`, service-group `ui/chip` toggles, provinces as `ui/checkbox` list), layer 2 (`ui/text-area` EN / VI, languages, portfolio), layer 3 (rate card, past clients, direct contact).
- [x] *Save changes* (`ui/button`); *Preview as* guest / member / accepted (`ui/tabs`); *Deactivate* with a `ui/dialog` that needs the typed name.

## SC-22 Submit verification (`/partners/me/verify`)

States: Default, pending (read-only), uploading / submitting, errors (wrong type, over 25 MB, submit failure), sent, not a partner.

- [x] Breadcrumb, page header, organisation summary; `ui/file-input` **PDF only**, ≤ 25 MB, the limit in the error; reference rows (`ui/text-field`, remove, *+ Add reference project*); checklist with a text tick; *Submit for verification* (busy) and *Cancel*.
- [x] *What VFDA checks — and what it does not*, *After you submit*, history (newest first).

## `/invitations/partner/[code]` (no Screen Spec, no frame)

States: open (signed out: sign in / register with `next=`; signed in: *Accept*), unknown, expired / used, accept error.

- [x] A narrow page with `ui/page-header`, `ui/panel`, `ui/notice` for the states, `ui/button`.

## Result

Built 22/12/2026 on `integration/ui-batch3`, commit `feat(ui): G-PART screens on Light v4`. Every box above is ticked for the code; the states the offline mock cannot reach are the Tester's (below).

- Files: `app/partners/page.js`, `filters-toggle.js`, `partners.module.css`, `project-param.js`, `project-context.js`; `app/partners/[slug]/page.js`; `app/partners/[slug]/request/page.js`, `request-form.js`; `app/requests/page.js`, `status-tone.js`, `requests.module.css`; `app/requests/[id]/page.js`, `request-client.js`; `app/partners/me/page.js`, `org-form.js`; `app/partners/me/verify/page.js`, `verify-form.js`; `app/invitations/partner/[code]/page.js`, `accept-button.js`; `app/locations/page.js` (new server part, reads `project=`) and `locations-client.js` (the former page, moved with `git mv`); `app/components/ui/hidden-field.js` (hidden form value, so the GET forms carry `project=` and `verified_only=false` without a raw `<input>` outside `ui/`).
- `project=`: build-log §3 row 103 (closes row 97). Unit test `tests/unit/project-param.test.js` (3 tests).
- check:ui: U1, U2, U4, U5 at 0 in every file of the group.
- New i18n keys (vi + en, 25): `partners.empty.clear`, `partners.layer.title`, `requests.steps.label`, `requests.step_state.done`, `.current`, `.todo`, `requests.col.partner`, `.project`, `.status`, `.services`, `.sent`, `.action`, `requests.open`, `requests.respond.title`, `requests.actions.title`, `requests.form.needs_project`, `requests.form.next_after`, `verification.checklist.title`, `.done`, `.todo`, `verification.choose_file`, `verification.no_file`, `verification.too_large`, `verification.wrong_type`, `verification.remove_reference`.
- Captures (`tests/visual/partners.spec.js`, 10 tests × 4 widths, 50 images `part-*`): SC-19 guest (+ filters open at 360 and 390 px), SC-19 empty, SC-19 in the project workspace, SC-20 guest, SC-20 accepted with both NDA (layer 3 open), SC-23 empty (*a request is tied to a project*), `/requests` of a project, SC-25 accepted and withdrawn, SC-21 not a partner, unknown invitation, `/locations` in the project workspace.
- T057 (M4): `tests/rls/m4-member-rls.test.js`, member fixtures only; `rls.test.js` unchanged; online run by Nam Tran.
- Fixed on the way: the Article 13 badge widened SC-20 at 360 px (it now wraps).
- Limits: no frame exported (build-log §3 row 101); partner, member and Legal Board states need roles the mock does not have (row 102) → `docs/test/tester-backlog.md` E3-96 … E3-104.
