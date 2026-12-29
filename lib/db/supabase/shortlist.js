import { userDb, systemDb, rows, one } from './util.js';
import { ShortlistError, asEntry } from '../shortlist-shape.js';

const CODES = ['UNAUTHENTICATED', 'PROJECT_NOT_FOUND', 'FORBIDDEN', 'INVALID_ROLE', 'LOCATION_NOT_FOUND', 'NOT_PUBLISHED'];
const codeOf = (error) => CODES.find((c) => new RegExp(`\\b${c}\\b`).test(error?.message || ''));

// The slug → id lookup and the demoted name are System reads of one row: the function itself checks membership,
// the role and that the location is published (an unpublished location is hidden from members by RLS).
async function locationBy(column, value) {
  const { data } = await systemDb().from('location').select('location_id, slug, name_en, name_vi').eq(column, value).maybeSingle();
  return data ?? null;
}

export async function setShortlist(session, projectId, locationSlug, role) {
  if (!session?.isAuthenticated || !session.userId) throw new ShortlistError('UNAUTHENTICATED');
  const location = await locationBy('slug', String(locationSlug ?? ''));
  if (!location) throw new ShortlistError('LOCATION_NOT_FOUND');
  const db = await userDb();
  const { data, error } = await db.rpc('app_set_shortlist', { p_project: projectId, p_location: location.location_id, p_role: role });
  if (error) {
    const code = codeOf(error);
    if (code) throw new ShortlistError(code);
    throw new Error(error.message);
  }
  const demoted = data?.demoted_location_id ? await locationBy('location_id', data.demoted_location_id) : null;
  return {
    shortlist_id: data.shortlist_id,
    role: data.role,
    location_slug: location.slug,
    demoted: demoted ? { location_slug: demoted.slug, name_en: demoted.name_en, name_vi: demoted.name_vi } : null,
    locations_score: data.locations_score === null || data.locations_score === undefined ? null : Number(data.locations_score)
  };
}

export async function listShortlist(session, projectId) {
  if (!session?.isAuthenticated || !session.userId) throw new ShortlistError('UNAUTHENTICATED');
  const db = await userDb();
  const member = rows(await db.from('project_member').select('permission').eq('project_id', projectId)
    .eq('user_id', session.userId).eq('invite_status', 'accepted').maybeSingle());
  if (!member) throw new ShortlistError('PROJECT_NOT_FOUND');
  const list = rows(await db.from('project_shortlist').select('role, location_id').eq('project_id', projectId));
  const ids = list.map((s) => s.location_id);
  const locs = ids.length === 0 ? [] : rows(await systemDb().from('location')
    .select('location_id, slug, name_en, name_vi, intake_status, published, province:province_id(name)').in('location_id', ids));
  const entries = list.map((s) => {
    const l = locs.find((x) => x.location_id === s.location_id) || {};
    return asEntry({ ...l, role: s.role, province_name: one(l.province)?.name ?? null });
  }).sort((a, b) => (a.role === b.role ? String(a.name_en).localeCompare(String(b.name_en)) : a.role === 'primary' ? -1 : 1));
  return { entries, permission: member.permission };
}
