# G-PUB — checklist (E3 batch 1)

Group G-PUB of `docs/design/integration-plan.md` §3: SC-01, SC-02, SC-03, SC-48, SC-30, SC-31, SC-42, SC-43 and `/legal/nda`. Written 22/12/2026, before the build.

Sources:
- `docs/design/integration-plan.md` §3 (the *States to build* column) and §6 decisions X-01, X-02, X-07, X-16, X-18;
- `docs/design/figma/index.md`, and the images `SC-01-1440.png`, `SC-01-390.png`, `SC-02-390.png`, `SC-03-1440.png`;
- `docs/screens/screen-spec-SC-01.md`, `-02`, `-03`, `-30`, `-31`, `-42`, `-43`, `-48`.

Every screen of the group has frames in `figma/index.md`. Only the four images above are exported; the other frames were not opened (the Figma MCP allowance is used up), so those screens are built from the Screen Spec, the tokens and the pattern of the exported frames. `/legal/nda` has no frame and follows SC-42 (X-07).

## Shared to the group

- [x] Only `app/components/ui/`, CSS Modules and tokens; no colour, font, padding or border in an inline style (check:ui U1, U2, U5 at 0 for every file of the group). The SC-02 progress bar keeps an inline `width` only.
- [x] New `ui/choice-chip` (radio or checkbox drawn as a chip, a real `<input>` under it, focus ring on `:focus-within`) for the SC-02 answers and the SC-03 language and flag answers.
- [x] Field names, routes and query parameters are unchanged (`next=`, `segment=`, `topic=`, `version=`, `#finding-n`).
- [x] Every word is in `lib/i18n` (vi + en); no new key was needed. Focus is visible on every control. There is no horizontal overflow at 360 px (`open()` of `tests/visual/admin-helpers.js` checks it).
- [x] No logic changed: the router, the word counter, the save flow and the legal text come from `lib/` as before.

## SC-01 Landing (`/`)

States: Default (live/soon from the data, see X-01).

- [x] Hero with eyebrow, serif headline and lead on the landscape (X-02: CINEMATCH logo in the header and the landscape are allowed; no VFDA name or logo, test *no VFDA name or logo on the landing page*).
- [x] Four items with `ui/uncertainty-item`, journey with `ui/journey-step`; under 768 px the actions are full width (X-16).
- [x] The page reads `LANDING` of `app/landing-content.js`; an item with `href` is a link, one without is *Coming soon*.
- [ ] **X-01 not applied**: showing all four items and *Quick content check* as live links needs a change to `LANDING` **and** to the old test `SR-012 / D2` in `tests/unit/landing-page.test.js`, which asserts that only `/locations/match` is live. Old tests may not be changed without approval, so the data still marks items 01, 03, 04 and the quick check as *soon*. The page code is ready: it is a data change once the test change is approved.

## SC-02 Router (`/start`)

States: Default; results A / B / C; no rule matches.

- [x] Questions with `ui/choice-chip`, *Edit* as a text button, the progress bar, *See the result* in a large panel beside the questions (one column under 1024 px).
- [x] Result: segment letter and name, the reason, Needed / Not needed list, create-project and *other segments* actions.
- [x] Segment C keeps the *Not legal advice* caveat (`router.caveat`, `Notice role="note"`).
- [x] No rule matches: the three segment cards to choose directly.

## SC-03 Pre-check (`/pre-check`)

States: Default, Empty, Ready, Checking, Over limit, Error.

- [x] `ui/text-area` with the word counter (20–200 words), the hint line `#precheck-min-words` under the submit button, and the over-limit error.
- [x] Language and flag answers with `ui/choice-chip`, consent with `ui/checkbox`, suggestions with `ui/chip`.
- [x] Checking: the button reads *Checking… (about 10–20 seconds)* with `aria-busy`, and *Cancel* appears.
- [x] Error: a danger notice.
- [x] No BR-003 word (approved, accepted, legally compliant, safe) in any text of SC-03 or SC-48.

## SC-48 Result (`/pre-check/r/[id]`)

States: Default (with findings), No findings (with the keyword-mode limit line), Check unavailable, Session expired, Save requires access.

- [x] Run details, the keyword-mode line and its limit sentence (`keywordLimitKey`) in one warning notice.
- [x] Attention scale (Low / Medium / High) with the current level marked by `aria-current` and a navy border, not by colour only.
- [x] Submitted text with numbered highlights linked to `#finding-n`; finding cards (`finding-card.js`, shared with `/projects/[id]/content`) with the severity in words and in the border colour.
- [x] No findings: `ui/empty-state` plus the result line.
- [x] Check unavailable (`could_not_check`): danger notice. Not in the visual tests: it needs both the model and the keyword fallback to fail.
- [x] Session expired: the result opened without this browser's copy shows *the text is not kept* (`precheck.text_not_kept`, existing key; no `precheck.result.session_expired` key was added).
- [x] Save requires access: a guest gets *Log in to save* with `next=` back to the result; a member without a project gets `precheck.save.none`.
- [x] Not found: danger notice and *Edit summary and re-check*.

## SC-30 Requirements library (`/requirements`)

States: Default.

- [x] Topic and segment filters as `ui/chip` toggle buttons (`aria-pressed`), the choice kept in the URL (`topic=`, `segment=`).
- [x] Rule cards with severity and Sample badges, code, topic, citation and version; empty filter result with `ui/empty-state`; load error with `ui/error-state` and Retry.
- [x] Call to action to `/pre-check` and the disclaimer.

## SC-31 Requirement detail (`/requirements/[slug]`)

States: Default; Retired; not found.

- [x] `ui/breadcrumb`, `ui/page-header` with the badges, both languages in two panels, citation panel, actions, related rules.
- [x] Retired: info notice with the date and version; no *Check content* action.
- [x] Not found or load error: notice and *Back to the library*.

## SC-42 Privacy policy, SC-43 Terms of use (`/privacy`, `/terms`)

States: Vietnamese version, Guest, Accepted earlier version, Version unavailable.

- [x] Serif title, draft notice, version and date, language switch (`ui/language-switch` with the language names).
- [x] Table of contents in a sand panel (sticky from 1024 px), numbered sections, the reader's record section with a navy border.
- [x] Guest: *Sign up* link; signed in: the accepted version, or *accepted an earlier version* with a link to it.
- [x] Version unavailable (`?version=` not found): danger notice.

## `/legal/nda` (no frame, X-07: follows SC-42)

- [x] Same title style, the draft notice with the version, the text in a large panel.

## Result

Built 22/12/2026 on branch `integration/ui-batch1`.

- `npm test`: 1388 tests, 1385 pass, 0 fail, 3 skipped. `check:i18n`: complete. `check:ui`: OK, baseline lowered to U1 484, U2 868, U3 0, U4 1, U5 203 (from 581, 1082, 0, 1, 221).
- `tests/visual/public.spec.js`: 13 tests × 4 widths, 92 images `pub-*.png`, no horizontal overflow at any width. Re-recorded in `ui-kit.spec.js`: `landing` (4, SC-01 rebuilt), `menu-open` 360/390 (the SC-42 page shows under the open menu) and `footer` 768 (1 px lower, the SC-42 page is a different height; same content).
- Not captured: SC-48 *Check unavailable* (needs the model and the keyword fallback to fail); SC-42/43 *Accepted earlier version* (the offline mock user has no older consent; `pub-sc42-signed-in` shows the signed-in record).
- Open: X-01 (see SC-01 above, build-log §3 row 90).
