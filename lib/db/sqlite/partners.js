import { randomUUID } from 'node:crypto';
import { query, getOne, withTransaction } from '../client.js';
import { nowInVietnam, writeAudit } from '../audit.js';
import { PartnerError } from '../../partners/errors.js';
import { buildDirectory } from '../../partners/directory.js';
import { shapeProfile } from '../../partners/layers.js';
import { todayInVietnam } from '../../partners/badge.js';
import { userOf, canReadPrivate, asOrg, asMemberLayer, orgsOfUser, isOrgUser, isStaff } from './partner-access.js';
import { notifyParties } from './partner-notify.js';
import { splitProfile } from '../../moderation/snapshot.js';

// node:sqlite source of the partner directory and profiles (FR-002..FR-006, BR-001). Reads follow the twins of the
// Supabase read policies (partner-access.js): guests get no member layer, the private layer needs R3.

const signedIn = (session) => Boolean(userOf(session));

export function listDirectory(session, filters = {}, { today = todayInVietnam() } = {}) {
  const orgs = query('SELECT * FROM organisation').map(asOrg);
  const members = signedIn(session) ? query('SELECT * FROM organisation_member_layer').map(asMemberLayer) : [];
  const f = { q: filters.q || '', group: filters.group || null, province: filters.province ?? null, language: filters.language || null,
    verified_only: filters.verified_only !== false };
  return buildDirectory(orgs, members, f, { today, signedIn: signedIn(session) });
}

/** The caller's open or confirmed request to this organisation, from any of their projects (SC-20 #13). */
function myRequest(session, orgId) {
  const userId = userOf(session);
  if (!userId || session.role !== 'member') return null;
  const row = getOne(`SELECT r.request_id, r.status FROM collab_request r
    JOIN project_member pm ON pm.project_id = r.project_id AND pm.user_id = ? AND pm.invite_status = 'accepted'
    WHERE r.org_id = ? AND r.status IN ('pending', 'under_review', 'info_requested', 'accepted', 'confirmed')
    ORDER BY r.sent_at DESC LIMIT 1`, [userId, orgId]);
  return row ? { request_id: row.request_id, status: row.status } : null;
}

export function getProfile(session, slug, { today = todayInVietnam() } = {}) {
  const org = asOrg(getOne('SELECT * FROM organisation WHERE slug = ?', [slug]));
  if (!org) throw new PartnerError('NOT_FOUND');
  const member = signedIn(session) ? asMemberLayer(getOne('SELECT * FROM organisation_member_layer WHERE org_id = ?', [org.org_id])) : null;
  const priv = canReadPrivate(session, org.org_id) ? getOne('SELECT * FROM organisation_private_layer WHERE org_id = ?', [org.org_id]) : null;
  const approved = getOne("SELECT reference_projects, decided_at FROM verification_request WHERE org_id = ? AND status = 'approved' ORDER BY decided_at DESC LIMIT 1", [org.org_id]);
  return shapeProfile({ org, member, priv, approved, myRequest: myRequest(session, org.org_id) }, { today, signedIn: signedIn(session) });
}

/** The organisation a partner acts for (SC-21, SC-22). */
function ownOrg(session) {
  if (!userOf(session)) throw new PartnerError('UNAUTHENTICATED');
  if (session.role !== 'partner') throw new PartnerError('FORBIDDEN');
  const [orgId] = orgsOfUser(session);
  if (!orgId) throw new PartnerError('NOT_FOUND');
  return asOrg(getOne('SELECT * FROM organisation WHERE org_id = ?', [orgId]));
}

export function getMyOrganisation(session) {
  const org = ownOrg(session);
  const latest = getOne('SELECT status, reason, decided_at FROM verification_request WHERE org_id = ? ORDER BY submitted_at DESC LIMIT 1', [org.org_id]);
  const priv = getOne('SELECT * FROM organisation_private_layer WHERE org_id = ?', [org.org_id]);
  return {
    organisation: org,
    member: asMemberLayer(getOne('SELECT * FROM organisation_member_layer WHERE org_id = ?', [org.org_id])),
    private: priv ? { rate_card: priv.rate_card ? JSON.parse(priv.rate_card) : null, past_clients: priv.past_clients ? JSON.parse(priv.past_clients) : [], direct_contact: priv.direct_contact || null } : null,
    verification: { status: latest?.status ?? null, reason: latest?.reason || null, verified_until: org.verified_until },
    submission: pendingSubmission(org.org_id)
  };
}

/** SC-21 (M10 D1): the organisation's submission waiting for VFDA review, or null. */
function pendingSubmission(orgId) {
  const row = getOne("SELECT content_id, submitted_at, submitted_content FROM moderation_item WHERE organisation_id = ? AND content_type = 'org_profile' AND content_status = 'pending'", [orgId]);
  if (!row) return null;
  const { resubmissions = 0, ...fields } = row.submitted_content ? JSON.parse(row.submitted_content) : {};
  return { content_id: row.content_id, submitted_at: row.submitted_at, resubmissions: Number(resubmissions), fields };
}

