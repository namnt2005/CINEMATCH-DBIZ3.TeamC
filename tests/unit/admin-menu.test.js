import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T010 (specs/010-m10-backoffice): the shared admin menu, lib/admin/menu.js adminMenu(role, counts?) (SC-34 #2, SR-371).
// The test checks exactly the role table of T010 (rights copied from app/admin/*/page.js, decided by Nam Tran 21/12/2026;
// the new M10 pages follow research R10–R12). Written after lib/admin/menu.js (code first in slice 1, build-log Entry 23),
// so it may pass at once; the first-run result is recorded in docs/build/build-log.md.
const menu = () => import('../../lib/admin/menu.js');
const STAFF_ITEMS = ['/admin', '/admin/locations', '/admin/verification', '/admin/notices', '/admin/partners/invite',
  '/admin/moderation', '/admin/demand', '/admin/reports'];
const LEGAL_ITEMS = ['/admin', '/admin/legal-rules'];
const sorted = (a) => [...a].sort();

describe('SC-34 #2, SR-371: admin menu by role (T010)', () => {
  test('SR-371: vfda_staff sees the overview, SC-35, SC-36, notices, partner invite, SC-38, SC-39 and SC-40 — no legal rules, no audit', async () => {
    const { adminMenu } = await menu();
    const hrefs = adminMenu('vfda_staff').map(i => i.href);
    assert.deepEqual(sorted(hrefs), sorted(STAFF_ITEMS));
    assert.ok(!hrefs.includes('/admin/legal-rules'));
    assert.ok(!hrefs.includes('/admin/audit'));
  });

  test('OQ 11, SR-371: vfda_legal sees the overview and SC-37 only', async () => {
    const { adminMenu } = await menu();
    assert.deepEqual(sorted(adminMenu('vfda_legal').map(i => i.href)), sorted(LEGAL_ITEMS));
    assert.equal(adminMenu('vfda_legal').find(i => i.href === '/admin/legal-rules').readOnly, false, 'legal writes rules');
  });

  test('SR-371: admin sees every item, SC-37 read only, and SC-41 audit', async () => {
    const { adminMenu } = await menu();
    const items = adminMenu('admin');
    assert.deepEqual(sorted(items.map(i => i.href)), sorted([...new Set([...STAFF_ITEMS, ...LEGAL_ITEMS, '/admin/audit'])]));
    assert.equal(items.find(i => i.href === '/admin/legal-rules').readOnly, true, 'app/admin/legal-rules/page.js: canWrite only for vfda_legal');
    for (const i of items.filter(x => x.href !== '/admin/legal-rules')) assert.equal(i.readOnly, false, i.href);
  });

  test('SR-371: member, partner, guest and an unknown role see no item', async () => {
    const { adminMenu } = await menu();
    for (const role of ['member', 'partner', 'guest', undefined, 'superuser']) assert.deepEqual(adminMenu(role), [], String(role));
  });

  test('SC-34 #2: counts are optional and shown only when given', async () => {
    const { adminMenu } = await menu();
    assert.ok(adminMenu('vfda_staff').every(i => i.count === null));
    const items = adminMenu('vfda_staff', { moderation: 2, verification: 1 });
    assert.equal(items.find(i => i.key === 'moderation').count, 2);
    assert.equal(items.find(i => i.key === 'verification').count, 1);
    assert.equal(items.find(i => i.key === 'locations').count, null);
  });

  test('X-06: /admin/notices and /admin/partners/invite are in the menu for staff and admin', async () => {
    const { adminMenu } = await menu();
    for (const role of ['vfda_staff', 'admin']) {
      const hrefs = adminMenu(role).map(i => i.href);
      assert.ok(hrefs.includes('/admin/notices') && hrefs.includes('/admin/partners/invite'), role);
    }
  });
});
