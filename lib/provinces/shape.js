// Shared by the province twins (specs/011-m3-compare contracts/province-api.contract.md, data-model §5): a
// v_province_readiness row (node:sqlite or PostgreSQL) as the contract's `readiness`, the row 8 entry of SC-17, the
// old-name lookup (BR-006, R10) and the order rules of featured locations (decision 15).
import { slugFrom } from '../db/admin-shape.js';

export const COMPONENT_KEYS = Object.freeze(['verified_locations', 'data_completeness', 'verified_partners', 'province_response']);
export const MIN_VERIFIED_LOCATIONS = 5;
export const CONTACT_WINDOW_MONTHS = 12;
export const METHOD_HREF = '/provinces/method';

const num = (v) => (v === null || v === undefined ? null : Number(v));
const bool = (v) => v === true || v === 1 || v === '1' || v === 't' || v === 'true';

/** The contract `readiness` of one view row. */
export function readinessOf(row) {
  const components = COMPONENT_KEYS.map((key, i) => {
    const k = i + 1;
    return { key, raw: num(row[`c${k}_raw`]), score: num(row[`c${k}_score`]), n: Number(row[`c${k}_n`] ?? 0), small_sample: bool(row[`c${k}_small`]) };
  });
  const index = num(row.readiness_index);
  return {
    index,
    enough_data: bool(row.enough_data),
    reason: index === null ? 'not_enough_data' : null,
    components_used: Number(row.components_used ?? 0),
    components,
    condition: { verified_locations: Number(row.verified_locations ?? 0), min_verified_locations: MIN_VERIFIED_LOCATIONS, fresh_contact: bool(row.fresh_contact), contact_window_months: CONTACT_WINDOW_MONTHS },
    trend: { shown: false, reason: 'not_enough_history' },
    method_href: METHOD_HREF,
    computed_at: row.computed_at ?? null
  };
}

/** Row 8 of SC-17 (FR-017): the index, k, whether a used component is a small sample, and the SC-18 slug. */
export function rowEightOf(row) {
  const r = readinessOf(row);
  return { index: r.index, components_used: r.components_used, small_sample: r.components.some((c) => c.n > 0 && c.small_sample), slug: row.slug };
}

export const mergedNames = (value) => {
  if (Array.isArray(value)) return value;
  try { const parsed = JSON.parse(value ?? '[]'); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
};

/** BR-006 / R10: the province whose merged_from holds a name slugified to `slug` → { slug, from }; else null. */
export function oldNameTarget(provinces, slug) {
  for (const p of provinces) {
    const old = mergedNames(p.merged_from).find((name) => name !== p.name && slugFrom(name) === slug);
    if (old) return { slug: p.slug, from: old };
  }
  return null;
}

export const publicProvince = (p) => ({ slug: p.slug, name: p.name, region: p.region, merged_from: mergedNames(p.merged_from) });
export const locationsHref = (provinceId) => `/locations?provinces=${Number(provinceId)}`;

/** Decision 15: at most 4, by distinct interested projects descending, then English name. */
export function featuredOf(locations, interests) {
  return locations.map((l) => ({
    slug: l.slug, name_en: l.name_en, name_vi: l.name_vi,
    interested_projects: new Set(interests.filter((i) => i.location_id === l.location_id).map((i) => i.project_id)).size
  })).sort((a, b) => b.interested_projects - a.interested_projects || a.name_en.localeCompare(b.name_en)).slice(0, 4);
}

export const peerOf = (row) => ({ slug: row.slug, name: row.name, index: num(row.readiness_index), enough_data: bool(row.enough_data) });
export const byName = (a, b) => String(a.name).localeCompare(String(b.name));
