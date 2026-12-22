import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T074 (specs/010-m10-backoffice): SC-40 #4, #12–#13, lib/reports/view.js (data-model §3, research R6–R7). FR-006, FR-007, BR-004.
// API chosen by this test:
//   reportStatus(report)                → 'none' | 'drafted' | 'reread' | 'exported'
//   reportSteps(report)                 → [{ key: 'figures'|'commentary'|'reread'|'export', done }]
//   exportBlockers(report, unreferenced) → codes, empty when the export is open:
//                                          'REREAD_REQUIRED', 'reports.error.narrative_missing', 'reports.error.references'
const view = () => import('../../lib/reports/view.js');
const base = { report_id: 'r1', period_start: '2026-07-01', period_end: '2026-09-30', narrative_vi: '', narrative_en: '', reread_by: null, exported_at: null };
const drafted = { ...base, narrative_vi: 'Có 6 dự án [I1].', narrative_en: '6 projects [I1].' };
const reread = { ...drafted, reread_by: '515529a9-46d9-559c-aab4-e5fb31eedeea' };
const exported = { ...reread, exported_at: '2026-12-22T10:00:00+07:00', report_pdf_url: 'r1/x.pdf' };

describe('SC-40 report view (T074)', () => {
  test('data-model §3: the status is derived — exported_at → exported; reread_by → reread; a narrative → drafted; else none', async () => {
    const { reportStatus } = await view();
    assert.equal(reportStatus(null), 'none');
    assert.equal(reportStatus(base), 'none');
    assert.equal(reportStatus({ ...base, narrative_en: 'x' }), 'drafted');
    assert.equal(reportStatus(drafted), 'drafted');
    assert.equal(reportStatus(reread), 'reread');
    assert.equal(reportStatus(exported), 'exported');
  });

  test('SC-40 #4: the steps are Figures → Commentary → Reread → Export, done in order', async () => {
    const { reportSteps } = await view();
    assert.deepEqual(reportSteps(base).map(s => s.key), ['figures', 'commentary', 'reread', 'export']);
    assert.deepEqual(reportSteps(base).map(s => s.done), [true, false, false, false]);
    assert.deepEqual(reportSteps(drafted).map(s => s.done), [true, true, false, false]);
    assert.deepEqual(reportSteps(reread).map(s => s.done), [true, true, true, false]);
    assert.deepEqual(reportSteps(exported).map(s => s.done), [true, true, true, true]);
  });

  test('BR-004 / US-3 Sc2: the export is closed until a staff member rereads the report', async () => {
    const { exportBlockers } = await view();
    assert.ok(exportBlockers(drafted, []).includes('REREAD_REQUIRED'));
    assert.deepEqual(exportBlockers(reread, []), []);
  });

  test('OQ 14: an empty narrative_vi or narrative_en closes the export with reports.error.narrative_missing', async () => {
    const { exportBlockers } = await view();
    assert.ok(exportBlockers({ ...reread, narrative_vi: '' }, []).includes('reports.error.narrative_missing'));
    assert.ok(exportBlockers({ ...reread, narrative_en: '   ' }, []).includes('reports.error.narrative_missing'));
  });

  test('BR-004, SC-40 #8: a number without its indicator reference closes the export with reports.error.references', async () => {
    const { exportBlockers } = await view();
    assert.ok(exportBlockers(reread, [{ number: '42', tag: null }]).includes('reports.error.references'));
  });

  test('SC-40 #12–#13: several reasons are listed together, each once', async () => {
    const { exportBlockers } = await view();
    const out = exportBlockers({ ...base, narrative_en: '7 countries.' }, [{ number: '7', tag: null }]);
    assert.deepEqual([...out].sort(), ['REREAD_REQUIRED', 'reports.error.narrative_missing', 'reports.error.references']);
  });
});
