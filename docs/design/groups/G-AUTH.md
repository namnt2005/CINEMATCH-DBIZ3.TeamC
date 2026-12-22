# G-AUTH — checklist (E3 batch 1)

Group G-AUTH of `docs/design/integration-plan.md` §3: SC-04 to SC-09. Written 22/12/2026, before the build.

Sources:
- `docs/design/integration-plan.md` §3 (the *States to build* column) and §6 decisions;
- `docs/design/figma/index.md`, and the images `SC-04-1440.png`, `SC-04-390.png`, `SC-05-1440.png`;
- `docs/screens/screen-spec-SC-04.md` to `SC-09.md`.

Every frame for SC-04 to SC-09 is listed in `figma/index.md`, so no frame is missing. Only the three images above are exported. The other frames (SC-06 to SC-09, the 768 and 360 frames) were not opened, because the Figma MCP allowance is used up. Those screens are built from the Screen Spec, the tokens, and the pattern of SC-04/05.

## Shared to the group

- [x] **X-15**: `Button size="compact"` (36 px high, `--control-height-compact`), used only inside a table row. The first use is the *Open* button in the SC-38 queue table. It is also shown in `/dev/ui`.
- [x] **X-18**: `--radius-card` is 8. A large panel (`Panel padding="large"`) and the dialog use `--radius-panel` (16).
- [x] Old `components/auth/styles.js` (raw colours) is replaced by `components/auth/auth.module.css` with tokens only.
- [x] Fields use `ui/text-field`, `ui/select` and `ui/checkbox`. Buttons use `ui/button`, messages use `ui/notice`, and the tabs use `ui/tabs` (links).
- [x] Field names are unchanged (`full_name`, `email`, `password`, `org_name`, `country`, `crew_role`, `website`, `terms_accepted`, `new_password`, `repeat_password`). `next=` is kept on every link between the sign-up and log-in tabs.
- [x] No password is handled in the page: it goes to the API only, as before (SR-021, BR-004).
- [x] Every word is in `lib/i18n` (vi + en). Focus is visible on every control. There is no horizontal overflow at 360 px.

## SC-04 Sign up (`/signup`)

States: Default, Validation, Submitting, Success, Verification link expired.

- [x] Hero: eyebrow, serif title (`auth.value.title`), lead. The landscape picture `public/brand/brand-landscape-illustration.png` is decorative only.
- [x] Left column: three numbered points (`auth.value.*`). Right column: the form in a large panel with Sign up / Log in tabs. Below 768 px the order is hero → form → points.
- [x] Validation: the message under each field (`aria-describedby`, `role="alert"`). *Email taken* sits under the e-mail field with a *Log in* link that keeps `next=`.
- [x] Submitting: the button is busy with *Creating…*, and the fieldset is disabled.
- [x] Success: *Check your inbox* and Resend, locked for 60 s.
- [x] *Verification link expired* is shown on `/login?error=link_expired` (SC-05).

## SC-05 Log in (`/login`, keeps `next=`)

States: Default, Email format error, Submitting, Error.

- [x] Same layout as SC-04 with the Log in tab.
- [x] Email format error is shown under the field after it is left.
- [x] Error: **one** message for a wrong password and an unknown e-mail (`auth.error.INVALID_CREDENTIALS`). The other codes stay as before.
- [x] `?error=link_expired`: danger notice, e-mail field and *Resend email*.

## SC-06 Forgot password (`/forgot-password`)

States: Default, Sending, Sent, Retry.

- [x] Form panel and an aside: *What happens next* (sage) and *No longer have access* (paper).
- [x] Sending: the button is busy. Sent: neutral confirmation (SR-211) and Resend locked for 60 s. Retry: danger notice `forgot.error.send`, and the button can be pressed again.

## SC-07 Reset password (`/reset-password`)

States: Default, Password too short, Passwords do not match, Saving, Success, Link expired.

- [x] One large panel. The two errors appear under their fields. *matches* is shown with a check icon, not colour alone.
- [x] Link expired: danger notice, text, and *Send a new link* (keeps `?email=`).
- [x] Success: status panel with *Continue*.

## SC-08 My account (`/account`)

States: Default, Edited (Save enabled), Saving, Saved, Save failed, Deactivation confirmation.

- [x] Page header, then panels: Profile and organisation (`ui/form-row`), Sign-in, Language (`ui/language-switch`), Documents (`ui/data-table`), Notifications, Delete.
- [x] Saved: success notice. Save failed: danger notice, and the typed values are kept.
- [x] Delete: type `DELETE` exactly, which enables the button. The button opens `ui/dialog` (danger), and only *Confirm* in the dialog calls the API.
- [x] Loading: `app/account/loading.js` (grey lines) while the server reads the account.
- [x] Offline (no Supabase) the page shows only `auth.error.AUTH_UNAVAILABLE`. The visual test records that state; the form states need Supabase (Tester).

## SC-09 Notifications (`/notifications`, `?filter=unread`)

States: Default, Loading, All empty, Unread empty, Retry.

- [x] Page header with the unread count (badge) and *Mark all as read*. The All / Unread tabs are links that keep `?filter=unread`.
- [x] Loading: `app/notifications/loading.js`, six grey lines. *Show older* is busy while loading.
- [x] All empty / Unread empty: `ui/empty-state`. Retry: `ui/error-state` with *Retry*.
- [x] Unread rows: sage background, a dot, and hidden text *Unread* (not colour alone).

## Checks

- [x] `tests/visual/auth.spec.js`: `/signup`, `/login`, `/login?error=link_expired`, `/forgot-password`, `/reset-password` (offline = link expired), `/account` (offline), `/notifications` and `?filter=unread` (signed in as `vfda_staff` on port 3101), at 360, 390, 768 and 1440; no horizontal overflow.
- [x] `npm test`, `npm run check:i18n`, `npm run check:ui` (the baseline only goes down).

## Result (22/12/2026)

- Built as above. `tests/visual/auth.spec.js` has 10 tests × 4 widths, all green; it records 48 reference images (12 views × 4 widths) (`auth-*.png`).
- Found while building: the country list (SC-04, SC-08) was named with `Intl.DisplayNames` during the server render. Node and the browser name some regions differently, so hydration failed, and the Next dev overlay showed *1 error*. The list is now built after mount (`useCountryOptions` in `components/auth/fields.js`), with no change to the values sent.
- X-15 and X-18 changed 7 older reference images: `dev-ui` at all four widths, and `sc38-*` at 768. The other screens changed only their corner radius, which stays inside the 1 % threshold.
- `components/auth/styles.js` (raw colours) is no longer imported. It is kept until its deletion is approved.
