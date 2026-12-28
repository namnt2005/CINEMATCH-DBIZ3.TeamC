import { query } from '../client.js';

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
