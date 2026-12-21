import { getItem } from '../../../../../lib/db/moderation.js';
import { moderationRoute } from '../../../../../lib/api/moderation.js';
import { ModerationError, UUID_RE } from '../../../../../lib/moderation/errors.js';

export const dynamic = 'force-dynamic';

/** GET /api/admin/moderation/:id — SC-38 compare of the public and the submitted version, or the photo (FR-001, D1, D4). */
export const GET = moderationRoute(async (_req, params, session) => {
  if (!UUID_RE.test(String(params.id || ''))) throw new ModerationError('NOT_FOUND');
  return Response.json(await getItem(session, params.id));
});
