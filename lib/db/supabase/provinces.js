import { userDb, systemDb, rows } from './util.js';
import { readinessOf, rowEightOf, oldNameTarget, publicProvince, locationsHref, featuredOf, peerOf, byName } from '../../provinces/shape.js';

// SC-18 on Supabase (specs/011-m3-compare contracts/province-api.contract.md). v_province_readiness is granted to
// authenticated only (R9), so it is read as the caller. The number of projects interested in a location is an
// aggregate over location_interest, which RLS limits to members; it is counted with a System read and only the count
// leaves this module (decision 15).

export async function getProvincePage(slug, { signedIn = false } = {}) {
  const db = await userDb();
  const province = rows(await db.from('province').select('*').eq('slug', String(slug ?? '')).maybeSingle());
  if (!province) {
    const target = oldNameTarget(rows(await db.from('province').select('slug, name, merged_from')), String(slug ?? ''));
    return target ? { redirect: target } : null;
  }
  const id = Number(province.province_id);
  const locations = rows(await db.from('location').select('location_id, slug, name_en, name_vi')
    .eq('province_id', id).eq('intake_status', 'published'));
  const page = { province: publicProvince(province), location_count: locations.length, locations_href: locationsHref(id) };
  if (!signedIn) return page;

  const row = rows(await db.from('v_province_readiness').select('*').eq('province_id', id).maybeSingle());
  const interests = locations.length
    ? rows(await systemDb().from('location_interest').select('location_id, project_id').in('location_id', locations.map((l) => l.location_id)))
    : [];
  const today = new Date().toISOString().slice(0, 10);
  const suppliers = rows(await db.from('organisation').select('slug, org_name, provinces')
    .eq('org_status', 'active').gte('verified_until', today).contains('provinces', [id]))
    .map((o) => ({ slug: o.slug, name: o.org_name })).sort(byName);
  const peers = rows(await db.from('v_province_readiness').select('slug, name, readiness_index, enough_data')
    .eq('region', province.region).neq('province_id', id)).map(peerOf).sort(byName);
  return { ...page, readiness: readinessOf(row), featured: featuredOf(locations, interests), suppliers, region_peers: peers };
}

export async function provinceReadinessMap(provinceIds = []) {
  const ids = [...new Set(provinceIds.map(Number).filter(Number.isFinite))];
  if (ids.length === 0) return {};
  const db = await userDb();
  const list = rows(await db.from('v_province_readiness').select('*').in('province_id', ids));
  return Object.fromEntries(list.map((r) => [Number(r.province_id), rowEightOf(r)]));
}
