import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCsv, closeDatabase } from '../../lib/db/client.js';

// T059 (specs/010-m10-backoffice): the demand index on node:sqlite with the seed (research R5, contracts/demand-reports-api.contract.md).
// US-2 Sc1, Sc3, FR-003..FR-005, BR-003, Q1, D3. The expected figures are computed here from the seed CSV files.
// Facade chosen by this test: getDemand(session, { granularity, start }) in lib/db/demand.js → the contract body
// { period, computed_at, indicators } with the value shapes of tests/unit/demand-index.test.js.
// Red until D3 (T011) adds project.created_at and location_query.created_at to the seed through the generators.
const demand = () => import('../../lib/db/demand.js');
const STAFF = { role: 'vfda_staff', isAuthenticated: true, userId: '515529a9-46d9-559c-aab4-e5fb31eedeea' };
const ADMIN = { role: 'admin', isAuthenticated: true, userId: 'dffdeb6f-0d86-5bd0-8d0e-85962427b1d2' };
const LEGAL = { role: 'vfda_legal', isAuthenticated: true, userId: 'd8eb7d55-1c9f-59fe-8ebf-2c509ea2b49f' };
const MEMBER = { role: 'member', isAuthenticated: true, userId: '118de3c8-88eb-5003-a2f9-26bbdd0186ae' };
const PARTNER = { role: 'partner', isAuthenticated: true, userId: '1396ef42-92a1-55ca-bfd0-199050d5411b' };

function table(file) {
  const [header, ...rows] = parseCsv(fs.readFileSync(`data/seed/${file}`, 'utf8'));
  return { header, rows: rows.filter(r => r.length === header.length).map(r => Object.fromEntries(header.map((h, i) => [h, r[i]]))) };
}
const vnDay = (iso) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const within = (iso, { start, end }) => Boolean(iso) && vnDay(iso) >= start && vnDay(iso) <= end;
const tally = (items, key) => Object.entries(items.reduce((acc, v) => ({ ...acc, [key(v)]: (acc[key(v)] || 0) + 1 }), {}));

/** The R5 computation, written again from the CSV files. */
function expected(period) {
  const project = table('09_project.csv');
  const query = table('25_location_query.csv');
  assert.ok(project.header.includes('created_at'), 'D3 not built yet: data/seed/09_project.csv has no created_at');
  assert.ok(query.header.includes('created_at'), 'D3 not built yet: data/seed/25_location_query.csv has no created_at');
  const country = Object.fromEntries(table('02_producer_organisation.csv').rows.map(o => [o.producer_org_id, o.country]));
  const ps = project.rows.filter(p => within(p.created_at, period));
  const ids = new Set(ps.map(p => p.project_id));
  const provinces = table('13_project_province.csv').rows.filter(r => ids.has(r.project_id));
  const scenes = query.rows.filter(q => within(q.created_at, period)).flatMap(q => JSON.parse(q.attributes || '{}').scene_types || []);
  const sent = table('31_collab_request.csv').rows.filter(r => ids.has(r.project_id) && within(r.sent_at, period));
  const requested = new Set(sent.map(r => r.project_id));
  const confirmed = new Set(sent.filter(r => r.status === 'confirmed').map(r => r.project_id));
  return {
    n: ps.length,
    i1: Object.fromEntries(tally(ps, p => `${p.segment}|${p.format}`)),
    i2: Object.fromEntries(tally(ps, p => country[p.producer_org_id])),
    provinces: Object.fromEntries(tally(provinces, r => String(r.province_id))),
    scenes: Object.fromEntries(tally(scenes, s => s)),
    i5: { base: ps.length, requested: requested.size, confirmed: confirmed.size }
  };
}
const byId = (body) => Object.fromEntries(body.indicators.map(i => [i.id, i]));
const status = (n) => (n >= 5 ? 'ok' : 'not_enough_data');

