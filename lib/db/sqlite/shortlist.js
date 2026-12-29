import { randomUUID } from 'node:crypto';
import { query, getOne, withTransaction } from '../client.js';
import { ShortlistError, SHORTLIST_ROLES, EDIT_PERMISSIONS, isPublishedRow, asEntry } from '../shortlist-shape.js';

// The node:sqlite twin of public.app_set_shortlist (supabase/migrations/20261223000100_m3_compare_province.sql): the
// same rules, in the same order, inside one transaction. There is no RLS here, so membership is checked in code.

const userOf = (session) => (session?.isAuthenticated && session.userId ? session.userId : null);

function permissionOf(projectId, userId) {
  return getOne("SELECT permission FROM project_member WHERE project_id = ? AND user_id = ? AND invite_status = 'accepted'", [projectId, userId])?.permission ?? null;
}

export function setShortlist(session, projectId, locationSlug, role) {
  const userId = userOf(session);
  if (!userId) throw new ShortlistError('UNAUTHENTICATED');
  const permission = permissionOf(projectId, userId);
  if (!permission) throw new ShortlistError('PROJECT_NOT_FOUND');
  if (!EDIT_PERMISSIONS.includes(permission)) throw new ShortlistError('FORBIDDEN');
  if (!SHORTLIST_ROLES.includes(role)) throw new ShortlistError('INVALID_ROLE');
  const location = getOne('SELECT location_id, slug, intake_status, published FROM location WHERE slug = ?', [String(locationSlug ?? '')]);
  if (!location) throw new ShortlistError('LOCATION_NOT_FOUND');
  if (!isPublishedRow(location)) throw new ShortlistError('NOT_PUBLISHED');

  let shortlistId;
  let demotedId = null;
  withTransaction((db) => {
    if (role === 'primary') {
      demotedId = db.prepare("SELECT location_id FROM project_shortlist WHERE project_id = ? AND role = 'primary' AND location_id <> ? LIMIT 1")
        .get(projectId, location.location_id)?.location_id ?? null;
      db.prepare("UPDATE project_shortlist SET role = 'backup' WHERE project_id = ? AND role = 'primary' AND location_id <> ?").run(projectId, location.location_id);
    }
    shortlistId = db.prepare('SELECT shortlist_id FROM project_shortlist WHERE project_id = ? AND location_id = ? ORDER BY shortlist_id LIMIT 1')
      .get(projectId, location.location_id)?.shortlist_id;
    if (shortlistId) {
      db.prepare('UPDATE project_shortlist SET role = ? WHERE shortlist_id = ?').run(role, shortlistId);
    } else {
      shortlistId = randomUUID();
      db.prepare('INSERT INTO project_shortlist (shortlist_id, project_id, location_id, role) VALUES (?, ?, ?, ?)').run(shortlistId, projectId, location.location_id, role);
    }
  });

  const score = getOne('SELECT locations_score FROM v_project_readiness WHERE project_id = ?', [projectId])?.locations_score;
  const demoted = demotedId ? getOne('SELECT slug, name_en, name_vi FROM location WHERE location_id = ?', [demotedId]) : null;
  return {
    shortlist_id: shortlistId,
    role,
    location_slug: location.slug,
    demoted: demoted ? { location_slug: demoted.slug, name_en: demoted.name_en, name_vi: demoted.name_vi } : null,
    locations_score: score === null || score === undefined ? null : Number(score)
  };
}

export function listShortlist(session, projectId) {
  const userId = userOf(session);
  if (!userId) throw new ShortlistError('UNAUTHENTICATED');
  const permission = permissionOf(projectId, userId);
  if (!permission) throw new ShortlistError('PROJECT_NOT_FOUND');
  const rows = query(`SELECT s.role, l.slug, l.name_en, l.name_vi, l.intake_status, l.published, p.name AS province_name
    FROM project_shortlist s JOIN location l ON l.location_id = s.location_id JOIN province p ON p.province_id = l.province_id
    WHERE s.project_id = ? ORDER BY CASE s.role WHEN 'primary' THEN 0 ELSE 1 END, l.name_en`, [projectId]);
  return { entries: rows.map(asEntry), permission };
}
