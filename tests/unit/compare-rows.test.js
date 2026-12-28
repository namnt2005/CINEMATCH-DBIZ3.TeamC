// US-4 Scenario 1, FR-017, BR-003, decisions 6, 7, 12, research R4 (specs/011-m3-compare T018): buildComparison
// turns each location into the 8 rows of SC-17, every cell of rows 1–7 meets / caution / to_verify, never empty.
// Location values are read from the seed CSV (found by table name), never typed from the scenario text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCsv } from '../../lib/db/client.js';
import { scoreLocation } from '../../lib/scoring/engine.js';

const compare = () => import('../../lib/locations/compare.js');

const file = fs.readdirSync('data/seed').find((f) => /^\d+_location\.csv$/.test(f));
const [header, ...rows] = parseCsv(fs.readFileSync(`data/seed/${file}`, 'utf8'));
const seed = Object.fromEntries(rows.filter((r) => r.length === header.length)
  .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]]))).map((l) => [l.slug, l]));
const asLoaded = (slug) => ({ ...seed[slug], province_name: `province ${seed[slug].province_id}`, image_url: null });
const LOCS = ['trang-an', 'tam-coc', 'cai-rang'].map(asLoaded);
const QUERY = { scene_types: ['karst'], crew_size: 'o50', shoot_month: 9 };
const ORDER = ['visual_fit', 'crew', 'night', 'truck', 'lodging', 'weather', 'permit', 'province_readiness'];
const STATES = ['meets', 'caution', 'to_verify'];
const cell = (table, row, slug) => table.rows.find((r) => r.key === row).cells[table.columns.findIndex((c) => c.slug === slug)];

test('the seed rows this test reads exist', () => {
  for (const slug of ['trang-an', 'tam-coc', 'cai-rang']) assert.ok(seed[slug], `${slug} in ${file}`);
});

test('US-4 Sc1 / FR-017: exactly 8 rows in the fixed order, one column per location in order', async () => {
  const { buildComparison } = await compare();
  const table = buildComparison(LOCS, QUERY, {}, true);
  assert.deepEqual(table.rows.map((r) => r.key), ORDER);
  assert.deepEqual(table.columns.map((c) => c.slug), ['trang-an', 'tam-coc', 'cai-rang']);
  for (const r of table.rows) assert.equal(r.cells.length, 3, `${r.key} has a cell per column`);
});

test('US-4 Sc1 / SR-182: every cell of rows 1–7 is meets, caution or to_verify with a note key, never empty', async () => {
  const { buildComparison } = await compare();
  for (const query of [QUERY, {}, { shoot_month: 3 }]) {
    const table = buildComparison(LOCS, query, {}, false);
    for (const r of table.rows.slice(0, 7)) {
      for (const c of r.cells) {
        assert.ok(STATES.includes(c.state), `${r.key}: ${c.state}`);
        assert.match(c.note?.key || '', /^compare\.note\./, `${r.key} has a note key`);
      }
    }
  }
});

test('R4 rows 1 and 2: requested scene type present → meets, absent → caution; crew below the request → caution', async () => {
  const { buildComparison } = await compare();
  const table = buildComparison(LOCS, QUERY, {}, true);
  assert.ok(JSON.parse(seed['trang-an'].scene_types).includes('karst'));
  assert.ok(!JSON.parse(seed['cai-rang'].scene_types).includes('karst'));
  assert.equal(cell(table, 'visual_fit', 'trang-an').state, 'meets');
  assert.equal(cell(table, 'visual_fit', 'cai-rang').state, 'caution');
  assert.equal(seed['trang-an'].crew_capacity, '15_50');
  assert.equal(cell(table, 'crew', 'trang-an').state, 'caution');
  assert.equal(cell(buildComparison(LOCS, { crew_size: 'u15' }, {}, true), 'crew', 'trang-an').state, 'meets');
});

test('R4 row 3 (decision 6): night yes → meets, ask → caution, no → caution (not allowed)', async () => {
  const { buildComparison } = await compare();
  const table = buildComparison(LOCS, QUERY, {}, true);
  assert.equal(seed['cai-rang'].night_shooting_allowed, 'yes');
  assert.equal(seed['tam-coc'].night_shooting_allowed, 'ask');
  assert.equal(seed['trang-an'].night_shooting_allowed, 'no');
  assert.equal(cell(table, 'night', 'cai-rang').state, 'meets');
  assert.equal(cell(table, 'night', 'tam-coc').state, 'caution');
  assert.equal(cell(table, 'night', 'trang-an').state, 'caution');
  assert.notEqual(cell(table, 'night', 'tam-coc').note.key, cell(table, 'night', 'trang-an').note.key, 'ask and no read differently');
});

test('R4 rows 4, 5 and 7: truck and lodging true → meets, false → caution; permit low → meets, medium/high → caution', async () => {
  const { buildComparison } = await compare();
  const t = buildComparison(LOCS, QUERY, {}, true);
  assert.equal(seed['trang-an'].truck_access, 'true');
  assert.equal(cell(t, 'truck', 'trang-an').state, 'meets');
  assert.equal(cell(t, 'lodging', 'trang-an').state, 'meets');
  const noTruck = { ...asLoaded('trang-an'), slug: 'x', truck_access: 'false', lodging_20km: false };
  const t2 = buildComparison([noTruck], QUERY, {}, true);
  assert.equal(cell(t2, 'truck', 'x').state, 'caution');
  assert.equal(cell(t2, 'lodging', 'x').state, 'caution');
  assert.equal(seed['trang-an'].permit_complexity, 'high');
  assert.equal(seed['tam-coc'].permit_complexity, 'medium');
  assert.equal(cell(t, 'permit', 'trang-an').state, 'caution');
  assert.equal(cell(t, 'permit', 'tam-coc').state, 'caution');
  assert.equal(cell(t, 'permit', 'trang-an').note.vars?.level, 'high', 'the level is given as text');
  assert.equal(cell(buildComparison([{ ...noTruck, permit_complexity: 'low' }], QUERY, {}, true), 'permit', 'x').state, 'meets');
});

