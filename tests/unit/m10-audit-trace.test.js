import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getDb, getOne, query, closeDatabase } from '../../lib/db/client.js';
import { validLocationBody, VALID_CONTACT } from '../contracts/admin-helpers.js';

// T042 (specs/010-m10-backoffice) [characterization]: FR-008 — every administrative action leaves exactly one audit
// record with the right code, actor and target (US-4 Sc1, success criterion SC-004). Offline, on the sqlite seed,
// through the module functions that already write their record (lib/db/sqlite/*.js → writeAudit) and the M10 functions.
// Every precondition is created through the same functions; the seed CSV files are never changed by this test.
// The 28 actions of M2, M3, M4, M7 and M10 slice 1 exist today, so their test may pass at once. The two report actions
// need slice 4 (lib/db/reports.js), so the full SC-004 test with 30 actions stays red until then.
const user = (role, userId) => ({ role, isAuthenticated: true, userId });
const STAFF = user('vfda_staff', '515529a9-46d9-559c-aab4-e5fb31eedeea');   // Nguyễn Thị Thu Hà
const LEGAL = user('vfda_legal', 'd8eb7d55-1c9f-59fe-8ebf-2c509ea2b49f');   // Trần Minh Quân
const LAN = user('partner', 'ccc2764e-7734-5390-9c71-46963d2f7820');       // Bến Xưa Production Services
const TANAKA = user('member', '118de3c8-88eb-5003-a2f9-26bbdd0186ae');     // owner of Lantern Street
const NEW_USER = '00000000-0000-4000-8000-00000000a042';
const TRANG_AN = '607132bd-b05b-52c6-900f-5f2928c17a9e';  // published, contact verified
const CUA_VAN = 'ae2760b4-7a9b-5528-a202-39e5a1d456f0';   // unpublished, contact verified
const BEN_XUA = '67fc4355-67c0-55f3-a64b-1ad3381c6fdf';
const MEKONG_PENDING = '1e79632d';                       // prefix of the seed pending verification request
const SAIGON = 'fe417755-4e37-5f18-bebe-f23e2293ff55';    // art13_eligible false
const DO_NGANG = '42686fb9-acaf-5285-a364-b1b900a96f41';
const NOTICE_SUBMITTED = '64f1fa54-2cbc-541a-9b67-4ff9b8c144a4'; // Lantern Street, submitted
const NOTICE_DOWNLOADED = 'e53ec85a-a4d6-5ce8-a69b-71d2de21607d'; // Rice and Salt, downloaded
const ORG_ITEM = '54649af7-01c2-5a09-94ef-afdcc54b7efb';  // pending org_profile
const PHOTO_ITEM = 'e3f7e9d8-70ea-5759-90fa-483610f325b9'; // pending location_image
const PDF = Buffer.from('%PDF-1.7\n% test registration\n');
const RULE_FIELDS = { rule_code: 'A9-M10TRACE', topic: 'security', severity: 'notice', title_vi: 'Quay ở khu vực hạn chế', title_en: 'Filming in a restricted area',
  description_vi: 'Mô tả mẫu', description_en: 'Sample description', guidance_vi: 'Cân nhắc', guidance_en: 'Consider', segments: ['A'],
  keywords_vi: ['hạn chế'], keywords_en: ['restricted'] };

/** The SC-004 table of tasks.md T042: [module, code, times]. */
const SC004 = [
  ['M3', 'location.create', 2], ['M3', 'location.update', 3], ['M3', 'location.availability', 1], ['M3', 'location.contact_verify', 2],
  ['M3', 'location.publish', 2], ['M3', 'location.unpublish', 1],
  ['M2', 'rule.save', 2], ['M2', 'rule.sign', 1], ['M2', 'rule.revise', 1], ['M2', 'rule.retire', 1],
  ['M4', 'partner.invite', 1], ['M4', 'role.grant', 1], ['M4', 'org.verify.approve', 1], ['M4', 'org.verify.reject', 1],
  ['M4', 'organisation.art13_on', 1], ['M4', 'organisation.art13_off', 1], ['M4', 'organisation.deactivate', 1],
  ['M7', 'notice.approve', 1], ['M7', 'notice.request_changes', 1], ['M7', 'notice.reply', 1],
  ['M10', 'content.approve', 1], ['M10', 'content.hide', 1], ['M10', 'report.reread', 1], ['M10', 'report.export', 1]
];
const REPORT_CODES = ['report.reread', 'report.export'];

