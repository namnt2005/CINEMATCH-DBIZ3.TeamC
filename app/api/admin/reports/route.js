import { findReport, createReport } from '../../../../lib/db/reports.js';
import { m10Route, searchOf, bodyOf } from '../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';
const STAFF = { roles: ['vfda_staff', 'admin'], prefix: 'reports' };

/** GET /api/admin/reports?start= — the quarter's report, or { exists: false } (R6). */
export const GET = m10Route(async (req, _p, session) => Response.json(await findReport(session, { start: searchOf(req).start })), STAFF);

/** POST /api/admin/reports { start } — creates the quarter's report with its frozen index (201) or returns the existing one (200); 409 NO_DATA. */
export const POST = m10Route(async (req, _p, session) => {
  const { start } = await bodyOf(req);
  const report = await createReport(session, { start });
  return Response.json({ report_id: report.report_id, status: report.status }, { status: report.created ? 201 : 200 });
}, STAFF);
