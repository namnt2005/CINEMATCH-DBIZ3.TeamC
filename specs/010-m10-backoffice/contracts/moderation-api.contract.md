# Contract: moderation (SC-38) and the partner profile save (M4, D1)

Feature: `010-m10-backoffice` · [research.md](../research.md) R1–R4 · FR-001, FR-002, FR-008 · BR-001, BR-002, BR-005 · D1, D2, D4

**All admin routes**:
- `vfda_staff` or `admin`; 401 when signed out, 403 for other roles;
- `force-dynamic`;
- error bodies `{ error, message, fields? }` through `lib/api/checks.js`.

| Route | Who | Body | Answer |
|---|---|---|---|
| `GET /api/admin/moderation?type=` | staff, admin | `type` = `org_profile` \| `location_image` (optional) | **200** — see *Queue response* below; 422 for another type (`showcase` is not offered) |
| `GET /api/admin/moderation/:id` | staff, admin | | **200** — see *Item response* below; 404 unknown or malformed id |
| `POST /api/admin/moderation/:id/decision` | staff, admin | `{ decision: "approved" \| "hidden", reason? }` | `app_decide_moderation`. **200** `{ content_id, content_status, audit_log_id }`; 422 `fields.reason` = `moderation.error.reason` without a 10–1000 character reason for `hidden`; 409 `NOT_PENDING` when already decided; then, for `hidden`, `notify({ recipientId: submitted_by, eventType: 'moderation.hidden', payload: { organisation \| image, reason } })` |
| `PATCH /api/partners/me` (M4, changed) | the partner user | profile fields | private-layer fields saved at once; public and member-layer fields → the organisation's pending item. **200** `{ pending: true, content_id, private_saved: boolean }` |

**Queue response** of `GET /api/admin/moderation`:

```text
{ pending, items: [{ content_id, content_type, target_name, submitted_by_name, submitted_at, resubmitted }],
  last_decision_at }
```

The queue is oldest first, pending only.

**Item response** of `GET /api/admin/moderation/:id`:

```text
{ content_id, content_type, target_name, submitted_by_name, submitted_at, resubmitted,
  last_approved_at, compare: [{ field, public_value, submitted_value, changed }],
  image: { url, image_source, usage_right }? }
```

**Guarantees tested**:
- **US-1 Sc1 / BR-001**: Mekong Frame Co.'s partner edits its description, and:
  - the pending item holds the new text;
  - `getProfile` and the directory still show the old text;
  - the private layer (rate card) is saved at once;
  - a second save updates the same item (one pending item per organisation, *Updated after submission*).
- **US-1 Sc2 / BR-002**:
  - *Hide* without a reason, or with fewer than 10 characters, is refused and the item stays pending;
  - with a reason → `hidden`, and the author gets `moderation.hidden` with the reason.
- **US-1 Sc3**: *Approve* → the profile tables carry the snapshot, `content_status = approved`, `decided_by`, `decided_at`, and **one** audit record `content.approve` with the staff member, the item and the time — written by the trigger (D2).
- **D4**: approving a pending photo → `location_image.status = approved` and the public reads it; hiding → `hidden` and the public does not.
- **BR-005**: with the audit insert made to fail (test trigger), the decision is rolled back (item still `pending`, profile unchanged) on SQLite and on PGlite.
- **Access**: a member or partner gets 403; the routes are `force-dynamic`.
