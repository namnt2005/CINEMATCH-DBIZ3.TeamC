// node:sqlite source of M10 moderation (specs/010-m10-backoffice T029): the SC-38 queue, one item, and the decision.
// FR-001, FR-002, BR-001, BR-002, D1, D4. The audit record of a decision is written by the SQLite trigger
// trg_moderation_item_audit (lib/db/local-triggers.sql, D2) inside the same transaction (BR-005).
import { query, getOne, withTransaction } from '../client.js';
import { nowInVietnam } from '../audit.js';
import { ModerationError } from '../../moderation/errors.js';
import { validateDecision, validateQueueType } from '../../moderation/input.js';
import { applySnapshot } from '../../moderation/snapshot.js';
import { queueAnswer, itemAnswer, liveProfile, parseJson, isStaffSession } from '../../moderation/shape.js';

function requireStaff(session) {
  if (!session?.isAuthenticated) throw new ModerationError('UNAUTHENTICATED');
  if (!isStaffSession(session)) throw new ModerationError('FORBIDDEN');
}

const fileOf = (url) => String(url || '').split('/').pop();

function names(row) {
  let target = null;
  let targetVi = null;
  let slug = null;
  if (row.content_type === 'org_profile') {
    const org = getOne('SELECT org_name, slug FROM organisation WHERE org_id = ?', [row.organisation_id]);
    target = org?.org_name ?? null;
    targetVi = target;
    slug = org?.slug ?? null;
  } else if (row.content_type === 'location_image') {
    const loc = getOne('SELECT l.name_vi, l.name_en FROM location_image i JOIN location l ON l.location_id = i.location_id WHERE i.image_url = ?', [row.location_image_id]);
    const file = fileOf(row.location_image_id);
    target = loc ? `${loc.name_en} · ${file}` : file;
    targetVi = loc ? `${loc.name_vi} · ${file}` : file;
  }
  const author = getOne('SELECT full_name FROM profile WHERE user_id = ?', [row.submitted_by])?.full_name ?? null;
  return { target_name: target, target_name_vi: targetVi, organisation_slug: slug, submitted_by_name: author };
}

export function listQueue(session, { type } = {}) {
  requireStaff(session);
  const filter = validateQueueType(type);
  if (!filter.ok) throw new ModerationError('VALIDATION_ERROR', { type: filter.error });
  return queueAnswer(query('SELECT * FROM moderation_item'), { type: filter.value, names });
}

export function getItem(session, contentId) {
  requireStaff(session);
  const row = getOne('SELECT * FROM moderation_item WHERE content_id = ?', [contentId]);
  if (!row) throw new ModerationError('NOT_FOUND');
  const all = query('SELECT content_id, organisation_id, content_status, decided_at FROM moderation_item');
  let live = null;
  let image = null;
  if (row.content_type === 'org_profile') {
    live = liveProfile(getOne('SELECT * FROM organisation WHERE org_id = ?', [row.organisation_id]),
      getOne('SELECT * FROM organisation_member_layer WHERE org_id = ?', [row.organisation_id]));
  } else if (row.content_type === 'location_image') {
    const img = getOne(`SELECT i.image_url, i.image_source, i.usage_right, i.status, l.name_en, l.name_vi, l.slug AS location_slug
      FROM location_image i JOIN location l ON l.location_id = i.location_id WHERE i.image_url = ?`, [row.location_image_id]);
    image = img ? { url: img.image_url, image_source: img.image_source, usage_right: img.usage_right, status: img.status,
      location_name_en: img.name_en, location_name_vi: img.name_vi, location_slug: img.location_slug } : { url: row.location_image_id, image_source: null, usage_right: null };
  }
  return itemAnswer(row, { all, names, live, image });
}

const j = (v) => (v === null || v === undefined ? null : JSON.stringify(v));

/** FR-002: approve or hide one pending item; the trigger writes content.approve / content.hide (D2). */
export function decide(session, contentId, body = {}) {
  requireStaff(session);
  const check = validateDecision(body);
  if (!check.ok) throw new ModerationError('VALIDATION_ERROR', check.errors);
  const { decision, reason } = check.value;
  const row = getOne('SELECT * FROM moderation_item WHERE content_id = ?', [contentId]);
  if (!row) throw new ModerationError('NOT_FOUND');
  if (row.content_status !== 'pending') throw new ModerationError('NOT_PENDING');
  const at = nowInVietnam();
  const auditId = withTransaction((db) => {
    if (decision === 'approved' && row.content_type === 'org_profile') {
      const { organisation, organisation_member_layer: layer } = applySnapshot(parseJson(row.submitted_content, {}));
      const orgCols = Object.keys(organisation);
      if (orgCols.length) {
        db.prepare(`UPDATE organisation SET ${orgCols.map(k => `${k} = ?`).join(', ')} WHERE org_id = ?`)
          .run(...orgCols.map(k => (['service_groups', 'provinces'].includes(k) ? j(organisation[k]) : organisation[k])), row.organisation_id);
      }
      const layerCols = Object.keys(layer);
      if (layerCols.length) {
        if (!db.prepare('SELECT 1 AS x FROM organisation_member_layer WHERE org_id = ?').get(row.organisation_id)) {
          db.prepare('INSERT INTO organisation_member_layer (org_id, intl_project_count) VALUES (?, 0)').run(row.organisation_id);
        }
        db.prepare(`UPDATE organisation_member_layer SET ${layerCols.map(k => `${k} = ?`).join(', ')} WHERE org_id = ?`)
          .run(...layerCols.map(k => (['portfolio', 'working_languages'].includes(k) ? j(layer[k]) : layer[k])), row.organisation_id);
      }
    }
    if (row.content_type === 'location_image') {
      db.prepare('UPDATE location_image SET status = ? WHERE image_url = ?').run(decision, row.location_image_id);
    }
    db.prepare('UPDATE moderation_item SET content_status = ?, reason = ?, decided_by = ?, decided_at = ? WHERE content_id = ?')
      .run(decision, decision === 'hidden' ? reason : row.reason, session.userId, at, contentId);
    return db.prepare("SELECT audit_log_id FROM audit_log WHERE target_id = ? AND action IN ('content.approve', 'content.hide') ORDER BY logged_at DESC LIMIT 1")
      .get(contentId)?.audit_log_id ?? null;
  });
  return { content_id: contentId, content_status: decision, audit_log_id: auditId };
}
