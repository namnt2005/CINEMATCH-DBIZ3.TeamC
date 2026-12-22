import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { getDb, parseCsv, closeDatabase } from '../../lib/db/client.js';

// T095 (specs/010-m10-backoffice): the SC-34 overview on node:sqlite with the seed (research R10, contracts/audit-api.contract.md).
// SR-372, FR-004, FR-008, BR-003, OQ 4, OQ 11. Expected counts come from the owning modules' seed CSV files (and their samples files).
// Facade chosen by this test: getOverview(session) in lib/db/overview.js →
//   { role, tiles: [{ key, count, oldest?, href, failed? }], demand?, report?, latest_actions }
// Tile keys are the menu keys of lib/admin/menu.js: moderation, verification, locations, legal_rules.
const overview = () => import('../../lib/db/overview.js');
const STAFF = { role: 'vfda_staff', isAuthenticated: true, userId: '515529a9-46d9-559c-aab4-e5fb31eedeea' };
const LEGAL = { role: 'vfda_legal', isAuthenticated: true, userId: 'd8eb7d55-1c9f-59fe-8ebf-2c509ea2b49f' };
const ADMIN = { role: 'admin', isAuthenticated: true, userId: 'dffdeb6f-0d86-5bd0-8d0e-85962427b1d2' };
const MEMBER = { role: 'member', isAuthenticated: true, userId: '118de3c8-88eb-5003-a2f9-26bbdd0186ae' };

// lib/db/client.js also loads data/seed/samples/<table>_samples.csv after the seed (today legal_rule_samples.csv,
// 2 more draft rules), so the expected rows are the seed file plus its samples file when there is one.
function readCsv(file) {
  const [header, ...rows] = parseCsv(fs.readFileSync(file, 'utf8'));
  return rows.filter(r => r.length === header.length).map(r => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}
function table(file) {
  const sample = `data/seed/samples/${file.replace(/^\d+_/, '').replace(/\.csv$/, '')}_samples.csv`;
  return [...readCsv(`data/seed/${file}`), ...(fs.existsSync(sample) ? readCsv(sample) : [])];
}
const tile = (out, key) => out.tiles.find(t => t.key === key);
/** Start of the current quarter in Vietnam time. */
function currentQuarterStart(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600e3);
  const month = Math.floor(vn.getUTCMonth() / 3) * 3 + 1;
  return `${vn.getUTCFullYear()}-${String(month).padStart(2, '0')}-01`;
}

