import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase, query } from '../../lib/db/client.js';
import { fakeSupabase, useFakes, resetFakes } from './supabase-fake.js';

// T033 (specs/011-m3-compare): GET and POST /api/projects/:id/shortlist (contracts/shortlist-api.contract.md,
// data-model §4, research R6). US-4 Scenario 2, FR-018, BR-008, decisions 8, 9, 10. The mock gives a user id only
// to vfda_staff, so a member is played by x-mock-role vfda_staff with MOCK_STAFF_USER_ID set to that member.
const ROUTE = '../../app/api/projects/[id]/shortlist/route.js';
const LENA = '4ef79de6-8efb-58f7-8514-9c0532345ac4';
const DANIEL = '2985398f-7372-5d92-a85d-117c3a4b91e4';
const LAST_FERRY = 'd74c8638-b266-5ed1-bc2c-ca130a0463da';
const QUIET_HARBOUR = '8b0fd28f-7963-5089-879a-6970d82e04af';
const MONSOON = 'f1419149-4224-59e3-84d5-0697a882957c';
const RICE = 'acbcadc9-e8ae-5507-b207-6322f59faf0e';

async function call(method, id, { as = LENA, body } = {}) {
  const mod = await import(ROUTE);
  const before = process.env.MOCK_STAFF_USER_ID;
  if (as) process.env.MOCK_STAFF_USER_ID = as;
  try {
    const headers = as ? { 'x-mock-role': 'vfda_staff', 'content-type': 'application/json' } : { 'content-type': 'application/json' };
    const req = new Request(`http://localhost:3000/api/projects/${id}/shortlist`, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return await mod[method](req, { params: { id } });
  } finally {
    if (before === undefined) delete process.env.MOCK_STAFF_USER_ID; else process.env.MOCK_STAFF_USER_ID = before;
  }
}

// The gauge rule of lib/db/readiness-view.sql, computed from the rows themselves
function expectedScore(projectId) {
  const rows = query('SELECT role FROM project_shortlist WHERE project_id = ?', [projectId]);
  if (rows.length === 0) return 0;
  return 50 + 25 * (rows.some((r) => r.role === 'primary') ? 1 : 0) + 25 * (rows.some((r) => r.role === 'backup') ? 1 : 0);
}

describe('POST /api/projects/:id/shortlist on node:sqlite (T033)', () => {
  beforeEach(() => closeDatabase());

  test('US-4 Sc2: Lena sets Tràng An as primary on Monsoon Signal → 200 and the Locations gauge rises', async () => {
    const before = expectedScore(MONSOON);
    const res = await call('POST', MONSOON, { body: { location_slug: 'trang-an', role: 'primary' } });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.role, 'primary');
    assert.equal(body.location_slug, 'trang-an');
    assert.ok(body.shortlist_id);
    assert.equal(body.locations_score, expectedScore(MONSOON));
    assert.ok(body.locations_score > before, `${body.locations_score} > ${before}`);
    assert.ok(!('demoted' in body) || body.demoted === null);
  });

  test('decision 8: a second primary demotes the first, which is returned in demoted', async () => {
    const res = await call('POST', LAST_FERRY, { body: { location_slug: 'tam-coc', role: 'primary' } });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.demoted?.location_slug, 'trang-an');
    assert.ok(body.demoted?.name_en && body.demoted?.name_vi);
    const primaries = query("SELECT location_id FROM project_shortlist WHERE project_id = ? AND role = 'primary'", [LAST_FERRY]);
    assert.equal(primaries.length, 1);
    assert.equal(body.locations_score, expectedScore(LAST_FERRY));
  });

  test('decision 10: an existing (project, location) row is updated, never duplicated', async () => {
    await call('POST', MONSOON, { body: { location_slug: 'trang-an', role: 'primary' } });
    const res = await call('POST', MONSOON, { body: { location_slug: 'trang-an', role: 'backup' } });
    assert.equal((await res.json()).role, 'backup');
    const rows = query('SELECT role FROM project_shortlist WHERE project_id = ? AND location_id = ?', [MONSOON, '607132bd-b05b-52c6-900f-5f2928c17a9e']);
    assert.deepEqual(rows.map((r) => r.role), ['backup']);
  });

  test('refusals: 401 guest, 403 view member, 404 not a member, 422 role, 404 / 409 location; nothing written', async () => {
    const count = () => query('SELECT count(*) AS n FROM project_shortlist')[0].n;
    const start = count();
    const cases = [
      [MONSOON, { as: null, body: { location_slug: 'trang-an', role: 'primary' } }, 401, 'UNAUTHENTICATED'],
      [RICE, { as: DANIEL, body: { location_slug: 'trang-an', role: 'primary' } }, 403, 'FORBIDDEN'],
      [MONSOON, { as: DANIEL, body: { location_slug: 'trang-an', role: 'primary' } }, 404, 'PROJECT_NOT_FOUND'],
      ['not-a-uuid', { body: { location_slug: 'trang-an', role: 'primary' } }, 404, 'PROJECT_NOT_FOUND'],
      [MONSOON, { body: { location_slug: 'trang-an', role: 'favourite' } }, 422, 'INVALID_ROLE'],
      [MONSOON, { body: { location_slug: 'no-such-place', role: 'primary' } }, 404, 'LOCATION_NOT_FOUND'],
      [MONSOON, { body: { location_slug: 'cua-van', role: 'primary' } }, 409, 'NOT_PUBLISHED']
    ];
    for (const [id, opts, status, code] of cases) {
      const res = await call('POST', id, opts);
      assert.equal(res.status, status, code);
      assert.equal((await res.json()).error, code);
    }
    assert.equal(count(), start);
  });

  test('decision 10: there is no DELETE handler (Next.js answers 405)', async () => {
    const mod = await import(ROUTE);
    assert.equal(mod.DELETE, undefined);
    assert.equal(mod.PUT, undefined);
  });
});

