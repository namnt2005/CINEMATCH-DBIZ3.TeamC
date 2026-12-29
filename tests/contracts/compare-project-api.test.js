import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';

// T034 (specs/011-m3-compare): the project mode of GET /api/locations/compare (contracts/compare-api.contract.md,
// research R5; BR-008, FR-018). A member is played by x-mock-role vfda_staff with MOCK_STAFF_USER_ID.
const ROUTE = '../../app/api/locations/compare/route.js';
const LENA = '4ef79de6-8efb-58f7-8514-9c0532345ac4';
const DANIEL = '2985398f-7372-5d92-a85d-117c3a4b91e4';
const QUIET_HARBOUR = '8b0fd28f-7963-5089-879a-6970d82e04af';
const MONSOON = 'f1419149-4224-59e3-84d5-0697a882957c';
const RICE = 'acbcadc9-e8ae-5507-b207-6322f59faf0e';

async function get(qs, as = LENA) {
  const mod = await import(ROUTE);
  const before = process.env.MOCK_STAFF_USER_ID;
  if (as) process.env.MOCK_STAFF_USER_ID = as;
  try {
    return await mod.GET(new Request(`http://localhost:3000/api/locations/compare${qs}`, { headers: as ? { 'x-mock-role': 'vfda_staff' } : {} }), { params: {} });
  } finally {
    if (before === undefined) delete process.env.MOCK_STAFF_USER_ID; else process.env.MOCK_STAFF_USER_ID = before;
  }
}

describe('GET /api/locations/compare?project= on node:sqlite (T034)', () => {
  beforeEach(() => closeDatabase());

  test('R5 / BR-008: without ids, the project shortlist; an unpublished one stays with published false', async () => {
    const res = await get(`?project=${QUIET_HARBOUR}`);
    assert.equal(res.status, 200);
    const body = await res.json();
    const bySlug = Object.fromEntries(body.columns.map((c) => [c.slug, c]));
    assert.deepEqual(Object.keys(bySlug).sort(), ['cua-van', 'ha-long']);
    assert.equal(bySlug['cua-van'].published, false);
    assert.equal(bySlug['cua-van'].shortlist_role, 'backup');
    assert.equal(bySlug['ha-long'].shortlist_role, 'primary');
    assert.deepEqual(body.context.project, { id: QUIET_HARBOUR, title: 'Quiet Harbour Blues', permission: 'owner' });
  });

  test('with ids and project: the ids columns (published only) carry the project role', async () => {
    const body = await (await get(`?ids=ha-long,trang-an,cua-van&project=${QUIET_HARBOUR}`)).json();
    assert.deepEqual(body.columns.map((c) => [c.slug, c.shortlist_role]), [['ha-long', 'primary'], ['trang-an', null]]);
    assert.deepEqual(body.dropped, [{ slug: 'cua-van', reason: 'not_found' }]);
  });

  test('a guest gets 401; a non-member 404 PROJECT_NOT_FOUND; a view member reads with permission view', async () => {
    assert.equal((await get(`?project=${QUIET_HARBOUR}`, null)).status, 401);
    const outsider = await get(`?project=${MONSOON}`, DANIEL);
    assert.equal(outsider.status, 404);
    assert.equal((await outsider.json()).error, 'PROJECT_NOT_FOUND');
    const viewer = await (await get(`?project=${RICE}`, DANIEL)).json();
    assert.equal(viewer.context.project.permission, 'view');
  });
});
