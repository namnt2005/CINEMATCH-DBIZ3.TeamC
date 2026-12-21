// M10 SC-38 view rules (specs/010-m10-backoffice, T026). FR-001: the queue of pending content, oldest first (spec §9).
// SR-385: an item saved again before review is marked "Updated after submission".

const time = (value) => (value ? new Date(value).getTime() : 0);

export function resubmissionsOf(item) {
  const content = typeof item?.submitted_content === 'string' ? safeParse(item.submitted_content) : item?.submitted_content;
  return Number(content?.resubmissions ?? 0) || 0;
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

/** Pending items only, oldest first, optionally of one type; each with `resubmitted` and its label key. */
export function orderQueue(items = [], { type = null } = {}) {
  return items
    .filter(i => i.content_status === 'pending' && (!type || i.content_type === type))
    .sort((a, b) => time(a.submitted_at) - time(b.submitted_at) || String(a.content_id).localeCompare(String(b.content_id)))
    .map(i => {
      const resubmitted = resubmissionsOf(i) > 0;
      return { ...i, resubmitted, label_key: resubmitted ? 'moderation.updated_after_submission' : null };
    });
}

/** SC-38 #9: when the same organisation was last approved, or null. */
export function lastApprovedAt(items = [], organisationId) {
  let best = null;
  for (const i of items) {
    if (i.content_status !== 'approved' || !organisationId || i.organisation_id !== organisationId || !i.decided_at) continue;
    if (!best || time(i.decided_at) > time(best)) best = i.decided_at;
  }
  return best;
}

/** The latest decision time over all items, or null. */
export function lastDecisionAt(items = []) {
  let best = null;
  for (const i of items) if (i.decided_at && (!best || time(i.decided_at) > time(best))) best = i.decided_at;
  return best;
}

/** SC-38 empty state: null while anything waits; otherwise the key and the date of the last decision. */
export function emptyState(items = []) {
  if (items.some(i => i.content_status === 'pending')) return null;
  return { key: 'moderation.empty', last_decision_at: lastDecisionAt(items) };
}
