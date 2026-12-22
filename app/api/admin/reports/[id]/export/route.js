import { exportReport } from '../../../../../../lib/db/reports.js';
import { m10Route } from '../../../../../../lib/api/m10.js';

export const dynamic = 'force-dynamic';

/** POST /api/admin/reports/:id/export — 409 REREAD_REQUIRED, 422 narratives or references, 200 { url, expires_in, file_name, exported_at }. */
export const POST = m10Route(async (_req, params, session) => Response.json(await exportReport(session, params.id)),
  { roles: ['vfda_staff', 'admin'], prefix: 'reports' });
