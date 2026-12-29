// Live fix 3 (Nam Tran, 29/12/2026): scripts/import-vfda-data.mjs loads the VFDA workbook into Supabase. These tests
// cover its pure parts (scripts/lib/vfda-import.mjs) with made-up rows: no real place contact, name, phone or e-mail.
// Province names and ids come from the seed CSV, found by table name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../../lib/db/client.js';
import {
  parseArgs, parseBool, parseMonths, provinceIndex, imageRows, locationFromRow, changedFields, contactChanged,
  objectPath, publicImageUrl, resolvePhoto, slugProblem, formatReport, emptyReport, VERIFY_NOTE
} from '../../scripts/lib/vfda-import.mjs';

function seedTable(table) {
  const file = fs.readdirSync('data/seed').find((f) => new RegExp(`^\\d+_${table}\\.csv$`).test(f));
  const [head, ...rows] = parseCsv(fs.readFileSync(path.join('data/seed', file), 'utf8'));
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const PROVINCES = seedTable('province');
const P = PROVINCES[0];
const provinceRows = PROVINCES.map((p, i) => ({ row: i + 2, cells: { province_id: Number(p.province_id), 'Tên đơn vị': p.name, Slug: p.slug } }));
const provinces = provinceIndex([...provinceRows, { row: 99, cells: { province_id: 'Nguồn: ghi chú' } }]);

const IMAGES = imageRows([
  { row: 5, cells: { STT: 1, 'Tên địa điểm (name_en)': 'Test Bay', slug: 'test-bay', 'Tên file / image_url đề xuất': 'Miền Bắc/test-bay-01.jpg',
    image_source: 'https://commons.example.org/x', usage_right: 'CC BY 4.0 – tác giả: Sample Author' } }
]);

const ROW = {
  row: 8,
  cells: {
    STT: 1, name_vi: 'Vịnh Thử', name_en: 'Test Bay', 'Tỉnh/thành (province)': P.name, district: 'Quận Thử', lat: 20.9, lng: 107.2,
    airport_km: 33.0, scene_types: 'sea, karst', desc_vi: 'Mô tả thử.', desc_en: 'A test description.', crew_capacity: 'o50',
    lodging_20km: 'TRUE', grid_power: true, truck_access: 'FALSE', months_to_avoid: '7,8', permit_complexity: 'high',
    restriction_note: null, availability: 'survey_in_progress', night_shooting_allowed: 'ask', rainy_months: '5,6,7',
    authority_name: 'Ban Quản lý Thử', contact_name: 'Contact Person', contact_phone: '+84 000 000 000', contact_email: 'contact@example.vn'
  }
};

test('live fix 3: the command line — writing needs --staff-email; a dry run does not', () => {
  assert.equal(parseArgs(['a.xlsx', 'photos', '--dry-run']).ok, true);
  assert.match(parseArgs(['a.xlsx', 'photos']).error, /--staff-email/);
  const full = parseArgs(['a.xlsx', 'photos', '--verify-contacts', '--staff-email', 'staff@example.vn']);
  assert.deepEqual([full.ok, full.verifyContacts, full.staffEmail, full.dryRun], [true, true, 'staff@example.vn', false]);
  assert.match(parseArgs(['a.xlsx', 'photos', '--dry-run', '--verify-contacts']).error, /--staff-email/);
  assert.match(parseArgs(['a.xlsx']).error, /workbook/);
  assert.match(parseArgs(['a.xlsx', 'p', '--nope']).error, /unknown option/);
});

test('live fix 3: cell values — booleans, month lists (empty = no data, null), province index skips the note row', () => {
  assert.deepEqual([parseBool('TRUE'), parseBool('True'), parseBool(true), parseBool('FALSE'), parseBool(false)], [true, true, true, false, false]);
  assert.equal(parseBool('Có'), 'Có'); // left as is: the SC-35 validator refuses it
  assert.deepEqual(parseMonths('7,8'), [7, 8]);
  assert.deepEqual(parseMonths(9), [9]);
  assert.equal(parseMonths(null), null);
  assert.equal(parseMonths(''), null);
  assert.equal(new Set([...provinces.values()].map((p) => p.province_id)).size, PROVINCES.length);
  assert.equal(provinces.get(P.name.toLowerCase()).province_id, Number(P.province_id));
});

test('live fix 3: a location row → the 20 SC-35 fields, slug from the photo sheet, the contact', () => {
  const r = locationFromRow(ROW, { provinces, images: IMAGES });
  assert.deepEqual(r.errors, []);
  assert.equal(r.slug, 'test-bay');
  assert.equal(r.slugFrom, 'photo sheet');
  assert.equal(Object.keys(r.fields).length, 20);
  assert.equal(r.fields.province_id, Number(P.province_id));
  assert.equal(r.fields.airport_km, 33);
  assert.deepEqual(r.fields.scene_types, ['sea', 'karst']);
  assert.deepEqual([r.fields.lodging_20km, r.fields.grid_power, r.fields.truck_access], [true, true, false]);
  assert.deepEqual(r.fields.months_to_avoid, [7, 8]);
  assert.deepEqual(r.fields.rainy_months, [5, 6, 7]);
  assert.equal(r.contact.contact_email, 'contact@example.vn');
});

test('live fix 3: refused rows say why — unknown province, scene type, coordinates; slug made from name_en otherwise', () => {
  const bad = locationFromRow({ row: 9, cells: { ...ROW.cells, name_en: 'Other Place', 'Tỉnh/thành (province)': 'Không có', scene_types: 'moon', lat: 30 } }, { provinces, images: IMAGES });
  assert.equal(bad.slug, 'other-place');
  assert.equal(bad.slugFrom, 'name_en');
  assert.ok(bad.errors.some((e) => /province "Không có"/.test(e)));
  assert.ok(bad.errors.some((e) => /^scene_types:/.test(e)));
  assert.ok(bad.errors.some((e) => /^lat:/.test(e)));
  assert.match(slugProblem('compare'), /reserved/);
  assert.match(slugProblem('Bad Slug'), /kebab/);
  assert.equal(slugProblem('ha-long-bay'), null);
});

test('live fix 3: a contact with a bad e-mail is not stored; no contact at all is allowed (stays awaiting contact)', () => {
  const r = locationFromRow({ row: 10, cells: { ...ROW.cells, contact_email: 'not-an-email' } }, { provinces, images: IMAGES });
  assert.equal(r.contact, null);
  assert.ok(r.contactErrors.some((e) => /^contact_email:/.test(e)));
  const none = locationFromRow({ row: 11, cells: { ...ROW.cells, authority_name: null, contact_name: null, contact_phone: null, contact_email: null } }, { provinces, images: IMAGES });
  assert.equal(none.contact, null);
  assert.deepEqual(none.contactErrors, []);
});

test('live fix 3: idempotent — only changed fields are sent again; a same contact is not saved again', () => {
  const r = locationFromRow(ROW, { provinces, images: IMAGES });
  const stored = { ...r.fields, lat: '20.900000', lng: '107.200000', months_to_avoid: [8, 7], scene_types: ['sea', 'karst'], restriction_note: null };
  assert.deepEqual(changedFields(stored, r.fields), {});
  assert.deepEqual(Object.keys(changedFields({ ...stored, availability: 'open', desc_en: 'Old' }, r.fields)).sort(), ['availability', 'desc_en']);
  assert.equal(contactChanged({ ...r.contact }, r.contact), false);
  assert.equal(contactChanged({ ...r.contact, contact_phone: '+84 111' }, r.contact), true);
  assert.equal(contactChanged(null, r.contact), true);
});

test('live fix 3: photo files — inside the folder only, .jpg or .jpeg, NFD names; object path and public URL', () => {
  const root = path.resolve('/photos');
  const files = new Set([path.join(root, 'Miền Bắc/a-01.jpeg'), path.join(root, 'Miền Nam'.normalize('NFD'), 'b-01.jpg')]);
  const exists = (p) => files.has(p);
  assert.equal(resolvePhoto(root, 'Miền Bắc/a-01.jpg', exists).file, path.join(root, 'Miền Bắc/a-01.jpeg'));
  assert.equal(resolvePhoto(root, 'Miền Nam/b-01.jpg', exists).file, path.join(root, 'Miền Nam'.normalize('NFD'), 'b-01.jpg'));
  assert.match(resolvePhoto(root, '../etc/x.jpg', exists).error, /outside/);
  assert.match(resolvePhoto(root, 'Miền Bắc/c.png', exists).error, /\.jpg or \.jpeg/);
  assert.match(resolvePhoto(root, 'Miền Bắc/missing-01.jpg', exists).error, /not found/);
  assert.equal(objectPath('ha-long-bay'), 'locations/ha-long-bay/01.jpg');
  assert.equal(publicImageUrl('https://abc.supabase.co/', 'locations/ha-long-bay/01.jpg'),
    'https://abc.supabase.co/storage/v1/object/public/public-media/locations/ha-long-bay/01.jpg');
});

test('live fix 3: the report counts each outcome and lists every refused row with its reason, no contact detail', () => {
  const r = emptyReport();
  r.created.push('test-bay'); r.published.push('test-bay'); r.contactsVerified.push('test-bay'); r.uploaded.push('locations/test-bay/01.jpg');
  r.errors.push({ sheet: 'Mẫu nhập Ảnh', row: 7, slug: 'x', reason: 'file "x.jpg" not found in the photo folder (.jpg or .jpeg)' });
  const text = formatReport(r).join('\n');
  assert.match(text, /1 created, 0 updated, 0 unchanged, 1 published/);
  assert.match(text, /1 uploaded/);
  assert.ok(text.includes(VERIFY_NOTE));
  assert.match(text, /Mẫu nhập Ảnh row 7 \(x\): file "x\.jpg" not found/);
  assert.match(formatReport(emptyReport(), { dryRun: true })[0], /dry run/);
  const offline = formatReport({ ...emptyReport(), offline: { locations: 50, photos: 49 } }, { dryRun: true }).join('\n');
  assert.match(offline, /offline/);
  assert.match(offline, /locations ready: 50/);
  assert.match(offline, /photos ready \(shrunk\): 49/);
});

test('live fix 3: the script keeps the workbook JSON in the OS temporary folder, removes it, and goes through the SC-35 functions', () => {
  const src = fs.readFileSync('scripts/import-vfda-data.mjs', 'utf8');
  assert.match(src, /fs\.mkdtempSync\(path\.join\(os\.tmpdir\(\)/);
  assert.match(src, /fs\.rmSync\(tmp, \{ recursive: true, force: true \}\)/);
  for (const fn of ['app_admin_save_location', 'app_admin_save_contact', 'app_admin_verify_contact', 'app_admin_publish_location', 'app_decide_moderation']) {
    assert.ok(src.includes(`'${fn}'`), fn);
  }
  assert.match(src, /'sips', \['-Z', '1600'/);
  assert.match(src, /'formatOptions', '80'/);
  assert.doesNotMatch(src, /UPDATE public\.location SET (intake_status|published)/); // never around the BR-004 trigger
  const py = fs.readFileSync('scripts/lib/vfda-extract.py', 'utf8');
  for (const sheet of ['Mẫu nhập Location', 'Mẫu nhập Ảnh', 'Danh mục tỉnh']) assert.ok(py.includes(sheet), sheet);
  assert.match(py, /"VÍ DỤ"|ví dụ/);
});
