import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';
import { seedTable } from '../unit/province-oracle.js';

// T051 (specs/011-m3-compare contracts/province-api.contract.md; FR-019, FR-020, BR-006, BR-007, decisions 3, 4, 15).
// A member is played by x-mock-role vfda_staff with MOCK_STAFF_USER_ID; a guest sends no header.
const ROUTE = '../../app/api/provinces/[slug]/route.js';
const LENA = '4ef79de6-8efb-58f7-8514-9c0532345ac4';

async function get(slug, as = LENA) {
  const mod = await import(ROUTE);
  const before = process.env.MOCK_STAFF_USER_ID;
  if (as) process.env.MOCK_STAFF_USER_ID = as;
  try {
    return await mod.GET(new Request(`http://localhost:3000/api/provinces/${encodeURIComponent(slug)}`, { headers: as ? { 'x-mock-role': 'vfda_staff' } : {} }), { params: { slug } });
  } finally {
    if (before === undefined) delete process.env.MOCK_STAFF_USER_ID; else process.env.MOCK_STAFF_USER_ID = before;
  }
}
const today = () => new Date().toISOString().slice(0, 10);

describe('GET /api/provinces/:slug on node:sqlite (T051)', () => {
  beforeEach(() => closeDatabase());

  test('decision 3: a guest gets 401 UNAUTHENTICATED with no province, readiness or component field', async () => {
    const res = await get('ninh-binh', null);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.error, 'UNAUTHENTICATED');
    for (const k of ['province', 'readiness', 'components', 'index', 'featured', 'suppliers', 'region_peers', 'location_count']) assert.ok(!(k in body), k);
    assert.doesNotMatch(JSON.stringify(body), /Ninh Bình|verified_locations/);
  });

  test('signed in: 200 with the contract shape; 4 components in order; trend hidden; method link', async () => {
    const res = await get('ninh-binh');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(Object.keys(body).sort(), ['featured', 'location_count', 'locations_href', 'province', 'readiness', 'region_peers', 'suppliers']);
    assert.deepEqual(body.province, { slug: 'ninh-binh', name: 'Ninh Bình', region: 'north', merged_from: ['Ninh Bình', 'Hà Nam', 'Nam Định'] });
    const published = seedTable('location').filter((l) => l.province_id === '19' && l.intake_status === 'published');
    assert.equal(body.location_count, published.length);
    assert.equal(body.locations_href, '/locations?provinces=19', 'SC-18 #5: SC-14 filtered by province (use-filter-state provinces=<id>)');
    const r = body.readiness;
    assert.deepEqual(r.components.map((c) => c.key), ['verified_locations', 'data_completeness', 'verified_partners', 'province_response']);
    for (const c of r.components) assert.deepEqual(Object.keys(c).sort(), ['key', 'n', 'raw', 'score', 'small_sample']);
    assert.equal(r.index, null, 'US-5 Sc2');
    assert.equal(r.enough_data, false);
    assert.equal(r.reason, 'not_enough_data');
    assert.deepEqual(r.condition, { verified_locations: published.length, min_verified_locations: 5, fresh_contact: r.condition.fresh_contact, contact_window_months: 12 });
    assert.equal(typeof r.condition.fresh_contact, 'boolean');
    assert.deepEqual(r.trend, { shown: false, reason: 'not_enough_history' });
    assert.equal(r.method_href, '/provinces/method');
    assert.ok(r.computed_at);
  });

  test('a component with n = 0 has raw and score null (Hải Phòng C1, C2)', async () => {
    const body = await (await get('hai-phong')).json();
    const [c1, c2] = body.readiness.components;
    assert.deepEqual([c1.raw, c1.score, c1.n], [null, null, 0]);
    assert.deepEqual([c2.raw, c2.score, c2.n], [null, null, 0]);
    assert.equal(c1.small_sample, true);
  });

  test('unknown slug → 404; an old name (Quảng Nam) → 308 to Đà Nẵng with from=, also for a guest (BR-006)', async () => {
    assert.equal((await get('atlantis')).status, 404);
    for (const as of [LENA, null]) {
      const res = await get('quang-nam', as);
      assert.equal(res.status, 308);
      const to = new URL(res.headers.get('location'), 'http://localhost:3000');
      assert.equal(to.pathname, '/api/provinces/da-nang');
      assert.equal(to.searchParams.get('from'), 'Quảng Nam');
    }
  });

  test('decision 15: featured ≤ 4, published, by distinct interested projects then name (from the seed CSV)', async () => {
    const body = await (await get('ninh-binh')).json();
    const interest = seedTable('location_interest');
    const expected = seedTable('location').filter((l) => l.province_id === '19' && l.intake_status === 'published')
      .map((l) => ({ slug: l.slug, name_en: l.name_en, name_vi: l.name_vi, interested_projects: new Set(interest.filter((i) => i.location_id === l.location_id).map((i) => i.project_id)).size }))
      .sort((a, b) => b.interested_projects - a.interested_projects || a.name_en.localeCompare(b.name_en)).slice(0, 4);
    assert.deepEqual(body.featured, expected);
  });

  test('suppliers: active with a valid badge serving the province; region peers: same region, other provinces', async () => {
    const body = await (await get('ninh-binh')).json();
    const expected = seedTable('organisation').filter((o) => o.org_status === 'active' && o.verified_until && o.verified_until >= today() && JSON.parse(o.provinces).map(Number).includes(19))
      .map((o) => ({ slug: o.slug, name: o.org_name })).sort((a, b) => a.name.localeCompare(b.name));
    assert.deepEqual(body.suppliers, expected);
    const peers = seedTable('province').filter((p) => p.region === 'north' && p.slug !== 'ninh-binh').map((p) => p.slug).sort();
    assert.deepEqual(body.region_peers.map((p) => p.slug).sort(), peers);
    for (const p of body.region_peers) assert.deepEqual(Object.keys(p).sort(), ['enough_data', 'index', 'name', 'slug']);
  });
});
