import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getOne, closeDatabase } from '../../lib/db/client.js';
import { currentPeriod, periodOf, inPeriod } from '../../lib/demand/period.js';

// T008 / T014 (specs/010-m10-backoffice, D3): project.created_at and location_query.created_at are set when the row is
// created (M0 createProject, M3 query logging), and the demand index (FR-003, FR-005) counts a row in the period that
// contains that moment and in no other. The code was written before this test (Entry 26); this test checks it.
const projects = () => import('../../lib/db/projects.js');
const queries = () => import('../../lib/db/sqlite/queries.js');
const demand = () => import('../../lib/db/demand.js');

const PARK = { role: 'member', isAuthenticated: true, userId: '4ef79de6-8efb-58f7-8514-9c0532345ac4' };   // Harbour Line Films
const STAFF = { role: 'vfda_staff', isAuthenticated: true, userId: '515529a9-46d9-559c-aab4-e5fb31eedeea' };
const SCENE = 't008-floating-market';
const MIGRATION = path.join('supabase', 'migrations', '20261222000100_m10_reports.sql');

const ms = (iso) => Date.parse(iso);
/** The month before the current one (a past period, so it can be asked for). */
function previousMonth() {
  const { start } = currentPeriod('month');
  const [y, m] = start.split('-').map(Number);
  const prev = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
  return periodOf('month', prev).value;
}
const byId = (body) => Object.fromEntries(body.indicators.map(i => [i.id, i]));

describe('D3: created_at is set at creation (T008, T014)', () => {
  beforeEach(() => closeDatabase());

  test('D3: a project created through M0 gets created_at = now (Vietnam time) and updated_at equal to it', async () => {
    const { createProject } = await projects();
    const before = Date.now();
    const { project_id: id } = await createProject(PARK, { project_name: 'T008 Created At', format: 'feature', segment: 'A' });
    const after = Date.now();
    const row = getOne('SELECT created_at, updated_at FROM project WHERE project_id = ?', [id]);
    assert.ok(row.created_at, 'created_at is set');
    assert.match(row.created_at, /\+07:00$/, 'written in Vietnam time');
    assert.ok(ms(row.created_at) >= before - 1000 && ms(row.created_at) <= after + 1000, `${row.created_at} is now`);
    assert.equal(row.updated_at, row.created_at, 'a new project has not been updated yet');
  });

  test('D3: a location query logged by M3 gets created_at = now', async () => {
    const { sanitizeAndLogQuery } = await queries();
    const before = Date.now();
    const { query_id: id } = sanitizeAndLogQuery({ description: 'a river market at dawn', attributes: { scene_types: [SCENE] } });
    const after = Date.now();
    const row = getOne('SELECT created_at FROM location_query WHERE query_id = ?', [id]);
    assert.ok(row?.created_at, 'created_at is set');
    assert.ok(ms(row.created_at) >= before - 1000 && ms(row.created_at) <= after + 1000, `${row.created_at} is now`);
  });

  test('D3 on PostgreSQL: the M10 migration gives both columns DEFAULT now(), so a new row there is dated too', () => {
    const sql = fs.readFileSync(MIGRATION, 'utf8');
    assert.match(sql, /ALTER TABLE public\.project ALTER COLUMN created_at SET DEFAULT now\(\)/);
    assert.match(sql, /ALTER TABLE public\.location_query ALTER COLUMN created_at SET DEFAULT now\(\)/);
  });
});

describe('D3: the demand index filters by created_at (FR-003, FR-005)', () => {
  beforeEach(() => closeDatabase());

  test('FR-005: new rows fall in the current month and not in the month before', async () => {
    const { createProject } = await projects();
    const { sanitizeAndLogQuery } = await queries();
    const { project_id: id } = await createProject(PARK, { project_name: 'T008 Period', format: 'feature', segment: 'A' });
    const { query_id: qid } = sanitizeAndLogQuery({ description: 'a river market at dawn', attributes: { scene_types: [SCENE] } });
    const p = getOne('SELECT created_at FROM project WHERE project_id = ?', [id]).created_at;
    const q = getOne('SELECT created_at FROM location_query WHERE query_id = ?', [qid]).created_at;
    for (const at of [p, q]) {
      assert.equal(inPeriod(at, currentPeriod('month')), true, `${at} is in the current month`);
      assert.equal(inPeriod(at, previousMonth()), false, `${at} is not in the month before`);
      assert.equal(inPeriod(at, currentPeriod('quarter')), true, `${at} is in the current quarter`);
      assert.equal(inPeriod(at, currentPeriod('year')), true, `${at} is in the current year`);
    }
  });

  test('FR-003, BR-003: the index of the current month counts the new projects and the new query; the month before does not change', async () => {
    const { createProject } = await projects();
    const { sanitizeAndLogQuery } = await queries();
    const { getDemand } = await demand();
    const month = { granularity: 'month', start: currentPeriod('month').start };
    const prev = { granularity: 'month', start: previousMonth().start };
    const before = byId(await getDemand(STAFF, month));
    const beforePrev = byId(await getDemand(STAFF, prev));

    for (let i = 1; i <= 5; i += 1) await createProject(PARK, { project_name: `T008 Count ${i}`, format: 'feature', segment: 'A' });
    sanitizeAndLogQuery({ description: 'a river market at dawn', attributes: { scene_types: [SCENE] } });

    const after = byId(await getDemand(STAFF, month));
    const afterPrev = byId(await getDemand(STAFF, prev));
    assert.equal(after.I1.sample_size, before.I1.sample_size + 5, 'I1 counts the 5 projects created now');
    assert.equal(after.I3.status, 'ok', 'at least 5 projects: I3 has a value (BR-003)');
    const scene = after.I3.value.scene_types.find(s => s.scene_type === SCENE);
    assert.equal(scene?.count, 1, 'I3 counts the query logged now');
    for (const id of ['I1', 'I2', 'I3', 'I5']) assert.equal(afterPrev[id].sample_size, beforePrev[id].sample_size, `${id} of the month before is unchanged`);
  });
});
