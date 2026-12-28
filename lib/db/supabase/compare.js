import { userDb, rows, one } from './util.js';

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
