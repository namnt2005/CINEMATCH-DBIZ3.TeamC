import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';
import { fakeSupabase, useFakes, resetFakes } from './supabase-fake.js';

// T045 (specs/010-m10-backoffice): GET /api/admin/audit (contracts/audit-api.contract.md, research R9).
// FR-009, BR-005, SR-413, SR-415. Role from x-mock-role (NODE_ENV=test only). The route module is imported per call.
const ROUTE = '../../app/api/admin/audit/route.js';
const THU_HA = '515529a9-46d9-559c-aab4-e5fb31eedeea';

async function get(qs = '', role = 'admin') {
  const mod = await import(ROUTE);
  const headers = role ? { 'x-mock-role': role } : {};
  return mod.GET(new Request(`http://localhost:3000/api/admin/audit${qs}`, { headers }), { params: {} });
}

describe('GET /api/admin/audit on node:sqlite (T045)', () => {
  beforeEach(() => closeDatabase());

  test('FR-009: admin gets 200 with entries, page, pages, total, people and actions', async () => {
    const res = await get(`?admin_id=${THU_HA}&from=2026-09-01&to=2026-09-30`);
    assert.equal(res.status, 200);
    const body = await res.json();
    for (const key of ['entries', 'page', 'pages', 'total', 'people', 'actions']) assert.ok(key in body, key);
    assert.equal(body.total, 3);
    assert.equal(body.page, 1);
    for (const key of ['audit_log_id', 'logged_at', 'admin_id', 'admin_name', 'admin_role', 'former_member', 'action', 'target_id', 'target_href']) {
      assert.ok(key in body.entries[0], key);
    }
    const times = body.entries.map(e => new Date(e.logged_at).getTime());
    assert.deepEqual(times, [...times].sort((a, b) => b - a), 'newest first');
  });

  test('FR-009: filter by action code over HTTP', async () => {
    const body = await (await get('?action=content.approve')).json();
    assert.ok(body.entries.length >= 1);
    assert.ok(body.entries.every(e => e.action === 'content.approve'));
    assert.equal(body.entries.find(e => e.action === 'content.approve').target_href?.startsWith('/admin/moderation'), true);
  });

  test('SR-413, BR-005: vfda_staff, vfda_legal, member and partner get 403; signed out gets 401', async () => {
    for (const role of ['vfda_staff', 'vfda_legal', 'member', 'partner']) assert.equal((await get('', role)).status, 403, role);
    assert.equal((await get('', null)).status, 401);
  });

  test('FR-009: from after to, or to after today, answers 422 fields.dates = audit.error.dates', async () => {
    for (const qs of ['?from=2026-09-30&to=2026-09-01', '?from=2026-01-01&to=2999-01-01']) {
      const res = await get(qs);
      assert.equal(res.status, 422, qs);
      assert.equal((await res.json()).fields?.dates, 'audit.error.dates', qs);
    }
  });

  test('FR-009: the audit route is force-dynamic', async () => {
    assert.equal((await import(ROUTE)).dynamic, 'force-dynamic');
  });
});

describe('GET /api/admin/audit on Supabase, fake client (T045)', () => {
  afterEach(resetFakes);

  test('R9, SR-413: the log is read with the user client (RLS lets only admin select), never with the secret-key client', async () => {
    const tables = {
      audit_log: [{ audit_log_id: 'a1', action: 'location.publish', admin_id: THU_HA, target_id: 't1', logged_at: '2026-09-12T09:30:00+07:00' }],
      // In Supabase mode the session comes from the signed-in user's user_account row (x-mock-role is ignored)
      user_account: [{ user_id: THU_HA, role: 'vfda_staff', account_status: 'active', email: 'thuha@example.test' },
        { user_id: 'admin-1', role: 'admin', account_status: 'active', email: 'admin@example.test' }],
      profile: [{ user_id: THU_HA, full_name: 'Nguyễn Thị Thu Hà' }]
    };
    const user = fakeSupabase({ user: { id: 'admin-1' }, tables });
    const admin = fakeSupabase({ user: { id: 'admin-1' }, store: user.tables });
    await useFakes({ user, admin });
    const res = await get();
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).entries.map(e => e.audit_log_id), ['a1']);
    assert.ok(user.calls.some(c => c.table === 'audit_log'), 'audit_log read as the user');
    assert.ok(!admin.calls.some(c => c.table === 'audit_log'), 'audit_log never read with the secret key');
  });
});
