import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';
import { fakeSupabase, useFakes, resetFakes } from './supabase-fake.js';

// T061 (specs/010-m10-backoffice): GET /api/admin/demand (contracts/demand-reports-api.contract.md, research R5).
// FR-003..FR-005, BR-003, Q1. Role from x-mock-role (NODE_ENV=test only). The route module is imported per call.
const ROUTE = '../../app/api/admin/demand/route.js';

async function get(qs = '?granularity=quarter&start=2026-07-01', role = 'vfda_staff') {
  const mod = await import(ROUTE);
  const headers = role ? { 'x-mock-role': role } : {};
  return mod.GET(new Request(`http://localhost:3000/api/admin/demand${qs}`, { headers }), { params: {} });
}

describe('GET /api/admin/demand on node:sqlite (T061)', () => {
  beforeEach(() => closeDatabase());

  test('FR-003, BR-003: 200 with period, computed_at and the six indicators, each with status and sample_size', async () => {
    const res = await get();
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.period, { granularity: 'quarter', start: '2026-07-01', end: '2026-09-30' });
    assert.ok(!Number.isNaN(Date.parse(body.computed_at)));
    assert.deepEqual(body.indicators.map(i => i.id), ['I1', 'I2', 'I3', 'I4', 'I5', 'I6']);
    for (const i of body.indicators) {
      assert.ok(['ok', 'not_enough_data', 'post_launch'].includes(i.status), i.id);
      assert.equal(typeof i.sample_size, 'number', i.id);
      assert.ok('value' in i, i.id);
    }
    for (const id of ['I4', 'I6']) assert.equal(body.indicators.find(i => i.id === id).status, 'post_launch', `${id} (Q1)`);
  });

  test('FR-005: 422 demand.error.period for a bad granularity, a malformed start or a period after today', async () => {
    for (const qs of ['?granularity=week&start=2026-07-01', '?granularity=month&start=2026-13-01', '?granularity=year&start=2999-01-01', '']) {
      const res = await get(qs);
      assert.equal(res.status, 422, qs);
      assert.equal((await res.json()).fields?.period, 'demand.error.period', qs);
    }
  });

  test('FR-004: vfda_staff and admin are allowed; vfda_legal, member and partner get 403; signed out gets 401', async () => {
    for (const role of ['vfda_staff', 'admin']) assert.equal((await get(undefined, role)).status, 200, role);
    for (const role of ['vfda_legal', 'member', 'partner']) assert.equal((await get(undefined, role)).status, 403, role);
    assert.equal((await get(undefined, null)).status, 401);
  });

  test('FR-004: the demand route is force-dynamic', async () => {
    assert.equal((await import(ROUTE)).dynamic, 'force-dynamic');
  });
});

describe('GET /api/admin/demand on Supabase, fake client (T061)', () => {
  afterEach(resetFakes);

  // In Supabase mode the session comes from the signed-in user's user_account row (x-mock-role is ignored)
  function fakes(role = 'vfda_staff') {
    const tables = { user_account: [{ user_id: 'staff-1', role, account_status: 'active', email: 'staff@example.test' }],
      project: [], producer_organisation: [], project_province: [], location_query: [], collab_request: [] };
    const user = fakeSupabase({ user: { id: 'staff-1' }, tables });
    const admin = fakeSupabase({ user: { id: 'staff-1' }, store: user.tables });
    return { user, admin };
  }
  const SOURCE_TABLES = ['project', 'location_query', 'collab_request'];

  test('R5: the rows are read by the System actor (secret-key client) after the role check', async () => {
    const f = fakes();
    await useFakes(f);
    const res = await get();
    assert.equal(res.status, 200);
    for (const t of SOURCE_TABLES) assert.ok(f.admin.calls.some(c => c.table === t), `${t} read by the System actor`);
  });

  test('FR-004: a refused role reads nothing — no table is touched by either client', async () => {
    const f = fakes('vfda_legal');
    await useFakes(f);
    assert.equal((await get(undefined, 'vfda_legal')).status, 403);
    assert.equal(f.admin.calls.length + f.user.calls.filter(c => c.table && c.table !== 'user_account').length, 0, 'only the session row is read');
  });
});