describe('SC-34 overview on node:sqlite (T095)', () => {
  beforeEach(() => closeDatabase());

  test('SR-372: each tile count equals the owning module count (moderation with its oldest submitted_at, verification, locations awaiting contact, draft rules)', async () => {
    const { getOverview } = await overview();
    const out = await getOverview(ADMIN);
    const pending = table('48_moderation_item.csv').filter(r => r.content_status === 'pending');
    assert.equal(pending.length, 2, 'the seed has 2 pending items');
    assert.equal(tile(out, 'moderation').count, pending.length);
    const oldest = pending.map(r => r.submitted_at).sort((a, b) => new Date(a) - new Date(b))[0];
    assert.equal(new Date(tile(out, 'moderation').oldest).getTime(), new Date(oldest).getTime());
    assert.equal(tile(out, 'verification').count, table('30_verification_request.csv').filter(r => r.status === 'pending').length);
    assert.equal(tile(out, 'locations').count, table('22_location.csv').filter(r => r.intake_status === 'awaiting_contact').length);
    assert.equal(tile(out, 'legal_rules').count, table('17_legal_rule.csv').filter(r => r.status === 'draft').length);
    for (const t of out.tiles) assert.ok(t.href?.startsWith('/admin'), t.key);
  });

  test('R10, BR-003: the demand summary of the current quarter (I1 total, I2 countries, I5 confirmed) agrees with the demand index', async () => {
    const { getOverview } = await overview();
    const { getDemand } = await import('../../lib/db/demand.js');
    const start = currentQuarterStart();
    const index = Object.fromEntries((await getDemand(STAFF, { granularity: 'quarter', start })).indicators.map(i => [i.id, i]));
    const { demand } = await getOverview(STAFF);
    assert.equal(demand.period.start, start);
    for (const id of ['I1', 'I2', 'I5']) assert.equal(demand.statuses[id], index[id].status, id);
    assert.equal(demand.i1_total, index.I1.status === 'ok' ? index.I1.sample_size : null, 'no figure under 5 (Not enough data)');
    assert.equal(demand.i2_countries, index.I2.status === 'ok' ? index.I2.value.length : null);
    assert.equal(demand.i5_confirmed, index.I5.status === 'ok' ? index.I5.value.confirmed : null);
  });

  test('data-model §3: the report status of the current quarter is derived (none, then reread)', async () => {
    const { getOverview } = await overview();
    const start = currentQuarterStart();
    getDb().prepare('DELETE FROM quarterly_report WHERE period_start = ?').run(start);   // in-memory only
    assert.equal((await getOverview(STAFF)).report.status, 'none');
    const end = new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)) + 2, 0)).toISOString().slice(0, 10);
    getDb().prepare(`INSERT INTO quarterly_report (report_id, period_start, period_end, demand_index, narrative_vi, narrative_en, reread_by)
      VALUES (?, ?, ?, '[]', 'Có 6 dự án [I1].', '6 projects [I1].', ?)`).run(randomUUID(), start, end, STAFF.userId);
    assert.equal((await getOverview(STAFF)).report.status, 'reread');
  });

  test('OQ 4: admin gets the 4 newest audit records; vfda_staff gets no latest actions', async () => {
    const { getOverview } = await overview();
    const newest = table('49_audit_log.csv').sort((a, b) => new Date(b.logged_at) - new Date(a.logged_at)).slice(0, 4).map(r => r.audit_log_id);
    const admin = await getOverview(ADMIN);
    assert.deepEqual(admin.latest_actions.map(a => a.audit_log_id), newest);
    assert.deepEqual((await getOverview(STAFF)).latest_actions, []);
  });

  test('OQ 11, FR-004: vfda_legal sees the draft-rule tile only, no demand (panel #10), no report (panel #11) and no latest actions', async () => {
    const { getOverview } = await overview();
    const out = await getOverview(LEGAL);
    assert.deepEqual(out.tiles.map(t => t.key), ['legal_rules']);
    assert.equal(tile(out, 'legal_rules').count, table('17_legal_rule.csv').filter(r => r.status === 'draft').length);
    assert.ok(!('demand' in out), 'no demand key');
    assert.ok(!('report' in out), 'no report key');
    assert.deepEqual(out.latest_actions, []);
  });

  test('R10: vfda_staff sees moderation, verification and locations tiles — no legal-rules tile', async () => {
    const { getOverview } = await overview();
    assert.deepEqual((await getOverview(STAFF)).tiles.map(t => t.key).sort(), ['locations', 'moderation', 'verification']);
  });

  test('SR-372: a source that fails marks only its own tile as failed', async () => {
    const { getOverview } = await overview();
    getDb().exec('ALTER TABLE verification_request RENAME TO verification_request_hidden_t095');   // in-memory only
    const out = await getOverview(ADMIN);
    assert.equal(tile(out, 'verification').failed, true);
    assert.equal(tile(out, 'verification').count ?? null, null);
    for (const key of ['moderation', 'locations', 'legal_rules']) {
      assert.ok(!tile(out, key).failed, key);
      assert.equal(typeof tile(out, key).count, 'number', key);
    }
  });

  test('SC-34 #2: the menu counts come from the overview tiles', async () => {
    const { getOverview } = await overview();
    const { adminMenu } = await import('../../lib/admin/menu.js');
    const out = await getOverview(STAFF);
    const items = adminMenu('vfda_staff', Object.fromEntries(out.tiles.map(t => [t.key, t.count])));
    assert.equal(items.find(i => i.key === 'moderation').count, 2);
    assert.equal(items.find(i => i.key === 'verification').count, tile(out, 'verification').count);
  });

  test('SR-371: member cannot read the overview (FORBIDDEN)', async () => {
    const { getOverview } = await overview();
    await assert.rejects(() => getOverview(MEMBER), (e) => e.code === 'FORBIDDEN');
  });
});
