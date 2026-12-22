import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { getDb, parseCsv, closeDatabase } from '../../lib/db/client.js';

// T044 (specs/010-m10-backoffice): audit search on node:sqlite with the seed (research R9, contracts/audit-api.contract.md).
// US-4 Sc3, FR-009, BR-005, SR-413, SR-415. Expected rows are computed here from data/seed/49_audit_log.csv.
// Facade chosen by this test: searchAudit(session, { admin_id, action, from, to, page }) in lib/db/audit-log.js.
const auditLog = () => import('../../lib/db/audit-log.js');

const THU_HA = '515529a9-46d9-559c-aab4-e5fb31eedeea';   // Nguyễn Thị Thu Hà, vfda_staff
const FORMER = '2e513ee3-0d58-52f1-b847-91de33b554ce';   // deactivated, anonymised account in the seed
const ADMIN = { role: 'admin', isAuthenticated: true, userId: 'dffdeb6f-0d86-5bd0-8d0e-85962427b1d2' };   // Vũ Đức Anh
const STAFF = { role: 'vfda_staff', isAuthenticated: true, userId: THU_HA };
const LEGAL = { role: 'vfda_legal', isAuthenticated: true, userId: 'd8eb7d55-1c9f-59fe-8ebf-2c509ea2b49f' };
const MEMBER = { role: 'member', isAuthenticated: true, userId: '118de3c8-88eb-5003-a2f9-26bbdd0186ae' };

const table = (file) => {
  const [header, ...rows] = parseCsv(fs.readFileSync(`data/seed/${file}`, 'utf8'));
  return rows.filter(r => r.length === header.length).map(r => Object.fromEntries(header.map((h, i) => [h, r[i]])));
};
const SEED = table('49_audit_log.csv');
const ACCOUNTS = table('01_user_account.csv');
const vnDay = (iso) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);   // the Vietnam calendar day
const newestFirst = (a, b) => new Date(b.logged_at) - new Date(a.logged_at);

function insertAudit(rows) {
  const stmt = getDb().prepare('INSERT INTO audit_log (audit_log_id, action, admin_id, target_id, logged_at) VALUES (?, ?, ?, ?, ?)');
  for (const r of rows) stmt.run(r.audit_log_id, r.action, r.admin_id, r.target_id, r.logged_at);
}

