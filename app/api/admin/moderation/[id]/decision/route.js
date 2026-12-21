import { getItem, decide } from '../../../../../../lib/db/moderation.js';
import { notify } from '../../../../../../lib/db/notifications.js';
import { moderationRoute } from '../../../../../../lib/api/moderation.js';
import { readBody } from '../../../../../../lib/api/projects.js';
import { ModerationError, UUID_RE } from '../../../../../../lib/moderation/errors.js';
import { validateDecision } from '../../../../../../lib/moderation/input.js';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/moderation/:id/decision — FR-002: approve, or hide with a reason of 10–1000 characters (BR-002).
 * The audit record is written by the database trigger in the same transaction (D2, BR-005). After a hide the author
 * (submitted_by) is told why, as the System actor (research R3).
 */
export const POST = moderationRoute(async (req, params, session) => {
  if (!UUID_RE.test(String(params.id || ''))) throw new ModerationError('NOT_FOUND');
  const body = await readBody(req);
  const check = validateDecision(body);
  if (!check.ok) throw new ModerationError('VALIDATION_ERROR', check.errors);
  const item = await getItem(session, params.id);
  const out = await decide(session, params.id, check.value);
  if (out.content_status === 'hidden' && item.submitted_by) {
    const target = item.content_type === 'org_profile' ? { organisation: item.target_name } : { image: item.target_name };
    await notify({ recipientId: item.submitted_by, eventType: 'moderation.hidden', payload: { ...target, reason: check.value.reason } });
  }
  return Response.json({ content_id: out.content_id, content_status: out.content_status, audit_log_id: out.audit_log_id });
});
