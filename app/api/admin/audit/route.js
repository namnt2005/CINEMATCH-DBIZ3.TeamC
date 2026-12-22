import { searchAudit } from '../../../../lib/db/audit-log.js';
import { m10Route, searchOf } from '../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';

/** GET /api/admin/audit?admin_id=&action=&from=&to=&page= — SC-41 search, admin only, newest first, 50 per page (FR-009, SR-413). */
export const GET = m10Route(async (req, _params, session) => Response.json(await searchAudit(session, searchOf(req))),
  { roles: ['admin'], prefix: 'audit' });
