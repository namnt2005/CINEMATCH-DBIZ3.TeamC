import { getReport, saveReport } from '../../../../../lib/db/reports.js';
import { m10Route, bodyOf } from '../../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';
const STAFF = { roles: ['vfda_staff', 'admin'], prefix: 'reports' };

/** GET /api/admin/reports/:id — SC-40 report. */
export const GET = m10Route(async (_req, params, session) => Response.json(await getReport(session, params.id)), STAFF);

/** PATCH /api/admin/reports/:id { narrative_vi?, narrative_en? } — autosave; an edit clears the reread (OQ 6). */
export const PATCH = m10Route(async (req, params, session) => {
  const body = await bodyOf(req);
  const report = await saveReport(session, params.id, { narrative_vi: body.narrative_vi, narrative_en: body.narrative_en });
  return Response.json({ report_id: report.report_id, status: report.status, reread_by: report.reread_by, unreferenced: report.unreferenced });
}, STAFF);
