// SC-17 comparison table (specs/011-m3-compare research R4, data-model §3; US-4 Scenario 1, FR-017, BR-003).
// Pure: the caller loads the locations, the readiness of their provinces and whether the viewer is signed in.
// Rows 1–7: every cell is meets / caution / to_verify with a note key, never empty (SR-182). Missing data is
// to_verify and never counts for or against (BR-003); the column score is the SC-14 engine score (FR-008).
import { scoreLocation } from '../scoring/engine.js';

export const ROW_KEYS = Object.freeze(['visual_fit', 'crew', 'night', 'truck', 'lodging', 'weather', 'permit', 'province_readiness']);

const CREW_ORDER = { u15: 1, '15_50': 2, o50: 3 };

const empty = (v) => v === null || v === undefined || v === '';

function list(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    try { const parsed = JSON.parse(v); return Array.isArray(parsed) ? parsed : null; } catch { return null; }
  }
  return null;
}

function flag(v) {
  if (v === true || v === 'true' || v === 1 || v === '1') return true;
  if (v === false || v === 'false' || v === 0 || v === '0') return false;
  return null;
}

const cellOf = (state, key, vars) => ({ state, note: vars ? { key: `compare.note.${key}`, vars } : { key: `compare.note.${key}` } });

/** The SC-14 query of the address, normalised: { scene_types: [], crew_size, shoot_month }. */
export function normaliseQuery(query = {}) {
  const types = list(query.scene_types) ?? (typeof query.scene_types === 'string' && query.scene_types ? query.scene_types.split(',') : []);
  const month = parseInt(query.shoot_month, 10);
  const crew = query.crew_size && CREW_ORDER[String(query.crew_size).toLowerCase()] ? String(query.crew_size).toLowerCase() : null;
  return {
    scene_types: types.map((t) => String(t).trim()).filter(Boolean),
    crew_size: crew,
    shoot_month: month >= 1 && month <= 12 ? month : null
  };
}

const hasQuery = (q) => q.scene_types.length > 0 || q.crew_size !== null || q.shoot_month !== null;

function visualFit(loc, q) {
  if (q.scene_types.length === 0) return cellOf('to_verify', 'no_scene_query');
  const types = list(loc.scene_types);
  if (!types || types.length === 0) return cellOf('to_verify', 'no_data');
  const matching = types.filter((t) => q.scene_types.includes(t));
  return matching.length > 0 ? cellOf('meets', 'scene_match', { types: matching }) : cellOf('caution', 'scene_no_match');
}

function crew(loc, q) {
  if (!q.crew_size) return cellOf('to_verify', 'no_crew_query');
  const cap = empty(loc.crew_capacity) ? null : String(loc.crew_capacity).toLowerCase();
  if (!cap || !CREW_ORDER[cap]) return cellOf('to_verify', 'no_data');
  return CREW_ORDER[cap] >= CREW_ORDER[q.crew_size] ? cellOf('meets', 'crew_ok', { crew: cap }) : cellOf('caution', 'crew_small', { crew: cap });
}

function night(loc) {
  const v = empty(loc.night_shooting_allowed) ? null : String(loc.night_shooting_allowed).toLowerCase();
  if (v === 'yes') return cellOf('meets', 'night_yes');
  if (v === 'ask') return cellOf('caution', 'night_ask');
  if (v === 'no') return cellOf('caution', 'night_no');
  return cellOf('to_verify', 'no_data');
}

function yesNo(value, yes, no) {
  const v = flag(value);
  if (v === true) return cellOf('meets', yes);
  if (v === false) return cellOf('caution', no);
  return cellOf('to_verify', 'no_data');
}

// [] means "none recorded" (data present) and null means "no data yet" (build-log §3 row 6)
function weather(loc, q) {
  if (!q.shoot_month) return cellOf('to_verify', 'no_month');
  const month = q.shoot_month;
  const avoid = (list(loc.months_to_avoid) ?? []).map(Number);
  const rainy = list(loc.rainy_months);
  if (avoid.includes(month)) return cellOf('caution', 'month_avoid', { month });
  if (rainy === null) return cellOf('to_verify', 'no_rain_data', { month });
  if (rainy.map(Number).includes(month)) return cellOf('caution', 'month_rainy', { month });
  return cellOf('meets', 'month_ok', { month });
}

function permit(loc) {
  const level = empty(loc.permit_complexity) ? null : String(loc.permit_complexity).toLowerCase();
  if (level === 'low') return cellOf('meets', 'permit_low');
  if (level === 'medium' || level === 'high') return cellOf('caution', 'permit_level', { level });
  return cellOf('to_verify', 'no_data');
}

// Row 8 (Q4): a guest never receives an index value; a member gets the province's readiness_index or not_enough_data
function readiness(loc, readinessByProvince, signedIn) {
  if (!signedIn) return { index: null, reason: 'sign_in' };
  const r = readinessByProvince?.[loc.province_id] ?? readinessByProvince?.[Number(loc.province_id)];
  // the SC-18 link of the row (members only; Q4)
  const link = r?.slug ? { href: `/provinces/${r.slug}` } : {};
  if (!r || r.index === null || r.index === undefined) {
    return { index: null, components_used: r?.components_used ?? null, small_sample: r?.small_sample ?? false, reason: 'not_enough_data', ...link };
  }
  return { index: r.index, components_used: r.components_used, small_sample: r.small_sample, reason: null, ...link };
}

const isPublished = (loc) => flag(loc.published) === true && loc.intake_status === 'published';

/**
 * @param {object[]} locations loaded rows, in basket order (province_name and image_url added by the loader)
 * @param {object} query the SC-14 query of the address
 * @param {Record<number, {index:number|null, components_used:number, small_sample:boolean}>} readinessByProvince
 * @param {boolean} signedIn
 */
export function buildComparison(locations, query, readinessByProvince, signedIn) {
  const q = normaliseQuery(query);
  const scored = hasQuery(q);
  const columns = locations.map((loc) => ({
    slug: loc.slug,
    name_en: loc.name_en,
    name_vi: loc.name_vi,
    province: loc.province_name ?? null,
    image_url: loc.image_url ?? null,
    availability: loc.availability ?? null,
    published: isPublished(loc),
    // project mode (R5): the location's role on the project's shortlist, null when it is not on it
    shortlist_role: loc.shortlist_role ?? null,
    score: scored ? scoreLocation(loc, q).score : null
  }));
  const rowCells = {
    visual_fit: (l) => visualFit(l, q),
    crew: (l) => crew(l, q),
    night,
    truck: (l) => yesNo(l.truck_access, 'truck_yes', 'truck_no'),
    lodging: (l) => yesNo(l.lodging_20km, 'lodging_yes', 'lodging_no'),
    weather: (l) => weather(l, q),
    permit,
    province_readiness: (l) => readiness(l, readinessByProvince, signedIn)
  };
  const rows = ROW_KEYS.map((key) => ({ key, cells: locations.map(rowCells[key]) }));
  return { columns, rows, query: q };
}
