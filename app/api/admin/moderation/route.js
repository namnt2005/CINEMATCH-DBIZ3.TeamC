import { listQueue } from '../../../../lib/db/moderation.js';
import { moderationRoute } from '../../../../lib/api/moderation.js';

export const dynamic = 'force-dynamic';

/** GET /api/admin/moderation?type= — SC-38 queue: pending only, oldest first (FR-001, spec §9). */
export const GET = moderationRoute(async (req, _params, session) => {
  const type = new URL(req.url).searchParams.get('type');
  return Response.json(await listQueue(session, { type }));
});
