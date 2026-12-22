import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T058 (specs/010-m10-backoffice): the demand index, lib/demand/index.js, on synthetic rows (research R5).
// FR-003, BR-003, Q1, D3. API chosen by this test:
//   demandIndex(rows, period) → { indicators: [{ id: 'I1'..'I6', status: 'ok'|'not_enough_data'|'post_launch', sample_size, value }] }
//   rows = { projects:  [{ project_id, segment, format, country, created_at, updated_at }],
//            provinces: [{ project_id, province_id }],
//            queries:   [{ query_id, created_at, scene_types: [] }],
//            requests:  [{ request_id, project_id, status, sent_at }] }
//   I5 value = { base, requested, confirmed, requested_pct, confirmed_pct } (a percentage is null when its base is under 5).
const index = () => import('../../lib/demand/index.js');
const Q3 = { granularity: 'quarter', start: '2026-07-01', end: '2026-09-30' };
const IN = (d) => `2026-08-${String(d).padStart(2, '0')}T10:00:00+07:00`;
const OUT = '2026-05-10T10:00:00+07:00';

const project = (n, over = {}) => ({ project_id: `p${n}`, segment: 'A', format: 'feature', country: 'GB', created_at: IN(n), updated_at: IN(n), ...over });
const projects = (count, over = {}) => Array.from({ length: count }, (_, i) => project(i + 1, over));
const query = (n, scene_types, over = {}) => ({ query_id: `q${n}`, created_at: IN(n), scene_types, ...over });
const rows = (over = {}) => ({ projects: [], provinces: [], queries: [], requests: [], ...over });
const byId = (out) => Object.fromEntries(out.indicators.map(i => [i.id, i]));

describe('BR-003: sample size (T058)', () => {
  test('BR-003: the six indicators I1..I6 are always present and every one has a sample_size', async () => {
    const { demandIndex } = await index();
    for (const r of [rows(), rows({ projects: projects(8) })]) {
      const out = demandIndex(r, Q3);
      assert.deepEqual(out.indicators.map(i => i.id), ['I1', 'I2', 'I3', 'I4', 'I5', 'I6']);
      for (const i of out.indicators) assert.equal(typeof i.sample_size, 'number', i.id);
    }
  });

  test('BR-003 / US-2 Sc2: n = 4 gives not_enough_data with no value; n = 5 gives a value', async () => {
    const { demandIndex } = await index();
    const four = byId(demandIndex(rows({ projects: projects(4) }), Q3));
    for (const id of ['I1', 'I2']) {
      assert.equal(four[id].sample_size, 4, id);
      assert.equal(four[id].status, 'not_enough_data', id);
      assert.equal(four[id].value ?? null, null, `${id}: no value under 5`);
    }
    const five = byId(demandIndex(rows({ projects: projects(5) }), Q3));
    for (const id of ['I1', 'I2']) {
      assert.equal(five[id].sample_size, 5, id);
      assert.equal(five[id].status, 'ok', id);
      assert.notEqual(five[id].value ?? null, null, `${id}: a value from 5`);
    }
  });

  test('BR-003: I5 shows a percentage only when its base has at least 5 records', async () => {
    const { demandIndex } = await index();
    const ps = projects(6);
    const requests = [
      { request_id: 'r1', project_id: 'p1', status: 'confirmed', sent_at: IN(10) },
      { request_id: 'r2', project_id: 'p2', status: 'confirmed', sent_at: IN(11) },
      { request_id: 'r3', project_id: 'p3', status: 'pending', sent_at: IN(12) },
      { request_id: 'r4', project_id: 'p4', status: 'declined', sent_at: IN(13) },
      { request_id: 'r5', project_id: 'p4', status: 'pending', sent_at: IN(14) }
    ];
    const i5 = byId(demandIndex(rows({ projects: ps, requests }), Q3)).I5;
    assert.equal(i5.status, 'ok');
    assert.equal(i5.sample_size, 6);
    assert.equal(i5.value.base, 6);
    assert.equal(i5.value.requested, 4, 'projects with at least one request sent in the period (p4 once)');
    assert.equal(i5.value.confirmed, 2);
    assert.equal(typeof i5.value.requested_pct, 'number', 'base 6 ≥ 5');
    assert.equal(i5.value.confirmed_pct ?? null, null, 'base of confirmed = 4 requested projects < 5');
  });
});

