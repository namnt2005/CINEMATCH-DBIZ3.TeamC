import { getDemand } from '../../../../lib/db/demand.js';
import { m10Route, searchOf } from '../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';

/** GET /api/admin/demand?granularity=&start= — SC-39 demand index, vfda_staff and admin (FR-003..FR-005, BR-003, Q1). */
export const GET = m10Route(async (req, _params, session) => {
  const { granularity, start } = searchOf(req);
  return Response.json(await getDemand(session, { granularity, start }));
}, { roles: ['vfda_staff', 'admin'], prefix: 'demand' });
