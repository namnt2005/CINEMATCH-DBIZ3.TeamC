// The provincial readiness formula of specs/011-m3-compare research R8 / data-model §5, computed in JavaScript from
// seed rows (not a test file). The view tests compare v_province_readiness with this oracle. Seed files are found by
// table name, never by their NN prefix (build-log Entry 13).
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../../lib/db/client.js';

export function seedTable(name) {
  const dir = path.join('data', 'seed');
  const file = fs.readdirSync(dir).find((f) => new RegExp(`^\\d+_${name}\\.csv$`).test(f));
  if (!file) throw new Error(`No seed file for ${name}`);
  const [header, ...rows] = parseCsv(fs.readFileSync(path.join(dir, file), 'utf8'));
  return rows.filter((r) => r.length === header.length).map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] === '' ? null : r[i]])));
}

export const COMPLETENESS_COLUMNS = Object.freeze(['crew_capacity', 'airport_km', 'lodging_20km', 'truck_access', 'grid_power',
  'months_to_avoid', 'rainy_months', 'night_shooting_allowed', 'permit_complexity']);

const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

/** Today as YYYY-MM-DD (UTC), as the view reads it. */
export const today = () => new Date().toISOString().slice(0, 10);
/** The instant 12 months before now. */
export function monthsAgo(months, from = new Date()) {
  const d = new Date(from);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}

/**
 * One row per province: { c1_raw, c1_score, c1_n, …, c4_*, components_used, verified_locations, fresh_contact,
 * enough_data, readiness_index }. `data` = { province, location, organisation, province_notice, authority_contact }.
 */
export function expectedRows(data, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const freshFrom = monthsAgo(12, now).getTime();
  return data.province.map((p) => {
    const id = Number(p.province_id);
    const locs = data.location.filter((l) => Number(l.province_id) === id);
    const counted = locs.filter((l) => ['awaiting_contact', 'published'].includes(l.intake_status));
    const published = locs.filter((l) => l.intake_status === 'published');
    const c1_n = counted.length;
    const c2_n = published.length;
    const c1_raw = c1_n ? round((100 * c2_n) / c1_n, 1) : null;
    const c2_raw = c2_n
      ? round(published.reduce((s, l) => s + (100 * COMPLETENESS_COLUMNS.filter((c) => l[c] !== null && l[c] !== undefined).length) / 9, 0) / c2_n, 1)
      : null;
    const c3_n = data.organisation.filter((o) => o.org_status === 'active' && o.verified_until && o.verified_until >= day
      && JSON.parse(o.provinces).map(Number).includes(id)).length;
    const c3_raw = c3_n || null;
    const c3_score = c3_n ? Math.min(c3_n / 5, 1) * 100 : null;
    const downloaded = data.province_notice.filter((n) => Number(n.province_id) === id && n.delivery_status === 'downloaded');
    const c4_n = downloaded.length;
    const c4_raw = c4_n ? round((100 * downloaded.filter((n) => n.response).length) / c4_n, 1) : null;
    const locIds = new Set(locs.map((l) => l.location_id));
    const fresh_contact = data.authority_contact.some((c) => locIds.has(c.location_id) && c.verified_at && new Date(c.verified_at).getTime() >= freshFrom);
    const scores = [c1_raw, c2_raw, c3_score, c4_raw].filter((s) => s !== null);
    const components_used = scores.length;
    const enough_data = c2_n >= 5 && fresh_contact;
    const readiness_index = enough_data && components_used ? round(scores.reduce((s, x) => s + x * 25, 0) / (25 * components_used), 2) : null;
    return {
      province_id: id, slug: p.slug, name: p.name, region: p.region,
      c1_raw, c1_score: c1_raw, c1_n, c2_raw, c2_score: c2_raw, c2_n, c3_raw, c3_score, c3_n, c4_raw, c4_score: c4_raw, c4_n,
      c1_small: c1_n < 10, c2_small: c2_n < 10, c3_small: c3_n < 10, c4_small: c4_n < 10,
      components_used, verified_locations: c2_n, fresh_contact, enough_data, readiness_index
    };
  });
}

export function seedData() {
  return Object.fromEntries(['province', 'location', 'organisation', 'province_notice', 'authority_contact'].map((t) => [t, seedTable(t)]));
}

const BOOLS = ['c1_small', 'c2_small', 'c3_small', 'c4_small', 'fresh_contact', 'enough_data'];
const NUMS = ['c1_raw', 'c1_score', 'c1_n', 'c2_raw', 'c2_score', 'c2_n', 'c3_raw', 'c3_score', 'c3_n', 'c4_raw', 'c4_score', 'c4_n',
  'components_used', 'verified_locations', 'readiness_index', 'province_id'];

/** A view row as plain values: numbers (2 decimals), booleans; computed_at dropped. Works for SQLite and PGlite rows. */
export function normalise(row) {
  const out = { slug: row.slug, name: row.name, region: row.region };
  for (const k of NUMS) out[k] = row[k] === null || row[k] === undefined ? null : round(Number(row[k]), 2);
  for (const k of BOOLS) out[k] = row[k] === true || row[k] === 1 || row[k] === '1' || row[k] === 't' || row[k] === 'true';
  return out;
}
