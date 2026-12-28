import { query, getOne } from '../client.js';
import { ShortlistError } from '../shortlist-shape.js';

const PUBLISHED = "(l.published = 'true' OR l.published = 1) AND l.intake_status = 'published'";

// The first approved photo by image_url, as SC-16 lists them (lib/db/sqlite/locations.js)
const FIRST_PHOTO = `(SELECT i.image_url FROM location_image i
  WHERE i.location_id = l.location_id AND i.status = 'approved' ORDER BY i.image_url ASC LIMIT 1)`;

/** Published locations by slug, in the order of `slugs` (BR-008: never an unpublished one here). */
export function getCompareLocations(slugs = []) {
  if (slugs.length === 0) return [];
  const marks = slugs.map(() => '?').join(', ');
  const found = query(`
    SELECT l.*, p.name AS province_name, p.slug AS province_slug, ${FIRST_PHOTO} AS image_url
    FROM location l JOIN province p ON l.province_id = p.province_id
    WHERE l.slug IN (${marks}) AND ${PUBLISHED}`, slugs);
  const bySlug = new Map(found.map((row) => [row.slug, { ...row }]));
  return slugs.map((s) => bySlug.get(s)).filter(Boolean);
}

/** The project of SC-17 #2 and its shortlist (R5), for an accepted member only; no hint that another project exists. */
export function getProjectShortlist(session, projectId) {
  const userId = session?.isAuthenticated ? session.userId : null;
  const member = userId ? getOne(`SELECT p.project_name, pm.permission FROM project p
    JOIN project_member pm ON pm.project_id = p.project_id
    WHERE p.project_id = ? AND pm.user_id = ? AND pm.invite_status = 'accepted'`, [projectId, userId]) : null;
  if (!member) throw new ShortlistError('PROJECT_NOT_FOUND');
  const shortlist = query(`
    SELECT l.*, s.role AS shortlist_role, p.name AS province_name, p.slug AS province_slug, ${FIRST_PHOTO} AS image_url
    FROM project_shortlist s JOIN location l ON l.location_id = s.location_id JOIN province p ON l.province_id = p.province_id
    WHERE s.project_id = ? ORDER BY CASE s.role WHEN 'primary' THEN 0 ELSE 1 END, l.name_en`, [projectId]);
  return { project: { id: projectId, title: member.project_name, permission: member.permission }, shortlist: shortlist.map((r) => ({ ...r })) };
}
