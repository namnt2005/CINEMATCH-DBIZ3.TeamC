import { userDb, systemDb, rows, one } from './util.js';
import { ShortlistError } from '../shortlist-shape.js';

const WITH_PROVINCE = '*, province:province_id(name, slug)';

/** Published locations by slug, in the order of `slugs`, read as the caller (RLS: published rows are public). */
export async function getCompareLocations(slugs = []) {
  if (slugs.length === 0) return [];
  const db = await userDb();
  const found = rows(await db.from('location').select(WITH_PROVINCE)
    .in('slug', slugs).eq('intake_status', 'published').eq('published', true));
  const ids = found.map((l) => l.location_id);
  const photos = ids.length === 0 ? [] : rows(await db.from('location_image').select('image_url, location_id')
    .in('location_id', ids).eq('status', 'approved').order('image_url'));
  const bySlug = new Map(found.map((row) => {
    const { province, ...loc } = row;
    const p = one(province);
    const photo = photos.find((ph) => ph.location_id === loc.location_id);
    return [loc.slug, { ...loc, province_name: p?.name ?? null, province_slug: p?.slug ?? null, image_url: photo?.image_url ?? null }];
  }));
  return slugs.map((s) => bySlug.get(s)).filter(Boolean);
}

/**
 * The project and its shortlist (R5). Membership and the shortlist rows are read as the caller (RLS: members only);
 * the locations are a System read because an unpublished shortlisted location is hidden from members by RLS and
 * keeps its column here (BR-008).
 */
export async function getProjectShortlist(session, projectId) {
  if (!session?.isAuthenticated || !session.userId) throw new ShortlistError('PROJECT_NOT_FOUND');
  const db = await userDb();
  const member = rows(await db.from('project_member').select('permission, project:project_id(project_name)')
    .eq('project_id', projectId).eq('user_id', session.userId).eq('invite_status', 'accepted').maybeSingle());
  if (!member) throw new ShortlistError('PROJECT_NOT_FOUND');
  const list = rows(await db.from('project_shortlist').select('role, location_id').eq('project_id', projectId));
  const ids = list.map((s) => s.location_id);
  const locs = ids.length === 0 ? [] : rows(await systemDb().from('location').select(WITH_PROVINCE).in('location_id', ids));
  const photos = ids.length === 0 ? [] : rows(await systemDb().from('location_image').select('image_url, location_id')
    .in('location_id', ids).eq('status', 'approved').order('image_url'));
  const shortlist = list.map((s) => {
    const row = locs.find((l) => l.location_id === s.location_id);
    if (!row) return null;
    const { province, ...loc } = row;
    const p = one(province);
    const photo = photos.find((ph) => ph.location_id === loc.location_id);
    return { ...loc, shortlist_role: s.role, province_name: p?.name ?? null, province_slug: p?.slug ?? null, image_url: photo?.image_url ?? null };
  }).filter(Boolean).sort((a, b) => (a.shortlist_role === b.shortlist_role ? String(a.name_en).localeCompare(String(b.name_en)) : a.shortlist_role === 'primary' ? -1 : 1));
  return { project: { id: projectId, title: one(member.project)?.project_name ?? null, permission: member.permission }, shortlist };
}