/**
 * FR-001 with M10 decision D1 (specs/010-m10-backoffice research R1, BR-001): the private layer is saved at once (never
 * public); the public and member-layer fields go into the organisation's single pending moderation item, created on the
 * first save and updated on the next ones (resubmissions + 1). The live tables change only on approval (M4 D3 replaced).
 */
export function saveOrgProfile(session, value) {
  const org = ownOrg(session);
  if (!isOrgUser(session, org.org_id)) throw new PartnerError('FORBIDDEN');
  if (org.org_status === 'deactivated') throw new PartnerError('ORG_DEACTIVATED');
  const j = (v) => (v === null || v === undefined ? null : JSON.stringify(v));
  const { snapshot, privateFields } = splitProfile(value);
  const privateKeys = Object.keys(privateFields);
  const at = nowInVietnam();
  const contentId = withTransaction((db) => {
    if (privateKeys.length) {
      if (!db.prepare('SELECT 1 AS x FROM organisation_private_layer WHERE org_id = ?').get(org.org_id)) {
        db.prepare('INSERT INTO organisation_private_layer (org_id) VALUES (?)').run(org.org_id);
      }
      db.prepare(`UPDATE organisation_private_layer SET ${privateKeys.map(k => `${k} = ?`).join(', ')} WHERE org_id = ?`)
        .run(...privateKeys.map(k => (k === 'direct_contact' ? privateFields[k] : j(privateFields[k]))), org.org_id);
    }
    if (!Object.keys(snapshot).length) return null;
    const pending = db.prepare("SELECT content_id, submitted_content FROM moderation_item WHERE organisation_id = ? AND content_type = 'org_profile' AND content_status = 'pending'")
      .get(org.org_id);
    if (pending) {
      const { resubmissions = 0, ...old } = pending.submitted_content ? JSON.parse(pending.submitted_content) : {};
      db.prepare('UPDATE moderation_item SET submitted_content = ?, submitted_at = ?, submitted_by = ? WHERE content_id = ?')
        .run(JSON.stringify({ ...old, ...snapshot, resubmissions: Number(resubmissions) + 1 }), at, userOf(session), pending.content_id);
      return pending.content_id;
    }
    const id = randomUUID();
    db.prepare(`INSERT INTO moderation_item (content_id, content_type, organisation_id, location_image_id, submitted_by, submitted_at,
      content_status, reason, decided_by, decided_at, submitted_content) VALUES (?, 'org_profile', ?, NULL, ?, ?, 'pending', NULL, NULL, NULL, ?)`)
      .run(id, org.org_id, userOf(session), at, JSON.stringify({ ...snapshot, resubmissions: 0 }));
    return id;
  });
  return { ...getMyOrganisation(session), pending: Boolean(contentId), content_id: contentId, private_saved: privateKeys.length > 0 };
}

/** BR-008: deactivate, never delete; every open request is withdrawn with a system message and both parties notified. */
export async function deactivateOrg(session, { typed_name: typedName, org_id: orgIdInput = null } = {}) {
  const orgId = orgIdInput ?? (session?.role === 'partner' ? orgsOfUser(session)[0] : null);
  const org = orgId ? asOrg(getOne('SELECT * FROM organisation WHERE org_id = ?', [orgId])) : null;
  if (!org) throw new PartnerError(userOf(session) ? 'NOT_FOUND' : 'UNAUTHENTICATED');
  if (!isOrgUser(session, org.org_id) && !isStaff(session)) throw new PartnerError('FORBIDDEN');
  if (String(typedName || '').trim() !== org.org_name.trim()) throw new PartnerError('VALIDATION_ERROR');
  const open = query("SELECT * FROM collab_request WHERE org_id = ? AND status IN ('pending', 'under_review', 'info_requested', 'accepted')", [org.org_id]);
  const at = nowInVietnam();
  withTransaction((db) => {
    db.prepare("UPDATE organisation SET org_status = 'deactivated' WHERE org_id = ?").run(org.org_id);
    for (const r of open) {
      db.prepare('INSERT INTO collab_message (message_id, request_id, author_id, created_at, body) VALUES (?, ?, ?, ?, ?)')
        .run(randomUUID(), r.request_id, userOf(session), at, 'Tổ chức đã ngừng hoạt động trên CINEMATCH. — The organisation is no longer active on CINEMATCH.');
      db.prepare("UPDATE collab_request SET status = 'withdrawn' WHERE request_id = ?").run(r.request_id);
    }
    writeAudit(db, { action: 'organisation.deactivate', adminId: userOf(session), targetId: org.org_id });
  });
  for (const r of open) {
    const project = getOne('SELECT project_name FROM project WHERE project_id = ?', [r.project_id])?.project_name ?? null;
    await notifyParties(r, 'collab_request.withdrawn', { request_id: r.request_id, project, organisation: org.org_name, status: 'withdrawn' });
  }
  return { org_status: 'deactivated', withdrawn: open.length };
}
