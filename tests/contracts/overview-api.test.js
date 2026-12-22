import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';

// T096 (specs/010-m10-backoffice): GET /api/admin/overview (contracts/audit-api.contract.md, research R10).
// SR-371, SR-372, FR-004, OQ 4, OQ 11. Role from x-mock-role (NODE_ENV=test only). Route modules are imported per call.
const ROUTES = {
  overview: '../../app/api/admin/overview/route.js',
  demand: '../../app/api/admin/demand/route.js',
  reports: '../../app/api/admin/reports/route.js'
};
async function get(route, qs = '', role = 'vfda_staff') {
  const mod = await import(ROUTES[route]);
  const headers = role ? { 'x-mock-role': role } : {};
  return mod.GET(new Request(`http://localhost:3000/api/admin/${route}${qs}`, { headers }), { params: {} });
}

describe('GET /api/admin/overview on node:sqlite (T096)', () => {
  beforeEach(() => closeDatabase());

  test('R10: 200 for vfda_staff, vfda_legal and admin with { role, tiles, latest_actions }', async () => {
    for (const role of ['vfda_staff', 'vfda_legal', 'admin']) {
      const res = await get('overview', '', role);
      assert.equal(res.status, 200, role);
      const body = await res.json();
      assert.equal(body.role, role);
      assert.ok(Array.isArray(body.tiles) && body.tiles.length > 0, role);
      for (const t of body.tiles) for (const key of ['key', 'count', 'href']) assert.ok(key in t, `${role} ${t.key} ${key}`);
      assert.ok(Array.isArray(body.latest_actions), role);
    }
  });

  test('SR-371: member and partner get 403; signed out gets 401', async () => {
    for (const role of ['member', 'partner']) assert.equal((await get('overview', '', role)).status, 403, role);
    assert.equal((await get('overview', '', null)).status, 401);
  });

  test('R10: vfda_staff and admin get the demand summary and the report status; admin gets 4 latest actions, staff none (OQ 4)', async () => {
    const staff = await (await get('overview', '', 'vfda_staff')).json();
    const admin = await (await get('overview', '', 'admin')).json();
    for (const body of [staff, admin]) {
      for (const key of ['period', 'i1_total', 'i2_countries', 'i5_confirmed', 'statuses']) assert.ok(key in body.demand, key);
      assert.ok(['none', 'drafted', 'reread', 'exported'].includes(body.report.status));
    }
    assert.deepEqual(staff.latest_actions, []);
    assert.equal(admin.latest_actions.length, 4);
  });

  test('R10: tiles the role cannot open are left out', async () => {
    const keys = async (role) => (await (await get('overview', '', role)).json()).tiles.map(t => t.key).sort();
    assert.deepEqual(await keys('vfda_staff'), ['locations', 'moderation', 'verification']);
    assert.deepEqual(await keys('vfda_legal'), ['legal_rules']);
    assert.deepEqual(await keys('admin'), ['legal_rules', 'locations', 'moderation', 'verification']);
  });

  test('FR-004, OQ 11: for vfda_legal the overview has no demand key (panel #10) and no report key (panel #11)', async () => {
    const body = await (await get('overview', '', 'vfda_legal')).json();
    assert.ok(!('demand' in body), 'no demand');
    assert.ok(!('report' in body), 'no report');
    assert.deepEqual(body.latest_actions, []);
  });

  test('FR-004: vfda_legal gets 403 from the demand and reports routes', async () => {
    assert.equal((await get('demand', '?granularity=quarter&start=2026-07-01', 'vfda_legal')).status, 403);
    assert.equal((await get('reports', '?start=2026-07-01', 'vfda_legal')).status, 403);
  });

  test('R10: the overview route is force-dynamic', async () => {
    assert.equal((await import(ROUTES.overview)).dynamic, 'force-dynamic');
  });
});