describe('Q1: I4 and I6 are post-launch (T058)', () => {
  test('Q1: I4 and I6 are always post_launch with no value, even when the rows hold budget or bottleneck data', async () => {
    const { demandIndex } = await index();
    const ps = projects(9, { budget_band: 'usd_1m_5m', bottleneck: 'permits' });
    for (const r of [rows(), rows({ projects: ps })]) {
      const out = byId(demandIndex(r, Q3));
      for (const id of ['I4', 'I6']) {
        assert.equal(out[id].status, 'post_launch', id);
        assert.equal(out[id].value ?? null, null, id);
      }
    }
  });
});

describe('D3 and counting (T058)', () => {
  test('D3: projects are counted by created_at, never by updated_at', async () => {
    const { demandIndex } = await index();
    const ps = [...projects(5), project(6, { created_at: OUT, updated_at: IN(20) }), project(7, { created_at: IN(21), updated_at: '2026-11-02T10:00:00+07:00' })];
    const i1 = byId(demandIndex(rows({ projects: ps }), Q3)).I1;
    assert.equal(i1.sample_size, 6, 'p6 (created in May, edited in August) is out; p7 (created in August, edited in November) is in');
  });

  test('D3: queries are counted by created_at in the period', async () => {
    const { demandIndex } = await index();
    const queries = [query(1, ['beach']), query(2, ['beach']), query(3, ['beach']), query(4, ['river']), query(5, ['river']), query(6, ['beach'], { created_at: OUT })];
    const i3 = byId(demandIndex(rows({ projects: projects(5), queries }), Q3)).I3;
    const beach = i3.value.scene_types.find(s => s.scene_type === 'beach');
    assert.equal(beach.count, 3, 'the May query is not counted');
  });

  test('FR-003 (OQ 5): I2 counts per project, so two projects of one producer count twice', async () => {
    const { demandIndex } = await index();
    const ps = [project(1, { country: 'JP' }), project(2, { country: 'JP' }), project(3, { country: 'FR' }), project(4, { country: 'GB' }), project(5, { country: 'GB' }), project(6, { country: 'GB' })];
    const i2 = byId(demandIndex(rows({ projects: ps }), Q3)).I2;
    assert.equal(i2.sample_size, 6);
    const count = (c) => i2.value.find(v => v.country === c)?.count;
    assert.deepEqual([count('GB'), count('JP'), count('FR')], [3, 2, 1]);
  });

  test('FR-003: I1 counts per segment × format', async () => {
    const { demandIndex } = await index();
    const ps = [project(1), project(2), project(3, { format: 'tv' }), project(4, { segment: 'B' }), project(5, { segment: 'B' })];
    const i1 = byId(demandIndex(rows({ projects: ps }), Q3)).I1;
    const cell = (s, f) => i1.value.find(v => v.segment === s && v.format === f)?.count;
    assert.deepEqual([cell('A', 'feature'), cell('A', 'tv'), cell('B', 'feature')], [2, 1, 2]);
  });

  test('FR-003: I3 gives the top 10 provinces and the top 10 scene types, largest first', async () => {
    const { demandIndex } = await index();
    const ps = projects(12);
    // province n is chosen by projects p1..pn, so province 12 is the largest and provinces 1 and 2 fall out of the top 10
    const provinces = ps.flatMap((_, i) => Array.from({ length: i + 1 }, (_, k) => ({ project_id: `p${k + 1}`, province_id: i + 1 })));
    const scenes = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
    const queries = scenes.flatMap((s, i) => Array.from({ length: i + 1 }, (_, k) => ({ ...query(k + 1, [s]), query_id: `q-${s}-${k}` })));
    const i3 = byId(demandIndex(rows({ projects: ps, provinces, queries }), Q3)).I3;
    assert.equal(i3.status, 'ok');
    assert.equal(i3.value.provinces.length, 10);
    assert.equal(i3.value.provinces[0].province_id, 12);
    assert.equal(i3.value.scene_types.length, 10);
    const counts = i3.value.scene_types.map(s => s.count);
    assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
    assert.equal(i3.value.scene_types[0].scene_type, 'l');
    assert.ok(!i3.value.scene_types.some(s => ['a', 'b'].includes(s.scene_type)), 'the two smallest are left out');
  });
});
