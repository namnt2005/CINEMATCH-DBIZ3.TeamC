import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';

// The /admin gate in middleware.js for vfda_legal (specs/010-m10-backoffice plan A-A1 and A-F1, tasks T010 table,
// decision of Nguyễn Trần Nam 22/12/2026). vfda_legal reaches the overview (SC-34, draft-rule tile only) and the
// legal rule base (SC-37) with their APIs; every other /admin page stays closed to it. Role from x-mock-role
// (NODE_ENV=test only).
const request = (path, role) => new Request(`http://localhost:3000${path}`, { headers: role ? { 'x-mock-role': role } : {} });
const gate = async (path, role) => (await import('../../middleware.js')).middleware(request(path, role));

const LEGAL_OPEN = ['/admin', '/admin/legal-rules', '/api/admin/overview', '/api/admin/legal-rules',
  '/api/admin/legal-rules/abc/sign', '/api/admin/rule-set-versions'];
const LEGAL_CLOSED = ['/admin/locations', '/admin/verification', '/admin/notices', '/admin/partners/invite',
  '/admin/moderation', '/admin/demand', '/admin/reports', '/admin/audit',
  '/api/admin/demand', '/api/admin/reports', '/api/admin/audit', '/api/admin/locations'];

describe('/admin gate for vfda_legal (A-A1, FR-004, SR-371)', () => {
  beforeEach(() => closeDatabase());

  test('SR-371: vfda_legal passes the gate on /admin and /admin/legal-rules and their APIs', async () => {
    for (const path of LEGAL_OPEN) {
      const res = await gate(path, 'vfda_legal');
      assert.notEqual(res.status, 403, path);
      assert.equal(res.headers.get('location'), null, path);
    }
  });

  test('FR-004, OQ 11: on /admin vfda_legal sees the draft-rule tile only, with no demand and no report panel', async () => {
    assert.notEqual((await gate('/admin', 'vfda_legal')).status, 403);
    const { GET } = await import('../../app/api/admin/overview/route.js');
    const body = await (await GET(request('/api/admin/overview', 'vfda_legal'), { params: {} })).json();
    assert.deepEqual(body.tiles.map((t) => t.key), ['legal_rules']);
    assert.ok(!('demand' in body) && !('report' in body));
  });

  test('A-A1: vfda_legal is refused on /admin/demand, /admin/audit and every other /admin page', async () => {
    for (const path of LEGAL_CLOSED) assert.equal((await gate(path, 'vfda_legal')).status, 403, path);
  });

  test('FR-004: a member is refused on /admin, /admin/legal-rules and /api/admin/overview', async () => {
    for (const path of ['/admin', '/admin/legal-rules', '/api/admin/overview']) {
      assert.equal((await gate(path, 'member')).status, 403, path);
    }
  });

  test('D5: vfda_staff and admin still pass on /admin, /admin/demand and /admin/locations', async () => {
    for (const role of ['vfda_staff', 'admin']) {
      for (const path of ['/admin', '/admin/demand', '/admin/locations']) assert.notEqual((await gate(path, role)).status, 403, `${role} ${path}`);
    }
  });
});
