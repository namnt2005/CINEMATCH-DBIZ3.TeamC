import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';
import { fakeSupabase, useFakes, resetFakes } from './supabase-fake.js';

// T019 (specs/011-m3-compare): GET /api/locations/compare (contracts/compare-api.contract.md, research R1–R5).
// FR-016, FR-017, BR-003, BR-005, BR-008, Q4. Role from x-mock-role (NODE_ENV=test only). Imported per call.
const ROUTE = '../../app/api/locations/compare/route.js';
const ORDER = ['visual_fit', 'crew', 'night', 'truck', 'lodging', 'weather', 'permit', 'province_readiness'];

async function get(qs = '', role = null) {
  const mod = await import(ROUTE);
  const headers = role ? { 'x-mock-role': role } : {};
  return mod.GET(new Request(`http://localhost:3000/api/locations/compare${qs}`, { headers }), { params: {} });
}

describe('GET /api/locations/compare on node:sqlite (T019)', () => {
  beforeEach(() => closeDatabase());

  test('FR-016 / FR-017: 200 { columns, rows, dropped, context } for 3 published slugs, 8 rows in order', async () => {
    const res = await get('?ids=trang-an,tam-coc,cai-rang');
    assert.equal(res.status, 200);
    const body = await res.json();
    for (const key of ['columns', 'rows', 'dropped', 'context']) assert.ok(key in body, key);
    assert.deepEqual(body.columns.map((c) => c.slug), ['trang-an', 'tam-coc', 'cai-rang']);
    assert.deepEqual(body.rows.map((r) => r.key), ORDER);
    assert.deepEqual(body.dropped, []);
    for (const r of body.rows.slice(0, 7)) for (const c of r.cells) assert.ok(['meets', 'caution', 'to_verify'].includes(c.state));
    const trangAn = body.columns[0];
    assert.equal(trangAn.image_url, 'https://storage.cinematch.example/locations/trang-an/01.jpg', 'first approved photo');
    assert.equal(trangAn.province, 'Ninh Bình');
    assert.equal(trangAn.published, true);
  });

  test('decision 7: score null without a query; numbers with the SC-14 query (month as shoot_month or month)', async () => {
    const plain = await (await get('?ids=trang-an,tam-coc')).json();
    assert.ok(plain.columns.every((c) => c.score === null));
    for (const qs of ['?ids=trang-an,tam-coc&scene_types=karst&crew_size=15_50&shoot_month=9', '?ids=trang-an,tam-coc&scene_types=karst&crew_size=15_50&month=9']) {
      const body = await (await get(qs)).json();
      assert.ok(body.columns.every((c) => Number.isInteger(c.score) && c.score >= 0 && c.score <= 100), qs);
      assert.equal(body.rows.find((r) => r.key === 'weather').cells[0].state, 'caution', 'month 9 is to be avoided at Tràng An');
      assert.equal(body.context.shoot_month, 9);
    }
  });

  test('R2: more than 4 ids → 422 TOO_MANY_LOCATIONS with nothing else returned', async () => {
    const res = await get('?ids=trang-an,tam-coc,cai-rang,ha-long,phong-nha');
    assert.equal(res.status, 422);
    const body = await res.json();
    assert.equal(body.error, 'TOO_MANY_LOCATIONS');
    assert.ok(!('columns' in body) && !('rows' in body));
  });

  test('contract: neither ids nor project → 400 NO_LOCATIONS', async () => {
    for (const qs of ['', '?ids=', '?ids=,,']) {
      const res = await get(qs);
      assert.equal(res.status, 400, qs);
      assert.equal((await res.json()).error, 'NO_LOCATIONS');
    }
  });

  test('BR-008: unknown and unpublished slugs go into dropped with reason not_found', async () => {
    const body = await (await get('?ids=trang-an,cua-van,mui-ne,no-such-place')).json();
    assert.deepEqual(body.columns.map((c) => c.slug), ['trang-an']);
    assert.deepEqual(body.dropped, [
      { slug: 'cua-van', reason: 'not_found' },
      { slug: 'mui-ne', reason: 'not_found' },
      { slug: 'no-such-place', reason: 'not_found' }
    ]);
  });

  test('Q4: a guest gets row 8 { index: null, reason: "sign_in" }; a member gets an index field and a reason', async () => {
    const guest = await (await get('?ids=trang-an,cai-rang')).json();
    for (const c of guest.rows[7].cells) assert.deepEqual(c, { index: null, reason: 'sign_in' });
    const member = await (await get('?ids=trang-an,cai-rang', 'vfda_staff')).json();
    for (const c of member.rows[7].cells) {
      assert.ok('index' in c && 'reason' in c);
      assert.notEqual(c.reason, 'sign_in');
    }
    for (const key of ['columns', 'dropped']) assert.deepEqual(member[key], guest[key], `${key} is the same for guests and members`);
  });

  test('BR-005: no authority contact field is ever returned', async () => {
    const text = JSON.stringify(await (await get('?ids=trang-an,tam-coc,cai-rang', 'vfda_staff')).json());
    for (const field of ['contact_name', 'contact_phone', 'contact_email', 'phone', 'email', 'authority']) {
      assert.ok(!text.includes(`"${field}`), field);
    }
  });
});

describe('GET /api/locations/compare on Supabase (fakes, T019)', () => {
  afterEach(() => resetFakes());

  test('FR-016: published slugs from the location table, first approved photo, unknown slugs dropped', async () => {
    const loc = (slug, extra = {}) => ({
      location_id: `id-${slug}`, slug, province_id: 19, name_vi: `VI ${slug}`, name_en: `EN ${slug}`, scene_types: ['karst'],
      crew_capacity: '15_50', lodging_20km: true, grid_power: true, truck_access: true, airport_km: 90, months_to_avoid: [9],
      rainy_months: [6, 7], permit_complexity: 'low', availability: 'open', night_shooting_allowed: 'yes',
      intake_status: 'published', published: true, province: { name: 'Ninh Bình', slug: 'ninh-binh', region: 'north' }, ...extra
    });
    const db = fakeSupabase({ tables: {
      location: [loc('a'), loc('b'), loc('hidden', { intake_status: 'unpublished', published: false })],
      location_image: [
        { image_url: 'https://x/b-2.jpg', location_id: 'id-b', status: 'approved' },
        { image_url: 'https://x/b-1.jpg', location_id: 'id-b', status: 'pending' },
        { image_url: 'https://x/b-3.jpg', location_id: 'id-b', status: 'approved' }
      ]
    } });
    await useFakes({ user: db, admin: db });
    const res = await get('?ids=b,a,hidden,zzz');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.columns.map((c) => c.slug), ['b', 'a'], 'address order kept');
    assert.equal(body.columns[0].image_url, 'https://x/b-2.jpg');
    assert.equal(body.columns[1].image_url, null);
    assert.equal(body.columns[0].province, 'Ninh Bình');
    assert.deepEqual(body.dropped.map((d) => d.slug), ['hidden', 'zzz']);
    assert.equal(body.rows.find((r) => r.key === 'permit').cells[0].state, 'meets');
  });
});