test('R4 row 6 (SR-183): month in months_to_avoid or rainy_months → caution; recorded and clear → meets', async () => {
  const { buildComparison } = await compare();
  const t = buildComparison(LOCS, QUERY, {}, true);
  assert.ok(JSON.parse(seed['trang-an'].months_to_avoid).includes(9));
  assert.ok(JSON.parse(seed['cai-rang'].rainy_months).includes(9));
  assert.equal(cell(t, 'weather', 'trang-an').state, 'caution');
  assert.equal(cell(t, 'weather', 'cai-rang').state, 'caution');
  const march = buildComparison(LOCS, { shoot_month: 3 }, {}, true);
  assert.ok(!JSON.parse(seed['trang-an'].rainy_months).includes(3) && !JSON.parse(seed['trang-an'].months_to_avoid).includes(3));
  assert.equal(cell(march, 'weather', 'trang-an').state, 'meets');
  // build-log §3 row 6: [] = none recorded (data present), null = no data yet
  assert.equal(seed['tam-coc'].rainy_months, '[]');
  assert.equal(cell(march, 'weather', 'tam-coc').state, 'meets');
});

test('BR-003: missing data → to_verify, and the column score equals the engine score for the same input', async () => {
  const { buildComparison } = await compare();
  const bare = { ...asLoaded('trang-an'), slug: 'bare', night_shooting_allowed: null, truck_access: '', lodging_20km: null,
    rainy_months: null, months_to_avoid: null, permit_complexity: null, crew_capacity: null, scene_types: null };
  const t = buildComparison([bare], QUERY, {}, true);
  for (const key of ['visual_fit', 'crew', 'night', 'truck', 'lodging', 'weather', 'permit']) {
    assert.equal(cell(t, key, 'bare').state, 'to_verify', `${key} without data`);
  }
  assert.equal(t.columns[0].score, scoreLocation(bare, QUERY).score);
  const full = buildComparison(LOCS, QUERY, {}, true);
  for (const loc of LOCS) assert.equal(full.columns.find((c) => c.slug === loc.slug).score, scoreLocation(loc, QUERY).score);
});

test('R4: no shooting month → weather to_verify; no scene type or crew requested → to_verify', async () => {
  const { buildComparison } = await compare();
  const t = buildComparison(LOCS, {}, {}, true);
  for (const slug of ['trang-an', 'tam-coc', 'cai-rang']) {
    assert.equal(cell(t, 'weather', slug).state, 'to_verify');
    assert.equal(cell(t, 'visual_fit', slug).state, 'to_verify');
    assert.equal(cell(t, 'crew', slug).state, 'to_verify');
  }
});

test('decision 7: no query → score null (shown —); a query → a number 0–100', async () => {
  const { buildComparison } = await compare();
  for (const c of buildComparison(LOCS, {}, {}, true).columns) assert.equal(c.score, null);
  for (const c of buildComparison(LOCS, { scene_types: [] }, {}, true).columns) assert.equal(c.score, null);
  for (const c of buildComparison(LOCS, QUERY, {}, true).columns) assert.ok(c.score >= 0 && c.score <= 100);
});

test('decision 12: availability is a label of the column, not a row; columns carry name, province, photo, published', async () => {
  const { buildComparison } = await compare();
  const t = buildComparison(LOCS, QUERY, {}, true);
  assert.ok(!t.rows.some((r) => r.key === 'availability'));
  const col = t.columns.find((c) => c.slug === 'tam-coc');
  assert.equal(col.availability, seed['tam-coc'].availability);
  assert.equal(col.name_en, seed['tam-coc'].name_en);
  assert.equal(col.name_vi, seed['tam-coc'].name_vi);
  assert.equal(col.province, 'province 19');
  assert.equal(col.image_url, null);
  assert.equal(col.published, true);
  assert.equal(buildComparison([{ ...asLoaded('cua-van') }], QUERY, {}, true).columns[0].published, false, 'BR-008');
});

test('Q4: row 8 for a guest is { index: null, reason: "sign_in" } with no index value', async () => {
  const { buildComparison } = await compare();
  const t = buildComparison(LOCS, QUERY, { 19: { index: 80, components_used: 4, small_sample: true } }, false);
  for (const c of t.rows[7].cells) assert.deepEqual(c, { index: null, reason: 'sign_in' });
  assert.doesNotMatch(JSON.stringify(t), /"index":80/);
});

test('decisions 1–2: row 8 for a member reads the province index, or not_enough_data', async () => {
  const { buildComparison } = await compare();
  const t = buildComparison(LOCS, QUERY, { 19: { index: 72.5, components_used: 3, small_sample: true } }, true);
  assert.deepEqual(cell(t, 'province_readiness', 'trang-an'), { index: 72.5, components_used: 3, small_sample: true, reason: null });
  const other = cell(t, 'province_readiness', 'cai-rang');
  assert.equal(other.index, null);
  assert.equal(other.reason, 'not_enough_data');
});
