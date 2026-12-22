import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// T060 (specs/010-m10-backoffice): SC-39 #3–#15, lib/demand/view.js (research R5, R12). FR-003, BR-003, Q1.
// API chosen by this test: demandView(body) for the GET /api/admin/demand body →
//   { panels: [{ id, name_key, status, status_key, sample: { key, values: { n } }, bars: [{ label, value, pct }], table: { rows: [{ label, value }] } }],
//     source: { key, values: { computed_at } } }
// Text stays as dictionary keys; the screen translates them (R12). Keys are checked against lib/i18n/en.json (T067).
const view = () => import('../../lib/demand/view.js');
const EN = JSON.parse(fs.readFileSync('lib/i18n/en.json', 'utf8'));

const BODY = {
  period: { granularity: 'quarter', start: '2026-07-01', end: '2026-09-30' },
  computed_at: '2026-12-22T03:15:00Z',
  indicators: [
    { id: 'I1', status: 'ok', sample_size: 6, value: [{ segment: 'A', format: 'feature', count: 4 }, { segment: 'B', format: 'tv', count: 2 }] },
    { id: 'I2', status: 'ok', sample_size: 6, value: [{ country: 'GB', count: 3 }, { country: 'JP', count: 2 }, { country: 'FR', count: 1 }] },
    { id: 'I3', status: 'not_enough_data', sample_size: 3, value: null },
    { id: 'I4', status: 'post_launch', sample_size: 0, value: null },
    { id: 'I5', status: 'ok', sample_size: 6, value: { base: 6, requested: 4, confirmed: 2, requested_pct: 66.7, confirmed_pct: null } },
    { id: 'I6', status: 'post_launch', sample_size: 0, value: null }
  ]
};
const panel = (out, id) => out.panels.find(p => p.id === id);

describe('SC-39 view of the demand index (T060)', () => {
  test('SC-39 #3: one panel per indicator, in order, each with its name key', async () => {
    const { demandView } = await view();
    const out = demandView(BODY);
    assert.deepEqual(out.panels.map(p => p.id), ['I1', 'I2', 'I3', 'I4', 'I5', 'I6']);
    for (const p of out.panels) assert.ok(EN[p.name_key], `${p.id}: ${p.name_key} is in en.json`);
    assert.equal(new Set(out.panels.map(p => p.name_key)).size, 6, 'six different names');
  });

  test('BR-003, SC-39 #7: every indicator carries the label n = … with its sample size', async () => {
    const { demandView } = await view();
    for (const p of demandView(BODY).panels) {
      const ind = BODY.indicators.find(i => i.id === p.id);
      assert.equal(p.sample.values.n, ind.sample_size, p.id);
      assert.match(String(EN[p.sample.key]), /\{n\}/, `${p.id}: the label has {n}`);
    }
  });

  test('BR-003: under 5 records the panel reads Not enough data and shows no bar and no row', async () => {
    const { demandView } = await view();
    const p = panel(demandView(BODY), 'I3');
    assert.equal(p.status, 'not_enough_data');
    assert.equal(EN[p.status_key], 'Not enough data');
    assert.deepEqual(p.bars, []);
    assert.deepEqual(p.table.rows, []);
  });

  test('Q1: I4 and I6 read Post-launch — no data source yet and show no figure', async () => {
    const { demandView } = await view();
    const out = demandView(BODY);
    for (const id of ['I4', 'I6']) {
      const p = panel(out, id);
      assert.equal(p.status, 'post_launch', id);
      assert.equal(EN[p.status_key], 'Post-launch — no data source yet', id);
      assert.deepEqual(p.bars, [], id);
    }
  });

  test('SC-39 #5–#6: table rows and chart bars come from the index, and every chart has its table alternative', async () => {
    const { demandView } = await view();
    const out = demandView(BODY);
    const i2 = panel(out, 'I2');
    assert.deepEqual(i2.bars.map(b => [b.label, b.value]), [['GB', 3], ['JP', 2], ['FR', 1]]);
    assert.deepEqual(i2.table.rows.map(r => [r.label, r.value]), [['GB', 3], ['JP', 2], ['FR', 1]]);
    assert.equal(i2.bars[0].pct, 100, 'the largest bar is full width');
    for (const p of out.panels) assert.equal(p.table.rows.length >= p.bars.length, true, `${p.id}: a row for every bar`);
    assert.equal(panel(out, 'I1').bars.length, 2);
  });

  test('BR-003: I5 shows a percentage only where the index gives one', async () => {
    const { demandView } = await view();
    const rows = panel(demandView(BODY), 'I5').table.rows;
    assert.ok(rows.some(r => String(r.value).includes('66.7') || r.pct === 66.7), 'requested 66.7 %');
    assert.ok(!rows.some(r => /NaN|undefined|null/.test(String(r.value))), 'no empty percentage is printed');
  });

  test('SC-39 #15: the source note carries the computation time', async () => {
    const { demandView } = await view();
    const out = demandView(BODY);
    assert.ok(EN[out.source.key], `${out.source.key} is in en.json`);
    assert.equal(out.source.values.computed_at, BODY.computed_at);
  });
});