describe('Audit search on node:sqlite (T044)', () => {
  beforeEach(() => closeDatabase());

  test('US-4 Sc3, FR-009: person = Thu Hà, 01/09–30/09/2026 returns her September records, newest first', async () => {
    const { searchAudit } = await auditLog();
    const expected = SEED.filter(r => r.admin_id === THU_HA && vnDay(r.logged_at) >= '2026-09-01' && vnDay(r.logged_at) <= '2026-09-30').sort(newestFirst);
    assert.equal(expected.length, 3, 'the contract says 3; the seed agrees');
    const out = await searchAudit(ADMIN, { admin_id: THU_HA, from: '2026-09-01', to: '2026-09-30' });
    assert.deepEqual(out.entries.map(e => e.audit_log_id), expected.map(r => r.audit_log_id));
    assert.equal(out.total, 3);
    for (const e of out.entries) {
      assert.equal(e.admin_id, THU_HA);
      assert.equal(e.admin_name, 'Nguyễn Thị Thu Hà');
      assert.equal(e.admin_role, 'vfda_staff');
      for (const key of ['audit_log_id', 'logged_at', 'action', 'target_id', 'target_href', 'former_member']) assert.ok(key in e, key);
    }
  });

  test('FR-009: filter by action code returns only that code, from every person', async () => {
    const { searchAudit } = await auditLog();
    const expected = SEED.filter(r => r.action === 'location.availability').sort(newestFirst).map(r => r.audit_log_id);
    const out = await searchAudit(ADMIN, { action: 'location.availability' });
    assert.deepEqual(out.entries.map(e => e.audit_log_id), expected);
    assert.ok(out.entries.every(e => e.action === 'location.availability'));
  });

  test('FR-009: filter by time only (Vietnam days, both ends included) and the three filters together', async () => {
    const { searchAudit } = await auditLog();
    const june = SEED.filter(r => vnDay(r.logged_at) >= '2026-06-02' && vnDay(r.logged_at) <= '2026-06-12').sort(newestFirst).map(r => r.audit_log_id);
    assert.deepEqual((await searchAudit(ADMIN, { from: '2026-06-02', to: '2026-06-12' })).entries.map(e => e.audit_log_id), june);
    const all3 = SEED.filter(r => r.admin_id === THU_HA && r.action === 'location.publish' && vnDay(r.logged_at) === '2026-06-02').sort(newestFirst);
    assert.equal(all3.length, 2);
    const out = await searchAudit(ADMIN, { admin_id: THU_HA, action: 'location.publish', from: '2026-06-02', to: '2026-06-02' });
    assert.deepEqual(out.entries.map(e => e.audit_log_id), all3.map(r => r.audit_log_id));
  });

  test('FR-009: 50 rows per page, newest first; page 2 holds the rest', async () => {
    const { searchAudit } = await auditLog();
    const extra = Array.from({ length: 60 }, (_, i) => ({ audit_log_id: randomUUID(), action: 'location.update', admin_id: THU_HA,
      target_id: randomUUID(), logged_at: new Date(Date.UTC(2026, 10, 1, 2, i)).toISOString() }));
    insertAudit(extra);
    const total = SEED.length + extra.length;
    const p1 = await searchAudit(ADMIN, {});
    assert.equal(p1.entries.length, 50);
    assert.equal(p1.total, total);
    assert.equal(p1.page, 1);
    assert.equal(p1.pages, Math.ceil(total / 50));
    const times = p1.entries.map(e => new Date(e.logged_at).getTime());
    assert.deepEqual(times, [...times].sort((a, b) => b - a), 'newest first');
    const p2 = await searchAudit(ADMIN, { page: 2 });
    assert.equal(p2.entries.length, total - 50);
    assert.equal(new Set([...p1.entries, ...p2.entries].map(e => e.audit_log_id)).size, total, 'no row twice');
  });

  test('FR-009: people lists staff, legal and admin and any id in the log; actions lists the codes present', async () => {
    const { searchAudit } = await auditLog();
    const out = await searchAudit(ADMIN, {});
    const ids = new Set(out.people.map(p => p.user_id));
    for (const a of ACCOUNTS.filter(a => ['vfda_staff', 'vfda_legal', 'admin'].includes(a.role))) assert.ok(ids.has(a.user_id), a.email);
    for (const r of SEED) assert.ok(ids.has(r.admin_id), r.admin_id);
    for (const p of out.people) for (const key of ['user_id', 'name', 'role']) assert.ok(key in p, key);
    assert.deepEqual([...out.actions].sort(), [...new Set(SEED.map(r => r.action))].sort());
  });

  test('SR-415: a record by a deactivated, anonymised account shows Former member', async () => {
    const { searchAudit } = await auditLog();
    const former = FORMER;
    const account = ACCOUNTS.find(a => a.user_id === former);
    assert.ok(account, 'the seed has the anonymised account');
    insertAudit([{ audit_log_id: randomUUID(), action: 'account.deactivate', admin_id: former, target_id: former, logged_at: '2026-10-02T09:00:00+07:00' }]);
    const out = await searchAudit(ADMIN, { admin_id: former });
    assert.equal(out.entries.length, 1);
    assert.equal(out.entries[0].former_member, true);
    assert.notEqual(out.entries[0].admin_name, account.email, 'the anonymised e-mail is not shown as a name');
    assert.equal((await searchAudit(ADMIN, { admin_id: THU_HA })).entries[0].former_member, false);
  });

  test('SR-413, BR-005: vfda_staff, vfda_legal and member cannot read the log (FORBIDDEN)', async () => {
    const { searchAudit } = await auditLog();
    for (const session of [STAFF, LEGAL, MEMBER]) {
      await assert.rejects(() => searchAudit(session, {}), (e) => e.code === 'FORBIDDEN', session.role);
    }
  });

  test('FR-009: from after to is refused with audit.error.dates and reads nothing', async () => {
    const { searchAudit } = await auditLog();
    await assert.rejects(() => searchAudit(ADMIN, { from: '2026-09-30', to: '2026-09-01' }),
      (e) => e.code === 'VALIDATION_ERROR' && e.fields?.dates === 'audit.error.dates');
  });

  test('SR-413 (PostgreSQL, static): the only policies on audit_log allow SELECT to admin; no role is granted UPDATE or DELETE', () => {
    const sql = fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()
      .map(f => fs.readFileSync(`supabase/migrations/${f}`, 'utf8').replace(/--[^\n]*/g, '')).join('\n');
    const policies = [...sql.matchAll(/CREATE\s+POLICY\s+(\w+)\s+ON\s+public\.audit_log\s+([\s\S]*?);/gi)];
    assert.ok(policies.length >= 1, 'a select policy exists');
    for (const [, name, body] of policies) {
      assert.match(body, /FOR\s+SELECT/i, name);
      assert.match(body, /has_role\('admin'\)/i, name);
      assert.doesNotMatch(body, /vfda_staff|vfda_legal/i, name);
    }
    assert.doesNotMatch(sql, /GRANT\s+[^;]*\b(UPDATE|DELETE)\b[^;]*ON\s+(TABLE\s+)?public\.audit_log\b/i);
  });
});