function assertMatches(body, period) {
  const want = expected(period);
  const got = byId(body);
  assert.deepEqual(body.indicators.map(i => i.id), ['I1', 'I2', 'I3', 'I4', 'I5', 'I6']);
  for (const i of body.indicators) assert.equal(typeof i.sample_size, 'number', `${i.id} has a sample size`);
  for (const id of ['I1', 'I2', 'I5']) {
    assert.equal(got[id].sample_size, want.n, `${id} sample size`);
    assert.equal(got[id].status, status(want.n), `${id} status`);
  }
  if (want.n >= 5) {
    assert.deepEqual(Object.fromEntries(got.I1.value.map(v => [`${v.segment}|${v.format}`, v.count])), want.i1);
    assert.deepEqual(Object.fromEntries(got.I2.value.map(v => [v.country, v.count])), want.i2);
    assert.deepEqual({ base: got.I5.value.base, requested: got.I5.value.requested, confirmed: got.I5.value.confirmed }, want.i5);
  } else {
    for (const id of ['I1', 'I2', 'I5']) assert.equal(got[id].value ?? null, null, `${id}: no value under 5`);
  }
  if (got.I3.status === 'ok') {
    for (const p of got.I3.value.provinces) assert.equal(p.count, want.provinces[String(p.province_id)], `province ${p.province_id}`);
    for (const s of got.I3.value.scene_types) assert.equal(s.count, want.scenes[s.scene_type], `scene ${s.scene_type}`);
  }
  for (const id of ['I4', 'I6']) assert.equal(got[id].status, 'post_launch', `${id} (Q1)`);
}

describe('Demand index on node:sqlite (T059)', () => {
  beforeEach(() => closeDatabase());

  test('US-2 Sc1, FR-003, BR-003: Q3 2026 gives the six indicators and sample sizes computed from the seed', async () => {
    const { getDemand } = await demand();
    const body = await getDemand(STAFF, { granularity: 'quarter', start: '2026-07-01' });
    assert.deepEqual(body.period, { granularity: 'quarter', start: '2026-07-01', end: '2026-09-30' });
    assert.ok(!Number.isNaN(Date.parse(body.computed_at)), 'computed_at is a time');
    assertMatches(body, body.period);
    assert.ok(expected(body.period).n >= 5, 'D3 seed: at least 5 projects created in Q3 2026');
  });

  test('US-2 Sc3, FR-005: September 2026 recomputes every indicator for that month only', async () => {
    const { getDemand } = await demand();
    const body = await getDemand(ADMIN, { granularity: 'month', start: '2026-09-01' });
    assert.deepEqual(body.period, { granularity: 'month', start: '2026-09-01', end: '2026-09-30' });
    assertMatches(body, body.period);
  });

  test('BR-003 (edge case): a period with no data gives not_enough_data or post_launch for every indicator', async () => {
    const { getDemand } = await demand();
    const body = await getDemand(STAFF, { granularity: 'month', start: '2025-01-01' });
    for (const i of body.indicators) {
      assert.ok(['not_enough_data', 'post_launch'].includes(i.status), `${i.id}: ${i.status}`);
      assert.equal(i.value ?? null, null, i.id);
    }
  });

  test('FR-005: a period starting after today is refused with demand.error.period', async () => {
    const { getDemand } = await demand();
    await assert.rejects(() => getDemand(STAFF, { granularity: 'year', start: '2999-01-01' }),
      (e) => e.code === 'VALIDATION_ERROR' && e.fields?.period === 'demand.error.period');
  });

  test('FR-004: vfda_legal, member and partner cannot read the demand index (FORBIDDEN)', async () => {
    const { getDemand } = await demand();
    for (const session of [LEGAL, MEMBER, PARTNER]) {
      await assert.rejects(() => getDemand(session, { granularity: 'quarter', start: '2026-07-01' }), (e) => e.code === 'FORBIDDEN', session.role);
    }
  });

  test('plan Performance Goals: one year of seed data takes under 1 s', async () => {
    const { getDemand } = await demand();
    await getDemand(STAFF, { granularity: 'month', start: '2026-01-01' });   // warm the database
    const t0 = performance.now();
    await getDemand(STAFF, { granularity: 'year', start: '2026-01-01' });
    assert.ok(performance.now() - t0 < 1000, 'year 2026 in under 1 s');
  });
});