describe('GET /api/projects/:id/shortlist on node:sqlite (T033)', () => {
  beforeEach(() => closeDatabase());

  test('FR-018 / BR-008: entries of the project with published; can_edit for owner', async () => {
    const res = await call('GET', QUIET_HARBOUR);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.can_edit, true);
    const bySlug = Object.fromEntries(body.entries.map((e) => [e.location_slug, e]));
    assert.equal(bySlug['cua-van'].published, false, 'an unpublished shortlisted location keeps its row');
    assert.equal(bySlug['cua-van'].role, 'backup');
    assert.equal(bySlug['ha-long'].role, 'primary');
    for (const key of ['location_slug', 'name_en', 'name_vi', 'province', 'role', 'published']) assert.ok(key in body.entries[0], key);
  });

  test('a view member reads with can_edit false; a guest 401; a non-member 404', async () => {
    const view = await call('GET', RICE, { as: DANIEL });
    assert.equal(view.status, 200);
    assert.equal((await view.json()).can_edit, false);
    assert.equal((await call('GET', RICE, { as: null })).status, 401);
    assert.equal((await call('GET', MONSOON, { as: DANIEL })).status, 404);
  });
});

describe('POST /api/projects/:id/shortlist on Supabase (fakes, T033)', () => {
  afterEach(() => resetFakes());

  function fake(rpcResult) {
    const calls = [];
    const db = fakeSupabase({
      user: { id: LENA, email: 'lena@example.test' },
      tables: {
        user_account: [{ user_id: LENA, role: 'member', account_status: 'active' }],
        location: [
          { location_id: 'loc-1', slug: 'trang-an', name_en: 'Tràng An', name_vi: 'Tràng An' },
          { location_id: 'loc-2', slug: 'tam-coc', name_en: 'Tam Coc', name_vi: 'Tam Cốc' }
        ]
      },
      rpc: { app_set_shortlist: (args) => { calls.push(args); return rpcResult; } }
    });
    return { db, calls };
  }

  test('the write goes through app_set_shortlist with the location id; demoted is named', async () => {
    const { db, calls } = fake({ data: { shortlist_id: 's1', role: 'primary', demoted_location_id: 'loc-2', locations_score: 100 }, error: null });
    await useFakes({ user: db, admin: db });
    const res = await call('POST', MONSOON, { body: { location_slug: 'trang-an', role: 'primary' } });
    assert.equal(res.status, 200);
    assert.deepEqual(calls, [{ p_project: MONSOON, p_location: 'loc-1', p_role: 'primary' }]);
    const body = await res.json();
    assert.equal(body.locations_score, 100);
    assert.equal(body.demoted.location_slug, 'tam-coc');
  });

  test('a refusal raised by the function keeps its code and status', async () => {
    const { db } = fake({ data: null, error: { message: 'FORBIDDEN' } });
    await useFakes({ user: db, admin: db });
    const res = await call('POST', MONSOON, { body: { location_slug: 'trang-an', role: 'primary' } });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error, 'FORBIDDEN');
  });
});
