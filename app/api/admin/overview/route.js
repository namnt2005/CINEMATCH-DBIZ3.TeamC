import { getOverview } from '../../../../lib/db/overview.js';
import { m10Route } from '../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/overview — SC-34 tiles, demand summary, report status and latest actions (research R10).
 * vfda_staff, vfda_legal and admin (SR-371); vfda_legal gets no demand and no report key (FR-004, OQ 11).
 */
export const GET = m10Route(async (_req, _params, session) => Response.json(await getOverview(session)),
  { roles: ['vfda_staff', 'vfda_legal', 'admin'], prefix: 'adminhome' });
