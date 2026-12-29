// Pure parts of scripts/import-vfda-data.mjs (no I/O, tested offline in tests/unit/import-vfda-data.test.js).
// The rows come from scripts/lib/vfda-extract.py: { row, cells: { <header>: value } } for the sheets
// "Mẫu nhập Location", "Mẫu nhập Ảnh" and "Danh mục tỉnh". The 20 fields and the contact are checked by the SC-35
// validators (lib/admin/location-input.js), so an imported location obeys the same rules as one typed on SC-35.
import path from 'node:path';
import { validateLocationInput, validateContactInput, LOCATION_FIELDS } from '../../lib/admin/location-input.js';
import { slugFrom, RESERVED_SLUGS } from '../../lib/db/admin-shape.js';

export { LOCATION_FIELDS };
export const PUBLIC_BUCKET = 'public-media';
/** Kept in the run report next to each contact the run verifies (build-log §3: no column holds it yet). */
export const VERIFY_NOTE = 'Nhóm C đối chiếu nguồn công khai — VFDA xác minh lại';
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Unicode NFC, trimmed, inner spaces collapsed, lower case: how names from the sheets are compared. */
export const normName = (v) => String(v ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const cell = (cells, prefix) => {
  if (prefix in cells) return cells[prefix];
  const key = Object.keys(cells).find((k) => k.startsWith(prefix));
  return key ? cells[key] : undefined;
};

/** TRUE / True / true / 1 → true; FALSE / 0 → false; anything else stays as it is, so the validator refuses it. */
export function parseBool(v) {
  if (v === true || v === false) return v;
  if (v === 1 || v === 0) return v === 1;
  const s = String(v ?? '').trim().toLowerCase();
  if (s === 'true') return true;
  if (s === 'false') return false;
  return v ?? null;
}

/** "7,8" → [7, 8]; a single number → [n]; empty → null (no data yet; [] would mean "none", Clarifications Q3). */
export function parseMonths(v) {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const parts = typeof v === 'number' ? [v] : String(v).split(/[,;\s]+/).filter(Boolean);
  return parts.map((p) => Number(p));
}

/** "sea,karst, cave" → ['sea', 'karst', 'cave'] */
export const parseList = (v) => (v === null || v === undefined ? [] : String(v).split(',').map((s) => s.trim()).filter(Boolean));

const num = (v) => (v === null || v === undefined || v === '' ? null : typeof v === 'number' ? v : Number(String(v).replace(',', '.')));
const int = (v) => { const n = num(v); return n !== null && Number.isFinite(n) && Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : n; };
const text = (v) => (v === null || v === undefined ? null : String(v));

/** "Danh mục tỉnh" → Map(normalised name or slug → { province_id, name, slug }) */
export function provinceIndex(rows) {
  const index = new Map();
  for (const { cells } of rows) {
    const id = int(cells.province_id);
    if (!Number.isInteger(id)) continue;
    const entry = { province_id: id, name: text(cell(cells, 'Tên đơn vị')), slug: text(cell(cells, 'Slug')) };
    if (entry.name) index.set(normName(entry.name), entry);
    if (entry.slug) index.set(normName(entry.slug), entry);
  }
  return index;
}

/** "Mẫu nhập Ảnh" rows, cleaned: { row, name_en, slug, file, image_source, usage_right } */
export function imageRows(rows) {
  return rows.map(({ row, cells }) => ({
    row,
    name_en: text(cell(cells, 'Tên địa điểm (name_en)')),
    slug: text(cells.slug),
    file: text(cell(cells, 'Tên file / image_url')),
    image_source: text(cells.image_source),
    usage_right: text(cells.usage_right)
  }));
}

/** The slug of a location: the slug column of the photo sheet whose name_en matches, else made from name_en. */
export function slugFor(nameEn, images) {
  const match = images.find((i) => i.slug && normName(i.name_en) === normName(nameEn));
  return match ? { slug: match.slug.trim(), from: 'photo sheet' } : { slug: slugFrom(nameEn), from: 'name_en' };
}

/** A slug the site can serve: kebab case, ≤ 160 characters, not a reserved route name (build-log §3 row 106). */
export function slugProblem(slug) {
  if (!slug) return 'no slug';
  if (slug.length > 160 || !SLUG.test(slug)) return `slug "${slug}" is not lower-case kebab case`;
  if (RESERVED_SLUGS.includes(slug)) return `slug "${slug}" is a reserved route name`;
  return null;
}

/**
 * One row of "Mẫu nhập Location" → { row, slug, fields (the 20, validated), contact (validated or null), errors }.
 * provinces: provinceIndex(...); images: imageRows(...).
 */
export function locationFromRow({ row, cells }, { provinces, images }) {
  const errors = [];
  const provinceName = cell(cells, 'Tỉnh/thành');
  const province = provinces.get(normName(provinceName));
  if (!province) errors.push(`province "${provinceName ?? ''}" is not in "Danh mục tỉnh"`);
  const raw = {
    name_vi: text(cells.name_vi), name_en: text(cells.name_en), province_id: province ? province.province_id : null,
    district: text(cells.district), lat: num(cells.lat), lng: num(cells.lng), airport_km: int(cells.airport_km),
    scene_types: parseList(cells.scene_types), desc_vi: text(cells.desc_vi), desc_en: text(cells.desc_en),
    crew_capacity: text(cells.crew_capacity), lodging_20km: parseBool(cells.lodging_20km),
    grid_power: parseBool(cells.grid_power), truck_access: parseBool(cells.truck_access),
    months_to_avoid: parseMonths(cells.months_to_avoid), permit_complexity: text(cells.permit_complexity),
    restriction_note: text(cells.restriction_note), availability: text(cells.availability),
    night_shooting_allowed: text(cells.night_shooting_allowed), rainy_months: parseMonths(cells.rainy_months)
  };
  const checked = validateLocationInput(raw, { provinceIds: [...provinces.values()].map((p) => p.province_id) });
  for (const [field, message] of Object.entries(checked.errors)) {
    if (field === 'province_id' && !province) continue;
    errors.push(`${field}: ${message}`);
  }
  const { slug, from } = raw.name_en ? slugFor(raw.name_en, images) : { slug: null, from: null };
  const problem = slugProblem(slug);
  if (problem) errors.push(problem);

  const contactRaw = {
    authority_name: text(cells.authority_name), contact_name: text(cells.contact_name),
    contact_phone: text(cells.contact_phone), contact_email: text(cells.contact_email)
  };
  let contact = null;
  const contactErrors = [];
  if (Object.values(contactRaw).some((v) => v !== null && v.trim() !== '')) {
    const c = validateContactInput(contactRaw);
    if (c.ok) contact = { ...c.value, contact_email: c.value.contact_email || null };
    else for (const [field, message] of Object.entries(c.errors)) contactErrors.push(`${field}: ${message}`);
  }
  return { row, slug, slugFrom: from, fields: checked.value, contact, errors, contactErrors };
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const sortMonths = (v) => (Array.isArray(v) ? [...v].map(Number).sort((x, y) => x - y) : v ?? null);

/** The fields whose stored value differs from the sheet (numeric, boolean and JSON columns compared by value). */
export function changedFields(current, fields) {
  const changed = {};
  for (const key of LOCATION_FIELDS) {
    if (!(key in fields)) continue;
    let a = current[key];
    let b = fields[key];
    if (['lat', 'lng', 'airport_km', 'province_id'].includes(key)) { a = a === null || a === undefined ? null : Number(a); b = b === null ? null : Number(b); }
    if (['lodging_20km', 'grid_power', 'truck_access'].includes(key)) { a = a === true || a === 'true'; b = b === true; }
    if (['months_to_avoid', 'rainy_months'].includes(key)) { a = sortMonths(typeof a === 'string' ? JSON.parse(a) : a); b = sortMonths(b); }
    if (key === 'scene_types') { a = typeof a === 'string' ? JSON.parse(a) : a; }
    if (typeof a === 'string' || typeof b === 'string') { a = a ?? null; b = b ?? null; }
    if (!same(a, b)) changed[key] = fields[key];
  }
  return changed;
}

/** True when the stored contact differs from the sheet (any of the four fields). */
export function contactChanged(current, contact) {
  if (!current) return true;
  return ['authority_name', 'contact_name', 'contact_phone', 'contact_email'].some((k) => (current[k] ?? null) !== (contact[k] ?? null));
}

/** locations/<slug>/01.jpg, 02.jpg … in the bucket public-media */
export const objectPath = (slug, n = 1) => `locations/${slug}/${String(n).padStart(2, '0')}.jpg`;

/** The public URL of an object of public-media, as Supabase Storage serves it. */
export const publicImageUrl = (supabaseUrl, object) =>
  `${String(supabaseUrl).replace(/\/+$/, '')}/storage/v1/object/public/${PUBLIC_BUCKET}/${object.split('/').map(encodeURIComponent).join('/')}`;

/**
 * The photo file named in the sheet ("Miền Bắc/ha-long-bay-01.jpg"), inside photosDir only. Tries the name as written,
 * its NFD form (macOS file names) and the other JPEG extension (.jpg ↔ .jpeg). exists(path) → boolean.
 * Returns { file } or { error }.
 */
export function resolvePhoto(photosDir, relative, exists) {
  if (!relative) return { error: 'no file name in "Tên file / image_url"' };
  const rel = String(relative).trim().replace(/^\.\/+/, '');
  if (/^[a-z]+:\/\//i.test(rel)) return { error: `"${rel}" is a URL, not a file of the photo folder` };
  if (!/\.(jpe?g)$/i.test(rel)) return { error: `"${rel}" is not a .jpg or .jpeg file` };
  const root = path.resolve(photosDir);
  const swap = (p) => (/\.jpeg$/i.test(p) ? p.replace(/\.jpeg$/i, '.jpg') : p.replace(/\.jpg$/i, '.jpeg'));
  const tries = [];
  for (const form of [rel.normalize('NFC'), rel.normalize('NFD')]) tries.push(form, swap(form));
  for (const candidate of [...new Set(tries)]) {
    const full = path.resolve(root, candidate);
    if (full !== root && !full.startsWith(root + path.sep)) return { error: `"${rel}" is outside the photo folder` };
    if (exists(full)) return { file: full };
  }
  return { error: `file "${rel}" not found in the photo folder (.jpg or .jpeg)` };
}

/** Parses the command line. Returns { ok, xlsx, photos, dryRun, verifyContacts, staffEmail, force } or { ok: false, error }. */
export function parseArgs(argv) {
  const out = { dryRun: false, verifyContacts: false, staffEmail: null, force: false, positional: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') out.dryRun = true;
    else if (a === '--verify-contacts') out.verifyContacts = true;
    else if (a === '--force') out.force = true;
    else if (a === '--staff-email') { out.staffEmail = argv[i + 1] || null; i += 1; }
    else if (a.startsWith('--staff-email=')) out.staffEmail = a.slice('--staff-email='.length) || null;
    else if (a.startsWith('--')) return { ok: false, error: `unknown option ${a}` };
    else out.positional.push(a);
  }
  if (out.positional.length !== 2) return { ok: false, error: 'give the workbook (.xlsx) and the photo folder' };
  if (!out.dryRun && !out.staffEmail) return { ok: false, error: '--staff-email <email> is required to write (the account that saves, verifies and approves)' };
  if (out.verifyContacts && !out.staffEmail) return { ok: false, error: '--verify-contacts needs --staff-email <email>' };
  const [xlsx, photos] = out.positional;
  return { ok: true, xlsx, photos, dryRun: out.dryRun, verifyContacts: out.verifyContacts, staffEmail: out.staffEmail, force: out.force };
}

/** The final report as text lines: counts, then every refused row with its reason. No contact detail is printed. */
export function formatReport(r, { dryRun = false } = {}) {
  const would = dryRun ? ' (dry run: nothing written)' : '';
  if (r.offline) {
    // Dry run without SUPABASE_DB_URL: the rows and photos are checked, the database is not read
    const lines = [`Import VFDA data${would}, offline (SUPABASE_DB_URL not set: created / updated not known)`,
      `  locations ready: ${r.offline.locations}`, `  photos ready (shrunk): ${r.offline.photos}`];
    for (const n of r.notices) lines.push(`    - ${n}`);
    lines.push(`  rows with errors: ${r.errors.length}`);
    for (const e of r.errors) lines.push(`    - ${e.sheet} row ${e.row}${e.slug ? ` (${e.slug})` : ''}: ${e.reason}`);
    return lines;
  }
  const lines = [
    `Import VFDA data${would}`,
    `  locations: ${r.created.length} created, ${r.updated.length} updated, ${r.unchanged.length} unchanged, ${r.published.length} published`,
    `  contacts: ${r.contactsSaved.length} saved, ${r.contactsVerified.length} verified${r.contactsVerified.length ? ` (note: "${VERIFY_NOTE}")` : ''}`,
    `  photos: ${r.uploaded.length} uploaded, ${r.photosKept.length} already in the bucket, ${r.approved.length} approved`
  ];
  if (r.notices.length) {
    lines.push(`  notices (${r.notices.length}):`);
    for (const n of r.notices) lines.push(`    - ${n}`);
  }
  lines.push(`  rows with errors: ${r.errors.length}`);
  for (const e of r.errors) lines.push(`    - ${e.sheet} row ${e.row}${e.slug ? ` (${e.slug})` : ''}: ${e.reason}`);
  return lines;
}

export const emptyReport = () => ({
  created: [], updated: [], unchanged: [], published: [], contactsSaved: [], contactsVerified: [],
  uploaded: [], photosKept: [], approved: [], errors: [], notices: [], offline: null
});
