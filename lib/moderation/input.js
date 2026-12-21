// M10 moderation input rules (specs/010-m10-backoffice, T024).
// FR-001: the queue filter. FR-002: the decision. BR-002: hiding needs a reason of 10–1000 characters, trimmed.

export const DECISIONS = ['approved', 'hidden'];
export const QUEUE_TYPES = ['org_profile', 'location_image'];
export const REASON_MIN = 10;
export const REASON_MAX = 1000;

/** @returns {{ ok: boolean, errors: Record<string,string>, value: { decision: string, reason: string|null } | null }} */
export function validateDecision(body = {}) {
  const errors = {};
  const decision = body?.decision;
  if (typeof decision !== 'string' || !DECISIONS.includes(decision)) errors.decision = 'moderation.error.decision';
  const raw = body?.reason;
  const reason = typeof raw === 'string' ? raw.trim() : '';
  if (decision === 'hidden' && (reason.length < REASON_MIN || reason.length > REASON_MAX)) errors.reason = 'moderation.error.reason';
  if (Object.keys(errors).length) return { ok: false, errors, value: null };
  return { ok: true, errors: {}, value: { decision, reason: decision === 'hidden' ? reason : (reason || null) } };
}

/** The queue filter: none, org_profile or location_image (showcase is phase 2 and not offered). */
export function validateQueueType(type) {
  if (type === undefined || type === null || type === '') return { ok: true, value: null };
  if (QUEUE_TYPES.includes(type)) return { ok: true, value: type };
  return { ok: false, error: 'moderation.error.type' };
}
