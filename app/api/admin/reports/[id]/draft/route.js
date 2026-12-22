import { draftReport } from '../../../../../../lib/db/reports.js';
import { m10Route } from '../../../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';

/** POST /api/admin/reports/:id/draft — Draft commentary (R7): { narrative_vi, narrative_en, method, unreferenced }. */
export const POST = m10Route(async (_req, params, session) => {
  const out = await draftReport(session, params.id, { env: process.env });
  return Response.json({ narrative_vi: out.narrative_vi, narrative_en: out.narrative_en, method: out.method, unreferenced: out.unreferenced });
}, { roles: ['vfda_staff', 'admin'], prefix: 'reports' });
