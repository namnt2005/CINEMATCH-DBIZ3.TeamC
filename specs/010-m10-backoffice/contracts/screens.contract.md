# Contract: screens (SC-34, SC-38, SC-39, SC-40, SC-41)

Feature: `010-m10-backoffice` · Screen Specs `docs/screens/screen-spec-SC-34.md`, `-SC-38.md` … `-SC-41.md` · [research.md](../research.md) R1–R12

Rules for every screen:
- text from `lib/i18n` (vi / en); states always as text;
- no banned M2 word;
- a shared admin menu (#2) with pending counts, hiding what the role cannot open;
- the header link *Admin* for `vfda_staff`, `vfda_legal`, `admin`;
- other roles get the not-authorised page (SR-371).

## SC-34 `/admin` (staff, legal, admin)

- **Tiles #4–#7**: moderation (count + oldest), verification, locations awaiting contact, draft rules (link for `vfda_legal` / admin only).
- **#8 latest actions**: admin only, read-only; **#9** *Open audit log* for admin.
- **#10 demand summary**: I1 total, I2 countries, I5 confirmed, with *Not enough data* under 5.
- **#11 report status** of the current quarter, with *Prepare Q{n} {year} report* → SC-40.
- **States**: each tile loads and fails on its own (*Count unavailable — retry*).

## SC-38 `/admin/moderation` (staff, admin)

- **#3–#6**: pending count; type chips (All / org_profile / location_image); queue oldest first; *Updated after submission*.
- **#7–#9**: item header, the public and the submitted versions side by side with changed fields marked, or the photo with source and usage right; date of the last approval.
- **#10–#13**: reason (10–1000, with a counter); *Approve*; *Hide with reason*; audit note.
- **Success strips**: *Approved — public within one minute*, *Hidden — the reason was sent to {name}*; then the next item opens.
- **Error**: *A reason is required to hide content*, *Decision not saved — nothing changed*.
- **Empty**: *Nothing waiting for review* with the last decision date.

## SC-39 `/admin/demand` (staff, admin)

- **#3–#6**: title with the period; Month / Quarter / Year; period picker (no future); Charts / Data table.
- **#7–#12** the six indicators, each with **#13** *n = …*:
  - I4 and I6 read *Post-launch — no data source yet*;
  - under 5 records: *Not enough data*.
- **#14** *Prepare quarterly report* in Quarter view only, disabled without data; **#15** source note with the computation time.
- **Loading**: *Computing indicators for {period}…*. **Error**: *The indicators could not be computed — try again*, with no partial figures.

## SC-40 `/admin/reports?start=` (staff, admin)

- **#4**: steps Figures → Commentary → Reread → Export.
- **#5**: *Draft commentary* (*Draft commentary again* asks first).
- **#6–#7**: VI and EN editors with autosave.
- **#8**: reference chips I1–I6 and the list of unreferenced numbers.
- **#9**: model draft notice with the time.
- **#10**: figures used.
- **#11**: *I have reread this report* (records me and the time; SC-40's dropdown replaced, research Open question 1).
- **#12–#13**: *Export PDF*, disabled with *A staff member must reread the report first*.
- **Success**: *Report exported — VFDA_Q3-2026_demand-index.pdf* with the download link.
- **Edge cases**: *Draft unavailable — write it by hand*; *No figures for this period — the report cannot be drafted*.

## SC-41 `/admin/audit` (admin)

- **Filters**: person (searchable list), action (codes in the log), From and To (dd/mm/yyyy), *Search*, *Clear filters*.
- **Table**: time, person (name and role, or *Former member*), action, target (link by prefix or plain text), record id. Newest first, 50 per page, no edit or delete control.
- **Empty**: *No admin actions match these filters*.
- **Error**: *The start date must be on or before the end date* / *The log could not be searched — try again*.
