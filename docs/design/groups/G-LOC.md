# G-LOC — checklist (E3 batch 1)

Group G-LOC of `docs/design/integration-plan.md` §3: SC-14, SC-15, SC-16. Written 22/12/2026, before the build. SC-17 (compare) comes later, after its scope is agreed (§3, X-12).

Sources:
- `docs/design/integration-plan.md` §3 (the *States to build* column) and §6 decisions X-10, X-15, X-16, X-18;
- `docs/design/figma/index.md`: every state frame of SC-14, SC-15 (01–08 at 1440, 768, 390, 360) and SC-16 is listed, so no frame is missing. None of them is exported as PNG (the Figma MCP allowance is used up), so the screens are built from the Screen Spec, the tokens, the components and the frame names;
- `docs/screens/screen-spec-SC-14.md`, `-15`, `-16`.

## Shared to the group

- [x] Only `app/components/ui/`, CSS Modules and tokens (check:ui U1, U2, U5 at 0 in every file of the group). The map markers read `--color-teal` and `--color-muted` from the tokens.
- [x] `ui/location-card` gains `subtitle` (the Vietnamese name), `placeholder` (the *No approved photo yet* frame, `detail.no_photos`, when a card has no photo) and `actions` (buttons above the card link). The name is cut to two lines in CSS, with the full name in `title` (SC-14 #5, T043).
- [x] Score, the reasons it matches, availability and every filter are kept, and the filters stay in the URL (`q`, `scene_types`, `crew_size`, `shoot_month`; `use-filter-state.js` unchanged).
- [x] Compare and shortlist buttons are built behind the flag `COMPARE_AND_SHORTLIST` in `app/locations/feature-flags.js`, which is off. SC-17 comes later.
- [x] A guest never gets the authority contact: the page asks for it only when `canSeeAuthorityContact(session)`, so the phone number is not in the page source (BR-005, SR-111; checked in the visual test).
- [x] Every word is in `lib/i18n` (vi + en). New keys: `ui.filters.open`, `ui.filters.close`, `search.compare`, `search.shortlist`, `match.understood.empty`, `match.empty.title`, `match.empty.text`, `match.retry.title`, `match.retry.text`, `match.by_filters`, `match.chip.remove`, `detail.not_found.title`, `detail.not_found.text`, `detail.contact.error`, `detail.error`, `detail.map.none`. `ui.retry` is reused for *Try again*, so no `match.retry.button` was added.
- [x] Focus is visible on every control. There is no horizontal overflow at 360 px.

## SC-14 Location suggestions (`/locations`)

States: Default, Filters open (768, 390), Loading, Empty, Error.

- [x] Page header with *Edit the scene description* (to SC-15).
- [x] Filters: `ui/search-field`, two `ui/filter-dropdown` (crew size, month). Below 1024 px they sit behind *Show filters* / *Hide filters* (`aria-expanded`, `aria-controls`).
- [x] The scene types chosen on SC-15 show as chips with a remove button; removing one updates the URL and the results.
- [x] Result cards: `ui/location-card` with score, `ui/status-badge`, *Why it matches* reasons, the no-photo frame.
- [x] Loading: `ui/loading-state`. Error: `ui/error-state` with *Try again*. Empty: `ui/empty-state` with *Ask VFDA for suggestions* (same mail link as before).

## SC-15 Describe a scene (`/locations/match`)

States: 01 Describe empty, 02 Describe sample, 03 Extracting, 04 Confirm criteria, 05 Network retry, 06 Fallback confirmation, 07 No understood attributes, 08 Edited criteria.

- [x] Description in `ui/text-area` with the length counter, *Analyse description* busy while extracting. The too-short message sits under the field.
- [x] *What the system understood* panel: greyed line before analysis (01, 02), seven grey lines while extracting (03), chips, month and *Find matching locations* (04).
- [x] 05 Network retry: only when the call fails, which now means Gemini **and** the rule-based extractor both failed (X-10). Title, text, *Try again*, and the description is kept. *Search by filters* is always in the page header.
- [x] 06 Fallback confirmation: the info notice `match.fallback.*` and the line *Extractor: rules* (X-10: Gemini failure → rule-based extractor, with a notice).
- [x] 07 No understood attributes: `ui/empty-state` with *Search by filters*; *Find* is off while no criterion is left.
- [x] 08 Edited criteria: each chip has a remove button (*Remove attribute: …*). The search uses only the chips still shown (SR-092; `withoutChips` in `match-view.js`, test `tests/unit/scene-match-edit.test.js`).
- [x] Rejected values and mapped synonyms stay as notices (SR-093); the synonym notice is announced.
- [ ] Not built: changing a chip to another catalogue value (SC-15 interaction 3) and *Change* in the mapping warning (interaction 5). They need a catalogue list in the page, which the extract API does not send; only removing is built. Deferred as remaining M3 work, API unchanged (Nguyễn Trần Nam, 22/12/2026; build-log §3 row 93).

## SC-16 Location detail (`/locations/[slug]`)

States: Default, Loading, Error, NotFound, Member, Pending, Denied, Contact fetch error, photo error, with or without coordinates, season data states.

- [x] `ui/breadcrumb` (suggestions › province › name), serif title with the Vietnamese name, scene-type chips, `ui/status-badge`, *I'm interested in this location* (`ui/button`, `ui/select`).
- [x] Photos: approved photos with source and usage right. Photo error: the *No approved photo yet* frame, the caption stays. No photo: `ui/image-gallery` empty state.
- [x] Logistics and Seasons and permits as `ui/metadata-card`; *no data yet* stays visible in italics (BR-003, SR-113).
- [x] Contact as `ui/contact-gate`: Guest (log in, keeps `next=`; sign up), Member (the contact list), Pending, Denied, and **Contact fetch error** (new: a failed read other than *access denied* no longer breaks the page; the rest of the page shows and *Try again* reloads it).
- [x] Map in a large panel; without coordinates, an info notice in place of the map. Nearby locations list.
- [x] `error.js` (Error, *Try again* and back to SC-14), `not-found.js` (NotFound, the answer stays HTTP 404).
- [ ] Loading of the route: a `loading.js` was tried and removed, because a streamed page answers HTTP 200 even when the location is not found. Removal approved by Nguyễn Trần Nam (build-log §3 row 94). The page is rendered on the server in one go, so there is no visible loading step; `ui/loading-state` is used on SC-14 and SC-15.
- [ ] Not in the visual tests (no seed data reaches them offline): Pending and Denied contact, Contact fetch error, no coordinates (every seed location has coordinates), Error of the route.

## Result

Built 22/12/2026 on branch `integration/ui-batch1`.

- `npm test`: 1391 tests, 1388 pass, 0 fail, 3 skipped (3 new tests in `tests/unit/scene-match-edit.test.js`). `check:i18n`: complete. `check:ui`: OK, baseline lowered to U1 348, U2 767, U3 0, U4 1, U5 193 (from 484, 868, 0, 1, 203).
- `tests/visual/locations.spec.js`: 10 tests × 4 widths, 67 images `loc-*.png` (*Filters open* at 360, 390 and 768 only), no horizontal overflow. The map region is masked (OpenStreetMap tiles come from the network). `ui-kit.spec.js` still passes (24) after the LocationCard change.
- Open: build-log §3 row 91.
