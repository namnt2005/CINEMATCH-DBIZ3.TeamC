import { query, getOne } from '../client.js';
import { readinessOf, rowEightOf, oldNameTarget, publicProvince, locationsHref, featuredOf, peerOf, byName } from '../../provinces/shape.js';

// SC-18 on node:sqlite (specs/011-m3-compare contracts/province-api.contract.md). The view v_province_readiness is built
// in lib/db/client.js from the same body as the Supabase migration.

const PUBLISHED = "intake_status = 'published'";

/**
 * { redirect: { slug, from } } for an old name (BR-006), null for an unknown slug, otherwise the public facts and,
 * when signedIn, readiness, featured, suppliers and region_peers (Q4: nothing of the index for a guest).
 */
export function getProvincePage(slug, { signedIn = false } = {}) {
  const province = getOne('SELECT * FROM province WHERE slug = ?', [String(slug ?? '')]);
  if (!province) {
    const target = oldNameTarget(query('SELECT slug, name, merged_from FROM province'), String(slug ?? ''));
    return target ? { redirect: target } : null;
  }
  const id = Number(province.province_id);
  const page = {
    province: publicProvince(province),
    location_count: Number(getOne(`SELECT count(*) AS n FROM location WHERE province_id = ? AND ${PUBLISHED}`, [id]).n),
    locations_href: locationsHref(id)
  };
  if (!signedIn) return page;

  const row = getOne('SELECT * FROM v_province_readiness WHERE province_id = ?', [id]);
  const locations = query(`SELECT location_id, slug, name_en, name_vi FROM location WHERE province_id = ? AND ${PUBLISHED}`, [id]);
  const interests = locations.length
    ? query(`SELECT location_id, project_id FROM location_interest WHERE location_id IN (${locations.map(() => '?').join(', ')})`, locations.map((l) => l.location_id))
    : [];
  const suppliers = query(`SELECT o.slug, o.org_name AS name FROM organisation o
    WHERE o.org_status = 'active' AND o.verified_until IS NOT NULL AND o.verified_until >= date('now')
      AND EXISTS (SELECT 1 FROM json_each(o.provinces) j WHERE CAST(j.value AS INTEGER) = ?)`, [id]).map((o) => ({ slug: o.slug, name: o.name })).sort(byName);
  const peers = query('SELECT slug, name, readiness_index, enough_data FROM v_province_readiness WHERE region = ? AND province_id <> ?', [province.region, id]).map(peerOf).sort(byName);
  return { ...page, readiness: readinessOf(row), featured: featuredOf(locations, interests), suppliers, region_peers: peers };
}

/** Row 8 of SC-17 for these provinces: { [province_id]: { index, components_used, small_sample, slug } }. */
export function provinceReadinessMap(provinceIds = []) {
  const ids = [...new Set(provinceIds.map(Number).filter(Number.isFinite))];
  if (ids.length === 0) return {};
  const rows = query(`SELECT * FROM v_province_readiness WHERE province_id IN (${ids.map(() => '?').join(', ')})`, ids);
  return Object.fromEntries(rows.map((r) => [Number(r.province_id), rowEightOf(r)]));
}
