import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T043 (specs/010-m10-backoffice): FR-009 and SC-41, for lib/audit/view.js (research R9, data-model §5).
//   validateAuditFilters(input, { today })  → { ok, errors: { field: key }, value: { admin_id, action, from, to, page } }
//   targetHref(action, targetId)            → a link of the screen that owns the record, or null (plain text)
//   isFormerMember(account)                 → true for a deactivated account or an anonymised e-mail (SR-415)
const view = () => import('../../lib/audit/view.js');
const TODAY = '2026-12-22';
const ID = '607132bd-b05b-52c6-900f-5f2928c17a9e';

describe('FR-009: audit filters (T043)', () => {
  test('FR-009: from after to gives audit.error.dates', async () => {
    const { validateAuditFilters } = await view();
    const out = validateAuditFilters({ from: '2026-09-30', to: '2026-09-01' }, { today: TODAY });
    assert.equal(out.ok, false);
    assert.equal(out.errors.dates, 'audit.error.dates');
  });

  test('FR-009: a to date after today gives audit.error.dates; today itself is allowed', async () => {
    const { validateAuditFilters } = await view();
    assert.equal(validateAuditFilters({ from: '2026-12-01', to: '2026-12-23' }, { today: TODAY }).errors.dates, 'audit.error.dates');
    assert.equal(validateAuditFilters({ from: '2026-12-01', to: TODAY }, { today: TODAY }).ok, true);
  });

  test('FR-009: from = to is one day; no filter at all is valid and gives page 1', async () => {
    const { validateAuditFilters } = await view();
    assert.equal(validateAuditFilters({ from: '2026-09-12', to: '2026-09-12' }, { today: TODAY }).ok, true);
    const none = validateAuditFilters({}, { today: TODAY });
    assert.equal(none.ok, true);
    assert.equal(none.value.page, 1);
  });

  test('FR-009: the action code is at most 60 characters', async () => {
    const { validateAuditFilters } = await view();
    assert.equal(validateAuditFilters({ action: 'x'.repeat(60) }, { today: TODAY }).ok, true);
    const long = validateAuditFilters({ action: 'x'.repeat(61) }, { today: TODAY });
    assert.equal(long.ok, false);
    assert.ok(long.errors.action, 'the action field is named');
  });

  test('FR-009: the page is a whole number of at least 1', async () => {
    const { validateAuditFilters } = await view();
    for (const page of [0, -1, 1.5, 'abc']) {
      const out = validateAuditFilters({ page }, { today: TODAY });
      assert.equal(out.ok, false, String(page));
      assert.ok(out.errors.page, `page ${page} is named`);
    }
    assert.equal(validateAuditFilters({ page: '3' }, { today: TODAY }).value.page, 3);
  });

  test('FR-009: a malformed date is refused with audit.error.dates', async () => {
    const { validateAuditFilters } = await view();
    for (const from of ['31/09/2026', '2026-02-30', 'yesterday']) {
      assert.equal(validateAuditFilters({ from }, { today: TODAY }).errors.dates, 'audit.error.dates', from);
    }
  });
});

describe('SC-41: target links by action prefix (T043, research R9)', () => {
  test('SC-41: content.* opens SC-38 /admin/moderation', async () => {
    const { targetHref } = await view();
    for (const action of ['content.approve', 'content.hide']) assert.match(String(targetHref(action, ID)), /^\/admin\/moderation(\b|\/|\?|$)/, action);
  });

  test('SC-41: location.* opens SC-35 /admin/locations', async () => {
    const { targetHref } = await view();
    for (const action of ['location.publish', 'location.update', 'location.contact_verify']) {
      assert.match(String(targetHref(action, ID)), /^\/admin\/locations(\b|\/|\?|$)/, action);
    }
  });

  test('SC-41: org.* and organisation.* open SC-36 /admin/verification', async () => {
    const { targetHref } = await view();
    for (const action of ['org.verify.approve', 'org.verify.reject', 'organisation.art13_on', 'organisation.deactivate']) {
      assert.match(String(targetHref(action, ID)), /^\/admin\/verification(\b|\/|\?|$)/, action);
    }
  });

  test('SC-41: notice.* opens the SC-32 staff queue /admin/notices; rule.* opens SC-37 /admin/legal-rules', async () => {
    const { targetHref } = await view();
    assert.match(String(targetHref('notice.approve', ID)), /^\/admin\/notices(\b|\/|\?|$)/);
    assert.match(String(targetHref('rule.sign', ID)), /^\/admin\/legal-rules(\b|\/|\?|$)/);
  });

  test('SC-41: every other code is plain text (no link)', async () => {
    const { targetHref } = await view();
    for (const action of ['role.grant', 'partner.invite', 'report.export', 'account.deactivate', 'unknown.code']) assert.equal(targetHref(action, ID), null, action);
  });
});

describe('SR-415: Former member (T043)', () => {
  test('SR-415: a deactivated account, or an anonymised e-mail, shows Former member; an active account does not', async () => {
    const { isFormerMember } = await view();
    assert.equal(isFormerMember({ account_status: 'deactivated', email: 'someone@example.test' }), true);
    assert.equal(isFormerMember({ account_status: 'active', email: 'former-member-2e513ee3@anonymised.example' }), true);
    assert.equal(isFormerMember({ account_status: 'active', email: 'thuha.nguyen@vfda-demo.example.vn' }), false);
  });
});
