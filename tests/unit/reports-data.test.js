import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { getDb, getOne, query, closeDatabase } from '../../lib/db/client.js';

// T077 (specs/010-m10-backoffice): the quarterly report on node:sqlite with the seed (research R6, R7, data-model §3).
// US-3 Sc1–3, FR-006, FR-007, BR-004, BR-005, D2, OQ 6, OQ 14. Facade chosen by this test, lib/db/reports.js:
//   createReport(session, { start }) → the report row (one per quarter; NO_DATA when nothing can be shown)
//   getReport(session, id) · saveReport(session, id, { narrative_vi, narrative_en }) · draftReport(session, id, { env, client })
//   markReread(session, id) · exportReport(session, id) → { url, expires_in, file_name, exported_at }
// Errors: code REREAD_REQUIRED; VALIDATION_ERROR with fields.narrative_vi / fields.narrative_en
// ('reports.error.narrative' or 'reports.error.narrative_missing') or fields.references ('reports.error.references').
const reports = () => import('../../lib/db/reports.js');
const storage = () => import('../../lib/storage/vfda-reports.js');
const STAFF = { role: 'vfda_staff', isAuthenticated: true, userId: '515529a9-46d9-559c-aab4-e5fb31eedeea' };   // Thu Hà
const PHUC = { role: 'vfda_staff', isAuthenticated: true, userId: '74749444-a35e-5c4b-892b-2f8cb8cf80b9' };    // Lê Hoàng Phúc
const LEGAL = { role: 'vfda_legal', isAuthenticated: true, userId: 'd8eb7d55-1c9f-59fe-8ebf-2c509ea2b49f' };
const MEMBER = { role: 'member', isAuthenticated: true, userId: '118de3c8-88eb-5003-a2f9-26bbdd0186ae' };
const SEED_Q3 = '3f5f4ebf-471f-5dfc-b044-9841ecab8c88';
const INDEX = [
  { id: 'I1', status: 'ok', sample_size: 6, value: [{ segment: 'A', format: 'feature', count: 4 }, { segment: 'B', format: 'tv', count: 2 }] },
  { id: 'I2', status: 'ok', sample_size: 6, value: [{ country: 'GB', count: 3 }, { country: 'JP', count: 3 }] },
  { id: 'I3', status: 'not_enough_data', sample_size: 3, value: null },
  { id: 'I4', status: 'post_launch', sample_size: 0, value: null },
  { id: 'I5', status: 'ok', sample_size: 6, value: { base: 6, requested: 4, confirmed: 2, requested_pct: 66.7, confirmed_pct: null } },
  { id: 'I6', status: 'post_launch', sample_size: 0, value: null }
];
const GOOD = { narrative_vi: 'Trong Q2 2026 có 6 dự án [I1].', narrative_en: 'In Q2 2026, 6 projects [I1] were created.' };

/** A Q2 2026 report with frozen figures, inserted in the in-memory database only (the seed CSV is not touched). */
function insertReport(over = {}) {
  const id = randomUUID();
  const row = { report_id: id, period_start: '2026-04-01', period_end: '2026-06-30', demand_index: JSON.stringify(INDEX), narrative_vi: '', narrative_en: '',
    reread_by: null, report_pdf_url: null, exported_at: null, ...over };
  getDb().prepare(`INSERT INTO quarterly_report (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`).run(...Object.values(row));
  return id;
}
const row = (id) => getOne('SELECT * FROM quarterly_report WHERE report_id = ?', [id]);
const auditOf = (id, action) => query('SELECT * FROM audit_log WHERE target_id = ? AND action = ?', [id, action]);
const useMemoryStore = async () => { const s = await storage(); s.setVfdaReportsForTests(s.memoryAdapter()); };
const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

