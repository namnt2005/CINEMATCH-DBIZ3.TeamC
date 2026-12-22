import { markReread } from '../../../../../../lib/db/reports.js';
import { m10Route } from '../../../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';

/** POST /api/admin/reports/:id/reread — I have reread this report: reread_by = me (BR-004). */
export const POST = m10Route(async (_req, params, session) => {
  const report = await markReread(session, params.id);
  return Response.json({ reread_by_name: report.reread_by_name, reread_at: report.reread_at, status: report.status });
}, { roles: ['vfda_staff', 'admin'], prefix: 'reports' });
