import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { getDb, getOne, query, closeDatabase } from '../../lib/db/client.js';

// T079 (specs/010-m10-backoffice): the quarterly report routes (contracts/demand-reports-api.contract.md, research R6–R8).
// FR-006, FR-007, BR-004, BR-005, OQ 14. Role from x-mock-role (NODE_ENV=test only); the mock vfda_staff is Nguyễn Thị Thu Hà.
// Route modules are imported per call, so each test reports its own failure until the module exists.
const STAFF_ID = '515529a9-46d9-559c-aab4-e5fb31eedeea';
const SEED_Q3 = '3f5f4ebf-471f-5dfc-b044-9841ecab8c88';
const ROUTES = {
  list: '../../app/api/admin/reports/route.js',
  item: '../../app/api/admin/reports/[id]/route.js',
  draft: '../../app/api/admin/reports/[id]/draft/route.js',
  reread: '../../app/api/admin/reports/[id]/reread/route.js',
  export: '../../app/api/admin/reports/[id]/export/route.js'
};
const INDEX = [
  { id: 'I1', status: 'ok', sample_size: 6, value: [{ segment: 'A', format: 'feature', count: 4 }, { segment: 'B', format: 'tv', count: 2 }] },
  { id: 'I2', status: 'ok', sample_size: 6, value: [{ country: 'GB', count: 3 }, { country: 'JP', count: 3 }] },
  { id: 'I3', status: 'not_enough_data', sample_size: 3, value: null },
  { id: 'I4', status: 'post_launch', sample_size: 0, value: null },
  { id: 'I5', status: 'ok', sample_size: 6, value: { base: 6, requested: 4, confirmed: 2, requested_pct: 66.7, confirmed_pct: null } },
  { id: 'I6', status: 'post_launch', sample_size: 0, value: null }
];
const GOOD = { narrative_vi: 'Trong Q2 2026 có 6 dự án [I1].', narrative_en: 'In Q2 2026, 6 projects [I1] were created.' };

async function call(route, method, { id, role = 'vfda_staff', body, qs = '' } = {}) {
  const mod = await import(ROUTES[route]);
  const headers = { 'content-type': 'application/json' };
  if (role) headers['x-mock-role'] = role;
  const suffix = { list: '', item: '', draft: '/draft', reread: '/reread', export: '/export' }[route];
  const url = `http://localhost:3000/api/admin/reports${id ? `/${id}` : ''}${suffix}${qs}`;
  return mod[method](new Request(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), { params: id ? { id } : {} });
}
function insertReport(over = {}) {
  const row = { report_id: randomUUID(), period_start: '2026-04-01', period_end: '2026-06-30', demand_index: JSON.stringify(INDEX), narrative_vi: '', narrative_en: '', ...over };
  getDb().prepare(`INSERT INTO quarterly_report (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`).run(...Object.values(row));
  return row.report_id;
}
const row = (id) => getOne('SELECT * FROM quarterly_report WHERE report_id = ?', [id]);
const auditOf = (id, action) => query('SELECT * FROM audit_log WHERE target_id = ? AND action = ?', [id, action]);

