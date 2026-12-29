// T053 (specs/011-m3-compare; FR-017 row 8, FR-019, Q4, decisions 1–2): row 8 of the comparison reads
// v_province_readiness for a signed-in caller: the index (shown with 1 decimal), components_used and small_sample, or
// reason not_enough_data; never a method_pending state. Values come from the node:sqlite view and the seed CSVs.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';
import { seedData, expectedRows } from './province-oracle.js';

const LENA = '4ef79de6-8efb-58f7-8514-9c0532345ac4';
async function compare(qs, as = LENA) {
  const mod = await import('../../app/api/locations/compare/route.js');
  const before = process.env.MOCK_STAFF_USER_ID;
  if (as) process.env.MOCK_STAFF_USER_ID = as;
  try {
    const res = await mod.GET(new Request(`http://localhost:3000/api/locations/compare${qs}`, { headers: as ? { 'x-mock-role': 'vfda_staff' } : {} }), { params: {} });
    return res.json();
  } finally {
    if (before === undefined) delete process.env.MOCK_STAFF_USER_ID; else process.env.MOCK_STAFF_USER_ID = before;
  }
}
const row8 = (body) => body.rows.find((r) => r.key === 'province_readiness').cells;

beforeEach(() => closeDatabase());

test('the readiness map: one entry per province with index, components_used, small_sample and the SC-18 slug', async () => {
  const { provinceReadinessMap } = await import('../../lib/db/provinces.js');
  const map = await provinceReadinessMap([19, 30]);
  const e = Object.fromEntries(expectedRows(seedData()).map((r) => [r.province_id, r]));
  for (const id of [19, 30]) {
    const smallUsed = [1, 2, 3, 4].some((k) => e[id][`c${k}_n`] > 0 && e[id][`c${k}_small`]);
    assert.deepEqual(map[id], { index: e[id].readiness_index, components_used: e[id].components_used, small_sample: smallUsed, slug: e[id].slug });
  }
});

test('FR-017 row 8 for a member: not_enough_data with components_used from the view and a link to SC-18; no method_pending', async () => {
  const body = await compare('?ids=trang-an,cai-rang');
  const e = Object.fromEntries(expectedRows(seedData()).map((r) => [r.slug, r]));
  const [ta, cr] = row8(body);
  assert.deepEqual(ta, { index: null, components_used: e['ninh-binh'].components_used, small_sample: true, reason: 'not_enough_data', href: '/provinces/ninh-binh' });
  assert.equal(cr.reason, 'not_enough_data');
  assert.equal(cr.href, '/provinces/can-tho');
  assert.doesNotMatch(JSON.stringify(body.rows), /method_pending/);
});

test('row 8 with an index: shown rounded to 1 decimal by readinessText', async () => {
  const { buildComparison } = await import('../../lib/locations/compare.js');
  const { readinessText } = await import('../../app/locations/compare/compare-view.js');
  const { apiMessage: t } = await import('../../lib/i18n/index.js');
  const loc = { slug: 'x', name_en: 'X', province_id: 19, published: 'true', intake_status: 'published' };
  const table = buildComparison([loc], {}, { 19: { index: 71.25, components_used: 3, small_sample: false, slug: 'ninh-binh' } }, true);
  const cell = table.rows.find((r) => r.key === 'province_readiness').cells[0];
  assert.deepEqual(cell, { index: 71.25, components_used: 3, small_sample: false, reason: null, href: '/provinces/ninh-binh' });
  assert.equal(readinessText(t, cell, 'en').value, '71.3');
});

test('Q4: a guest still gets sign_in and no number, no link', async () => {
  const body = await compare('?ids=trang-an,cai-rang', null);
  for (const cell of row8(body)) assert.deepEqual(cell, { index: null, reason: 'sign_in' });
});