describe('Quarterly report on node:sqlite (T077)', () => {
  beforeEach(async () => { closeDatabase(); await useMemoryStore(); });

  test('R6: creating Q3 2026 again reopens the seed report (one report per quarter)', async () => {
    const { createReport } = await reports();
    const out = await createReport(STAFF, { start: '2026-07-01' });
    assert.equal(out.report_id, SEED_Q3);
    assert.equal(query("SELECT * FROM quarterly_report WHERE period_start = '2026-07-01'").length, 1);
  });

  test('R6, FR-006: a new report freezes demand_index from the demand index; a second create returns the same report', async () => {
    const { createReport } = await reports();
    const { getDemand } = await import('../../lib/db/demand.js');
    getDb().prepare("DELETE FROM quarterly_report WHERE period_start = '2026-07-01'").run();   // in-memory only
    const first = await createReport(STAFF, { start: '2026-07-01' });
    const frozen = json(row(first.report_id).demand_index);
    const live = (await getDemand(STAFF, { granularity: 'quarter', start: '2026-07-01' })).indicators;
    assert.deepEqual(frozen.map(i => [i.id, i.status, i.sample_size]), live.map(i => [i.id, i.status, i.sample_size]));
    assert.equal(row(first.report_id).narrative_vi, '');
    assert.equal((await createReport(PHUC, { start: '2026-07-01' })).report_id, first.report_id);
  });

  test('edge case: NO_DATA when every indicator is not_enough_data or post_launch; nothing is created', async () => {
    const { createReport } = await reports();
    const before = query('SELECT report_id FROM quarterly_report').length;
    await assert.rejects(() => createReport(STAFF, { start: '2025-01-01' }), (e) => e.code === 'NO_DATA');
    assert.equal(query('SELECT report_id FROM quarterly_report').length, before);
  });

  test('data-model §2: a narrative is limited to 8,000 characters', async () => {
    const { saveReport } = await reports();
    const id = insertReport();
    await saveReport(STAFF, id, { narrative_vi: 'a'.repeat(8000), narrative_en: 'b' });
    await assert.rejects(() => saveReport(STAFF, id, { narrative_vi: 'a'.repeat(8001) }),
      (e) => e.code === 'VALIDATION_ERROR' && e.fields?.narrative_vi === 'reports.error.narrative');
    assert.equal(row(id).narrative_vi.length, 8000);
  });

  test('D2, R6: reread sets reread_by to the current user and writes exactly one report.reread (SQLite trigger)', async () => {
    const { saveReport, markReread } = await reports();
    const id = insertReport();
    await saveReport(STAFF, id, GOOD);
    await markReread(PHUC, id);
    assert.equal(row(id).reread_by, PHUC.userId);
    const audit = auditOf(id, 'report.reread');
    assert.equal(audit.length, 1);
    assert.equal(audit[0].admin_id, PHUC.userId);
  });

  test('BR-004 / US-3 Sc2: export before the reread gives REREAD_REQUIRED and nothing is written', async () => {
    const { saveReport, exportReport } = await reports();
    const id = insertReport();
    await saveReport(STAFF, id, GOOD);
    await assert.rejects(() => exportReport(STAFF, id), (e) => e.code === 'REREAD_REQUIRED');
    assert.equal(row(id).exported_at ?? null, null);
    assert.equal(row(id).report_pdf_url ?? null, null);
    assert.equal(auditOf(id, 'report.export').length, 0);
  });

  test('BR-004, OQ 6: an edit after the reread clears reread_by, so the export needs a new reread', async () => {
    const { saveReport, markReread, exportReport } = await reports();
    const id = insertReport();
    await saveReport(STAFF, id, GOOD);
    await markReread(STAFF, id);
    await saveReport(STAFF, id, { narrative_en: 'In Q2 2026, 6 projects [I1] were created, 4 of them feature films [I1].' });
    assert.equal(row(id).reread_by ?? null, null, 'reread_by cleared');
    await assert.rejects(() => exportReport(STAFF, id), (e) => e.code === 'REREAD_REQUIRED');
    assert.equal(auditOf(id, 'report.export').length, 0);
  });

  test('BR-004 (R7): a number without its indicator reference blocks the export with reports.error.references', async () => {
    const { saveReport, markReread, exportReport } = await reports();
    const id = insertReport();
    await saveReport(STAFF, id, { ...GOOD, narrative_en: 'In Q2 2026, 6 projects [I1] came from 42 countries.' });
    await markReread(STAFF, id);
    await assert.rejects(() => exportReport(STAFF, id), (e) => e.code === 'VALIDATION_ERROR' && e.fields?.references === 'reports.error.references');
    assert.equal(row(id).exported_at ?? null, null);
    assert.equal(auditOf(id, 'report.export').length, 0);
  });

  test('OQ 14 (Nguyễn Trần Nam, 21/12/2026): an empty narrative_vi or narrative_en blocks the export with reports.error.narrative_missing, naming the language', async () => {
    const { saveReport, markReread, exportReport } = await reports();
    for (const missing of ['narrative_vi', 'narrative_en']) {
      const id = insertReport();
      await saveReport(STAFF, id, { ...GOOD, [missing]: '' });
      await markReread(STAFF, id);
      await assert.rejects(() => exportReport(STAFF, id),
        (e) => e.code === 'VALIDATION_ERROR' && e.fields?.[missing] === 'reports.error.narrative_missing', missing);
      assert.equal(row(id).exported_at ?? null, null, missing);
      assert.equal(auditOf(id, 'report.export').length, 0, missing);
    }
  });

  test('US-3 Sc3, FR-007: after the reread the export sets report_pdf_url and exported_at and writes exactly one report.export', async () => {
    const { saveReport, markReread, exportReport } = await reports();
    const id = insertReport();
    await saveReport(STAFF, id, GOOD);
    await markReread(STAFF, id);
    const out = await exportReport(STAFF, id);
    assert.equal(out.expires_in, 60);
    assert.equal(out.file_name, 'VFDA_Q2-2026_demand-index.pdf');
    assert.ok(out.url);
    const r = row(id);
    assert.match(r.report_pdf_url, new RegExp(`^${id}/[0-9a-f-]{36}\\.pdf$`));
    assert.ok(r.exported_at);
    const audit = auditOf(id, 'report.export');
    assert.equal(audit.length, 1);
    assert.equal(audit[0].admin_id, STAFF.userId);
  });

  test('BR-005: a failing audit insert rolls the export back (exported_at stays empty)', async () => {
    const { saveReport, markReread, exportReport } = await reports();
    const id = insertReport();
    await saveReport(STAFF, id, GOOD);
    await markReread(STAFF, id);
    getDb().exec("CREATE TEMP TRIGGER t077_audit_down BEFORE INSERT ON audit_log WHEN NEW.action = 'report.export' BEGIN SELECT RAISE(ABORT, 'audit down'); END;");
    await assert.rejects(() => exportReport(STAFF, id));
    assert.equal(row(id).exported_at ?? null, null);
    assert.equal(row(id).report_pdf_url ?? null, null);
    assert.equal(auditOf(id, 'report.export').length, 0);
  });

  test('FR-006 (R7): draftReport with the mock fills both narratives; a model that fails leaves the saved narratives untouched', async () => {
    const { draftReport, saveReport } = await reports();
    const id = insertReport();
    const mock = await draftReport(STAFF, id, { env: { LLM_PROVIDER: 'mock', NODE_ENV: 'test' } });
    assert.equal(mock.method, 'mock');
    assert.ok(row(id).narrative_vi.length > 0 && row(id).narrative_en.length > 0);
    await saveReport(STAFF, id, GOOD);
    const failing = { models: { generateContent: async () => { throw new Error('503'); } } };
    const none = await draftReport(STAFF, id, { env: { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', NODE_ENV: 'test' }, client: failing });
    assert.equal(none.method, 'none');
    assert.equal(row(id).narrative_vi, GOOD.narrative_vi);
    assert.equal(row(id).narrative_en, GOOD.narrative_en);
  });

  test('FR-007, SR-372: vfda_legal and member cannot create, read, edit, reread or export a report (FORBIDDEN)', async () => {
    const r = await reports();
    const id = insertReport();
    for (const session of [LEGAL, MEMBER]) {
      for (const [name, call] of [['createReport', () => r.createReport(session, { start: '2026-07-01' })], ['getReport', () => r.getReport(session, id)],
        ['saveReport', () => r.saveReport(session, id, GOOD)], ['markReread', () => r.markReread(session, id)], ['exportReport', () => r.exportReport(session, id)]]) {
        await assert.rejects(call, (e) => e.code === 'FORBIDDEN', `${session.role} ${name}`);
      }
    }
    assert.equal(row(id).narrative_vi, '');
    assert.equal(auditOf(id, 'report.reread').length, 0);
  });
});