const auditIds = () => new Set(query('SELECT audit_log_id FROM audit_log').map(r => r.audit_log_id));
const newRows = (before) => query('SELECT * FROM audit_log ORDER BY logged_at, audit_log_id').filter(r => !before.has(r.audit_log_id));
const key = (r) => `${r.action} | ${r.admin_id} | ${r.target_id}`;

/** Runs the actions; returns the expected records [{ action, admin_id, target_id }] in the order run. */
async function runActions({ reports = false } = {}) {
  const expected = [];
  const expect = (action, actor, target) => expected.push({ action, admin_id: actor.userId ?? actor, target_id: target });

  // ---- M3, SC-35 (lib/db/sqlite/admin-locations.js) — 11 actions
  const loc = await import('../../lib/db/admin-locations.js');
  const a = await loc.createLocation(validLocationBody({ name_vi: 'Đầm Vân Long M10', name_en: 'Van Long M10 Trace A' }), STAFF);
  expect('location.create', STAFF, a.location_id);
  const b = await loc.createLocation(validLocationBody({ name_vi: 'Đầm Vân Long M10 B', name_en: 'Van Long M10 Trace B' }), STAFF);
  expect('location.create', STAFF, b.location_id);
  await loc.updateLocation(a.location_id, { desc_en: 'A wetland nature reserve, edited for the M10 trace.' }, STAFF);
  expect('location.update', STAFF, a.location_id);
  await loc.updateLocation(b.location_id, { availability: 'paused' }, STAFF);
  expect('location.availability', STAFF, b.location_id);
  await loc.saveAuthorityContact(a.location_id, VALID_CONTACT, STAFF);
  expect('location.update', STAFF, a.location_id);
  await loc.saveAuthorityContact(b.location_id, { ...VALID_CONTACT, contact_name: 'Lê Văn Bình' }, STAFF);
  expect('location.update', STAFF, b.location_id);
  await loc.verifyAuthorityContact(a.location_id, STAFF);
  expect('location.contact_verify', STAFF, a.location_id);
  await loc.verifyAuthorityContact(b.location_id, STAFF);
  expect('location.contact_verify', STAFF, b.location_id);
  await loc.unpublishLocation(TRANG_AN, null, STAFF);
  expect('location.unpublish', STAFF, TRANG_AN);
  await loc.publishLocation(TRANG_AN, STAFF);
  expect('location.publish', STAFF, TRANG_AN);
  await loc.publishLocation(CUA_VAN, STAFF);
  expect('location.publish', STAFF, CUA_VAN);

  // ---- M2, SC-37 (lib/db/sqlite/legal-rules.js), as vfda_legal — 5 actions
  const rules = await import('../../lib/db/legal-rules.js');
  const draft = await rules.saveDraft(LEGAL, null, RULE_FIELDS);
  expect('rule.save', LEGAL, draft.rule_id);
  await rules.saveDraft(LEGAL, draft.rule_id, { citation: 'Điều 9 khoản 1, Luật Điện ảnh 2022' });
  expect('rule.save', LEGAL, draft.rule_id);
  await rules.signRule(LEGAL, draft.rule_id);
  expect('rule.sign', LEGAL, draft.rule_id);
  const mil = getOne("SELECT rule_id FROM legal_rule WHERE rule_code = 'A9-MIL' AND status = 'approved'").rule_id;
  const revised = await rules.reviseRule(LEGAL, mil);
  expect('rule.revise', LEGAL, revised.rule_id);
  const relig = getOne("SELECT rule_id FROM legal_rule WHERE rule_code = 'A9-RELIG' AND status = 'approved'").rule_id;
  await rules.retireRule(LEGAL, relig);
  expect('rule.retire', LEGAL, relig);

  // ---- M4 (partner-invitations.js, verification.js, partners.js) — 7 actions
  const inv = await import('../../lib/db/partner-invitations.js');
  const invited = await inv.createInvitation(STAFF, { org: { org_name: 'M10 Trace Films', legal_form: 'Công ty TNHH', service_groups: ['crew'], provinces: [1], hq_province: 1 },
    email: 'owner@m10trace.example.vn' });
  expect('partner.invite', STAFF, invited.invitation_id);
  query("INSERT INTO user_account (user_id, email, email_verified, role, account_status, created_at) VALUES (?, 'owner@m10trace.example.vn', 'true', 'member', 'active', '2026-11-06T09:00:00+07:00')", [NEW_USER]);
  await inv.acceptInvitation(user('member', NEW_USER), invited.code);
  expect('role.grant', STAFF, NEW_USER);

  const verification = await import('../../lib/db/verification.js');
  const storage = await import('../../lib/storage/org-documents.js');
  const memory = storage.memoryAdapter();
  storage.setOrgDocumentsForTests(memory);
  const file = `${BEN_XUA}/verification/42424242-4242-4242-8242-424242424242.pdf`;
  memory.put(file, PDF);
  const submitted = await verification.submitVerification(LAN, { path: file, reference_projects: ['Seoul Night (KR, 2024)', 'Blue River (FR, 2025)'] },
    { now: '2026-11-05T15:00:00+07:00' });
  await verification.decideVerification(STAFF, submitted.verification_request_id, { decision: 'approved' }, { now: '2026-11-06T09:00:00+07:00' });
  expect('org.verify.approve', STAFF, submitted.verification_request_id);
  const mekongRequest = getOne('SELECT request_id FROM verification_request WHERE request_id LIKE ?', [`${MEKONG_PENDING}%`]).request_id;
  await verification.decideVerification(STAFF, mekongRequest, { decision: 'rejected', reason: 'The certificate is not legible.' }, { now: '2026-11-06T09:00:00+07:00' });
  expect('org.verify.reject', STAFF, mekongRequest);
  await verification.setArt13(STAFF, SAIGON, { on: true, business_line_confirmed: true });
  expect('organisation.art13_on', STAFF, SAIGON);
  await verification.setArt13(STAFF, SAIGON, { on: false });
  expect('organisation.art13_off', STAFF, SAIGON);

  const partners = await import('../../lib/db/partners.js');
  const doNgang = getOne('SELECT org_name FROM organisation WHERE org_id = ?', [DO_NGANG]).org_name;
  await partners.deactivateOrg(STAFF, { typed_name: doNgang, org_id: DO_NGANG });
  expect('organisation.deactivate', STAFF, DO_NGANG);

  // ---- M7, provincial notices (lib/db/sqlite/notices.js) — 3 actions
  const notices = await import('../../lib/db/notices.js');
  await notices.reviewNotice(STAFF, NOTICE_SUBMITTED, { decision: 'request_changes', note: 'Add the crew size and the dates in Hội An.' });
  expect('notice.request_changes', STAFF, NOTICE_SUBMITTED);
  await notices.submitNotice(TANAKA, NOTICE_SUBMITTED);
  await notices.reviewNotice(STAFF, NOTICE_SUBMITTED, { decision: 'approve' });
  expect('notice.approve', STAFF, NOTICE_SUBMITTED);
  await notices.recordReply(STAFF, NOTICE_DOWNLOADED, { response: 'received', note: 'Công văn số 12/UBND.' });
  expect('notice.reply', STAFF, NOTICE_DOWNLOADED);

  // ---- M10 slice 1, SC-38 (trigger trg_moderation_item_audit) — 2 actions
  const moderation = await import('../../lib/db/moderation.js');
  await moderation.decide(STAFF, ORG_ITEM, { decision: 'approved' });
  expect('content.approve', STAFF, ORG_ITEM);
  await moderation.decide(STAFF, PHOTO_ITEM, { decision: 'hidden', reason: 'The usage right of this photo is not shown.' });
  expect('content.hide', STAFF, PHOTO_ITEM);

  // ---- M10 slice 4, SC-40 (report.reread by trigger, report.export by writeAudit) — 2 actions
  if (reports) {
    const r = await import('../../lib/db/reports.js');
    const storage = await import('../../lib/storage/vfda-reports.js');
    storage.setVfdaReportsForTests(storage.memoryAdapter());
    // The seed's Q3 2026 report is already exported. It is removed from this in-memory database only (closeDatabase()
    // reloads the seed for the next test; the CSV files are not touched), so Q3 2026 — at least 5 projects by the
    // D3 seed — gets a fresh report through createReport.
    getDb().prepare("DELETE FROM quarterly_report WHERE period_start = '2026-07-01'").run();
    const report = await r.createReport(STAFF, { start: '2026-07-01' });
    assert.ok(report?.report_id, 'createReport gives a report for Q3 2026');
    await r.saveReport(STAFF, report.report_id, { narrative_vi: 'Báo cáo quý: xem bảng các chỉ số kèm cỡ mẫu.', narrative_en: 'Quarterly report: see the indicator table with sample sizes.' });
    await r.markReread(STAFF, report.report_id);
    expect('report.reread', STAFF, report.report_id);
    await r.exportReport(STAFF, report.report_id);
    expect('report.export', STAFF, report.report_id);
  }
  return expected;
}

