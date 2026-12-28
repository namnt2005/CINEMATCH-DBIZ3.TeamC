// T034 (specs/011-m3-compare; BR-008, FR-018, research R5, R7): SC-17 in project mode. An unpublished shortlisted
// location keeps its column with published: false (*No longer published*); the set buttons depend on the caller.
// Location and shortlist values are read from the seed CSVs (found by table name).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCsv } from '../../lib/db/client.js';

const compare = () => import('../../lib/locations/compare.js');
const view = () => import('../../app/locations/compare/compare-view.js');

function table(name) {
  const file = fs.readdirSync('data/seed').find((f) => new RegExp(`^\\d+_${name}\\.csv$`).test(f));
  const [header, ...rows] = parseCsv(fs.readFileSync(`data/seed/${file}`, 'utf8'));
  return rows.filter((r) => r.length === header.length).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}
const QUIET_HARBOUR = '8b0fd28f-7963-5089-879a-6970d82e04af';
const locations = table('location');
const shortlist = table('project_shortlist').filter((s) => s.project_id === QUIET_HARBOUR);
const loaded = shortlist.map((s) => ({ ...locations.find((l) => l.location_id === s.location_id), shortlist_role: s.role, province_name: 'x', image_url: null }));

test('the seed: Quiet Harbour Blues has Cửa Vạn (unpublished) on its shortlist', () => {
  const cuaVan = loaded.find((l) => l.slug === 'cua-van');
  assert.ok(cuaVan, 'Cửa Vạn is shortlisted');
  assert.equal(cuaVan.intake_status, 'unpublished');
});

test('BR-008: in project mode an unpublished shortlisted location keeps its column with published false and its role', async () => {
  const { buildComparison } = await compare();
  const t = buildComparison(loaded, {}, {}, true);
  const col = t.columns.find((c) => c.slug === 'cua-van');
  assert.equal(col.published, false);
  assert.equal(col.shortlist_role, shortlist.find((s) => s.location_id === loaded.find((l) => l.slug === 'cua-van').location_id).role);
  for (const r of t.rows.slice(0, 7)) assert.ok(['meets', 'caution', 'to_verify'].includes(r.cells[t.columns.indexOf(col)].state), 'cells still built from its stored data');
});

test('decision 9: owner and edit can set; view sees the buttons disabled with a reason', async () => {
  const { setAction } = await view();
  for (const permission of ['owner', 'edit']) assert.deepEqual(setAction({ signedIn: true, permission, projectId: QUIET_HARBOUR }), { kind: 'set', disabled: false });
  assert.deepEqual(setAction({ signedIn: true, permission: 'view', projectId: QUIET_HARBOUR }), { kind: 'set', disabled: true, reason: 'compare.set.view_only' });
});

test('R7: a guest gets the sign-in link whose next= keeps ids, the query and project=', async () => {
  const { setAction } = await view();
  const a = setAction({ signedIn: false, projectId: QUIET_HARBOUR, slugs: ['trang-an', 'tam-coc'], query: { scene_types: ['karst'], shoot_month: 3 } });
  assert.equal(a.kind, 'login');
  const next = decodeURIComponent(a.href.replace('/login?next=', ''));
  assert.equal(next, `/locations/compare?ids=trang-an,tam-coc&scene_types=karst&shoot_month=3&project=${QUIET_HARBOUR}`);
});

test('R7: a signed-in member without project= first chooses one of their projects', async () => {
  const { setAction } = await view();
  assert.deepEqual(setAction({ signedIn: true, permission: null, projectId: null }), { kind: 'choose' });
});
