# Contract: audit log search (SC-41) and overview (SC-34)

Feature: `010-m10-backoffice` · [research.md](../research.md) R4, R9, R10 · FR-008, FR-009 · BR-005 · D2

| Route | Who | Query | Answer |
|---|---|---|---|
| `GET /api/admin/audit` | `admin` only (403 for staff and legal) | `admin_id?`, `action?`, `from?`, `to?` (YYYY-MM-DD), `page?` (≥ 1) | **200** — see *Audit response* below; 422 `audit.error.dates` when `from` > `to` or `to` is after today |
| `GET /api/admin/overview` | `vfda_staff`, `vfda_legal`, `admin` | | **200** — see *Overview response* below |

**Audit response**:

```text
{ entries: [{ audit_log_id, logged_at, admin_id, admin_name, admin_role, former_member, action, target_id, target_href }],
  page, pages, total, people: [{ user_id, name, role }], actions: [code] }
```

Entries are newest first, 50 per page.

**Overview response**:

```text
{ role, tiles: [{ key, count, oldest?, href }], demand: { period, i1_total, i2_countries, i5_confirmed, statuses },
  report: { period, status }, latest_actions: [ … ] (admin only) }
```

Tiles the role cannot open are left out.

**Guarantees tested**:
- **US-4 Sc1**: publishing *Tràng An* on SC-35 still writes one `location.publish` record (existing; re-checked by the M10 audit test).
- **US-4 Sc2 / BR-005**:
  - an `UPDATE` or `DELETE` of an audit record is refused on SQLite and on PostgreSQL;
  - on PGlite it is refused also as an admin user and as the table owner;
  - online, `npm run test:rls` checks that a member has no grant.
- **US-4 Sc3**: the filter *Nguyễn Thị Thu Hà* (`515529a9…`) + September 2026 lists only her September records (3 in the seed), newest first; a deactivated author shows *Former member*.
- **SR-413**: staff and legal get 403 on the search; the overview's `latest_actions` is empty for them.
- **SR-372**: overview counts equal the owning modules' own counts on the seed (moderation pending 2, verification pending, locations awaiting contact, draft rules).