function checkRows(rows, expected) {
  assert.equal(rows.length, expected.length, `new audit rows: ${rows.map(r => r.action).join(', ')}`);
  assert.deepEqual(rows.map(key).sort(), expected.map(key).sort(), 'one record per action, with its code, actor and target');
  for (const r of rows) assert.ok(!Number.isNaN(Date.parse(r.logged_at)), `${r.action}: logged_at is a time`);
}

describe('FR-008: every administrative action leaves one audit record (T042)', () => {
  beforeEach(() => closeDatabase());

  test('US-4 Sc1, FR-008: publishing Tràng An on SC-35 writes exactly one location.publish with the staff member, the location and the time', async () => {
    const loc = await import('../../lib/db/admin-locations.js');
    await loc.unpublishLocation(TRANG_AN, null, STAFF);
    const before = auditIds();
    const start = Date.now();
    await loc.publishLocation(TRANG_AN, STAFF);
    const rows = newRows(before);
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].action, rows[0].admin_id, rows[0].target_id], ['location.publish', STAFF.userId, TRANG_AN]);
    const at = Date.parse(rows[0].logged_at);
    assert.ok(at >= start - 1000 && at <= Date.now() + 1000, `logged_at ${rows[0].logged_at} is the time of the action`);
  });

  test('SC-004, FR-008: the 28 actions of M2, M3, M4, M7 and M10 slice 1 give exactly 28 new audit rows, one per action', async () => {
    const before = auditIds();
    const expected = await runActions({ reports: false });
    const plan = SC004.filter(([, code]) => !REPORT_CODES.includes(code));
    assert.equal(expected.length, plan.reduce((n, [, , times]) => n + times, 0), 'the actions run are the SC-004 table without the report rows');
    assert.equal(expected.length, 28);
    for (const [, code, times] of plan) assert.equal(expected.filter(e => e.action === code).length, times, code);
    checkRows(newRows(before), expected);
  });

  test('SC-004, FR-008, BR-005: the 30 actions of the SC-004 table (with report.reread and report.export of slice 4) give exactly 30 new audit rows', async () => {
    const before = auditIds();
    const expected = await runActions({ reports: true });
    assert.equal(SC004.reduce((n, [, , times]) => n + times, 0), 30);
    assert.equal(expected.length, 30);
    for (const [, code, times] of SC004) assert.equal(expected.filter(e => e.action === code).length, times, code);
    checkRows(newRows(before), expected);
  });
});
