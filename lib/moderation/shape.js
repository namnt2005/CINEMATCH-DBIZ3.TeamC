// Shapes shared by both sources of lib/db/moderation.js (SC-38, contracts/moderation-api.contract.md).
import { changedFields, PUBLIC_FIELDS } from './snapshot.js';
import { orderQueue, lastApprovedAt, lastDecisionAt, resubmissionsOf } from './view.js';

export const parseJson = (value, fallback = null) => {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
};

export const isStaffSession = (session) => ['vfda_staff', 'admin'].includes(session?.role) && Boolean(session?.isAuthenticated && session?.userId);

/** The live public and member-layer values of an organisation, for the compare (SC-38 #8). */
export function liveProfile(org, member) {
  const live = {};
  const lists = ['service_groups', 'provinces', 'portfolio', 'working_languages'];
  for (const field of PUBLIC_FIELDS) {
    const source = ['capability_desc_vi', 'capability_desc_en', 'portfolio', 'working_languages'].includes(field) ? member : org;
    const value = source ? source[field] : null;
    live[field] = lists.includes(field) ? parseJson(value, value ?? null) : (value ?? null);
  }
  if (live.founded_year !== null && live.founded_year !== undefined) live.founded_year = Number(live.founded_year);
  if (live.hq_province !== null && live.hq_province !== undefined) live.hq_province = Number(live.hq_province);
  return live;
}

/**
 * The queue answer: pending items oldest first, with their names.
 * @param {object[]} rows every moderation_item row (submitted_content parsed or not)
 * @param {{ type: string|null, names: (row) => { target_name: string|null, submitted_by_name: string|null } }} options
 */
export function queueAnswer(rows, { type = null, names }) {
  const all = rows.map(r => ({ ...r, submitted_content: parseJson(r.submitted_content) }));
  const items = orderQueue(all, { type }).map(r => ({
    content_id: r.content_id,
    content_type: r.content_type,
    organisation_id: r.organisation_id || null,
    location_image_id: r.location_image_id || null,
    ...names(r),
    submitted_at: r.submitted_at,
    resubmitted: r.resubmitted,
    label_key: r.label_key
  }));
  return { pending: all.filter(r => r.content_status === 'pending').length, items, last_decision_at: lastDecisionAt(all) };
}

/** The item answer (SC-38 #6–#9). */
export function itemAnswer(row, { all, names, live = null, image = null }) {
  const submitted = parseJson(row.submitted_content);
  return {
    content_id: row.content_id,
    content_type: row.content_type,
    content_status: row.content_status,
    organisation_id: row.organisation_id || null,
    ...names(row),
    submitted_by: row.submitted_by || null,
    submitted_at: row.submitted_at,
    resubmitted: resubmissionsOf({ submitted_content: submitted }) > 0,
    reason: row.reason || null,
    decided_at: row.decided_at || null,
    last_approved_at: row.organisation_id ? lastApprovedAt(all, row.organisation_id) : null,
    compare: row.content_type === 'org_profile' ? changedFields(live || {}, submitted || {}) : [],
    image
  };
}