describe('Quarterly report routes on node:sqlite (T079)', () => {
  let savedProvider;
  beforeEach(async () => {
    closeDatabase();
    const s = await import('../../lib/storage/vfda-reports.js');
    s.setVfdaReportsForTests(s.memoryAdapter());
    savedProvider = process.env.LLM_PROVIDER;
  });
  afterEach(() => { if (savedProvider === undefined) delete process.env.LLM_PROVIDER; else process.env.LLM_PROVIDER = savedProvider; });

  test('FR-007, SR-372: vfda_legal, member and partner get 403 on every report route; signed out gets 401', async () => {
    const id = insertReport();
    const cases = [['list', 'GET', { qs: '?start=2026-07-01' }], ['list', 'POST', { body: { start: '2026-07-01' } }], ['item', 'PATCH', { id, body: GOOD }],
      ['draft', 'POST', { id }], ['reread', 'POST', { id }], ['export', 'POST', { id }]];
    for (const [route, method, options] of cases) {
      for (const role of ['vfda_legal', 'member', 'partner']) assert.equal((await call(route, method, { ...options, role })).status, 403, `${role} ${method} ${route}`);
      assert.equal((await call(route, method, { ...options, role: null })).status, 401, `guest ${method} ${route}`);
    }
    assert.equal(row(id).narrative_vi, '');
    assert.equal(auditOf(id, 'report.reread').length + auditOf(id, 'report.export').length, 0);
  });

  test('R6: GET ?start= gives the quarter report, or { exists: false }', async () => {
    const q3 = await call('list', 'GET', { qs: '?start=2026-07-01' });
    assert.equal(q3.status, 200);
    assert.equal((await q3.json()).report_id, SEED_Q3);
    assert.deepEqual(await (await call('list', 'GET', { qs: '?start=2025-01-01' })).json(), { exists: false });
  });

  test('R6: POST creates the quarter report (201 { report_id, status }) or returns the existing one; 409 NO_DATA', async () => {
    const existing = await call('list', 'POST', { body: { start: '2026-07-01' } });
    assert.ok([200, 201].includes(existing.status));
    assert.equal((await existing.json()).report_id, SEED_Q3);
    getDb().prepare("DELETE FROM quarterly_report WHERE period_start = '2026-07-01'").run();   // in-memory only
    const created = await call('list', 'POST', { body: { start: '2026-07-01' } });
    assert.equal(created.status, 201);
    const body = await created.json();
    assert.ok(body.report_id);
    assert.equal(body.status, 'none');
    const none = await call('list', 'POST', { body: { start: '2025-01-01' } });
    assert.equal(none.status, 409);
    assert.equal((await none.json()).error, 'NO_DATA');
  });

  test('OQ 6: PATCH saves the narratives, answers { report_id, status, reread_by, unreferenced } and clears the reread', async () => {
    const id = insertReport({ ...GOOD, reread_by: STAFF_ID });
    const res = await call('item', 'PATCH', { id, body: { narrative_en: 'In Q2 2026, 6 projects [I1] came from 42 countries.' } });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.report_id, id);
    assert.equal(body.status, 'drafted');
    assert.equal(body.reread_by, null);
    assert.ok(body.unreferenced.some(u => Number(u.number ?? u) === 42), 'the untagged 42 is listed');
  });

  test('FR-006: POST …/draft with LLM_PROVIDER=mock answers the narratives, method mock and unreferenced', async () => {
    process.env.LLM_PROVIDER = 'mock';
    const id = insertReport();
    const res = await call('draft', 'POST', { id });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.method, 'mock');
    assert.ok(body.narrative_vi && body.narrative_en);
    assert.deepEqual(body.unreferenced, []);
  });

  test('R7: POST …/draft with no provider answers method none and leaves the narratives as they were', async () => {
    delete process.env.LLM_PROVIDER;
    const id = insertReport(GOOD);
    const body = await (await call('draft', 'POST', { id })).json();
    assert.equal(body.method, 'none');
    assert.equal(row(id).narrative_vi, GOOD.narrative_vi);
  });

  test('BR-004: POST …/reread answers { reread_by_name, reread_at } and writes one report.reread', async () => {
    const id = insertReport(GOOD);
    const res = await call('reread', 'POST', { id });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.reread_by_name, 'Nguyễn Thị Thu Hà');
    assert.ok(!Number.isNaN(Date.parse(body.reread_at)));
    assert.equal(auditOf(id, 'report.reread').length, 1);
  });

  test('BR-004 / US-3 Sc2: export before the reread answers 409 REREAD_REQUIRED and writes nothing', async () => {
    const id = insertReport(GOOD);
    const res = await call('export', 'POST', { id });
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error, 'REREAD_REQUIRED');
    assert.equal(row(id).exported_at ?? null, null);
    assert.equal(auditOf(id, 'report.export').length, 0);
  });

  test('BR-004, OQ 6: reread, then edit, then export answers 409 REREAD_REQUIRED again', async () => {
    const id = insertReport(GOOD);
    await call('reread', 'POST', { id });
    await call('item', 'PATCH', { id, body: { narrative_vi: 'Trong Q2 2026 có 6 dự án [I1] mới.' } });
    const res = await call('export', 'POST', { id });
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error, 'REREAD_REQUIRED');
  });

  test('BR-004 (R7): a number without its reference answers 422 reports.error.references with the numbers', async () => {
    const id = insertReport({ ...GOOD, narrative_en: 'In Q2 2026, 6 projects [I1] came from 42 countries.' });
    await call('reread', 'POST', { id });
    const res = await call('export', 'POST', { id });
    assert.equal(res.status, 422);
    const body = await res.json();
    assert.equal(body.fields?.references, 'reports.error.references');
    assert.ok(JSON.stringify(body.unreferenced ?? body).includes('42'), 'the number is given');
    assert.equal(auditOf(id, 'report.export').length, 0);
  });

  test('OQ 14: an empty narrative_vi or narrative_en answers 422 reports.error.narrative_missing for that language', async () => {
    for (const missing of ['narrative_vi', 'narrative_en']) {
      const id = insertReport({ ...GOOD, [missing]: '' });
      await call('reread', 'POST', { id });
      const res = await call('export', 'POST', { id });
      assert.equal(res.status, 422, missing);
      assert.equal((await res.json()).fields?.[missing], 'reports.error.narrative_missing', missing);
      assert.equal(row(id).exported_at ?? null, null, missing);
    }
  });

  test('US-3 Sc3, FR-007: after the reread the export answers { url, expires_in: 60, file_name, exported_at } and writes one report.export', async () => {
    const id = insertReport(GOOD);
    await call('reread', 'POST', { id });
    const res = await call('export', 'POST', { id });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.expires_in, 60);
    assert.equal(body.file_name, 'VFDA_Q2-2026_demand-index.pdf');
    assert.ok(body.url);
    assert.ok(!Number.isNaN(Date.parse(body.exported_at)));
    assert.equal(auditOf(id, 'report.export').length, 1);
  });

  test('FR-006, FR-007: every report route is force-dynamic', async () => {
    for (const p of Object.values(ROUTES)) assert.equal((await import(p)).dynamic, 'force-dynamic', p);
  });
});
