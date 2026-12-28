import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { deserializeFilterState } from '../../app/locations/use-filter-state.js';

// T007 (specs/011-m3-compare; FR-012, SC-15 SR-092, SR-093, decision 13): on SC-15 a chip can be changed to another
// value of the same catalogue group, and *Change* on a mapping line does the same for the mapped scene type.
// Only catalogue values are accepted; a mapping line is never dropped, it says *(changed by you)*.
const RAW = JSON.parse(fs.readFileSync(path.join('config', 'scene-catalog.json'), 'utf8'));
const CATALOG = { version: RAW.version, scene_types: RAW.scene_types, era: RAW.era, crowd_scale: RAW.crew_capacity, time_of_day: RAW.time_of_day };

// The shape of the extraction answer for "A fishing village at dawn, 1970s, about 30 extras"
const extraction = () => ({
  provider: 'mock',
  fallback: false,
  attributes: { scene_types: ['village'], era: '1970s', time_of_day: ['dawn'], crowd_scale: '15_50', shoot_month: null, water: null, notes: '' },
  mapped_synonyms: [{ original: 'fishing village', mapped: 'village' }],
  rejected: [],
  catalog: CATALOG
});
const load = () => import('../../app/locations/match/match-view.js');

describe('SC-15 change a criterion (T007, FR-012)', () => {
  test('SR-092: a chip changes to another value of its group (era 1970s → postwar_1975_2000)', async () => {
    const { changeChip } = await load();
    const { extraction: out, refused } = changeChip(extraction(), { kind: 'era', from: '1970s', to: 'postwar_1975_2000' }, CATALOG);
    assert.equal(refused, null);
    assert.equal(out.attributes.era, 'postwar_1975_2000');
  });

  test('FR-012: a value outside the catalogue is refused and nothing changes', async () => {
    const { changeChip } = await load();
    const before = extraction();
    const { extraction: out, refused } = changeChip(before, { kind: 'scene', from: 'village', to: 'spaceport' }, CATALOG);
    assert.equal(refused, 'not_in_catalog');
    assert.deepEqual(out, before);
  });

  test('FR-012: a value of another group is refused (crew value offered as a scene type)', async () => {
    const { changeChip } = await load();
    const { refused } = changeChip(extraction(), { kind: 'scene', from: 'village', to: 'o50' }, CATALOG);
    assert.equal(refused, 'not_in_catalog');
  });

  test('SR-093: *Change* on the mapping line keeps the line and marks it *(changed by you)*', async () => {
    const { changeChip, mappingLines } = await load();
    const { extraction: out } = changeChip(extraction(), { kind: 'scene', from: 'village', to: 'floating_village' }, CATALOG);
    assert.deepEqual(out.attributes.scene_types, ['floating_village']);
    assert.deepEqual(out.mapped_synonyms, [{ original: 'fishing village', mapped: 'floating_village', changed_by_user: true }]);
    const lines = mappingLines(out);
    assert.equal(lines.length, 1, 'the mapping is never silently dropped');
    assert.equal(lines[0].changed_by_user, true);
  });

  test('scene types: changing to a value already chosen leaves one copy, order kept', async () => {
    const { changeChip } = await load();
    const two = extraction();
    two.attributes.scene_types = ['village', 'river'];
    const { extraction: out } = changeChip(two, { kind: 'scene', from: 'village', to: 'river' }, CATALOG);
    assert.deepEqual(out.attributes.scene_types, ['river']);
  });

  test('crew and time of day change too (crowd_scale 15_50 → o50, dawn → dusk)', async () => {
    const { changeChip } = await load();
    let out = changeChip(extraction(), { kind: 'crew', from: '15_50', to: 'o50' }, CATALOG).extraction;
    out = changeChip(out, { kind: 'time', from: 'dawn', to: 'dusk' }, CATALOG).extraction;
    assert.equal(out.attributes.crowd_scale, 'o50');
    assert.deepEqual(out.attributes.time_of_day, ['dusk']);
  });

  test('SR-092: SC-14 receives exactly the changed chips', async () => {
    const { changeChip, extractionChips, searchQuery } = await load();
    const { extraction: out } = changeChip(extraction(), { kind: 'scene', from: 'village', to: 'floating_village' }, CATALOG);
    const keys = extractionChips(out).map(c => c.key);
    assert.ok(keys.includes('scene-floating_village'));
    assert.ok(!keys.includes('scene-village'));
    const state = deserializeFilterState(searchQuery(out, null));
    assert.deepEqual(state.scene_types, ['floating_village']);
    assert.equal(state.crew_size, '15_50');
  });

  test('the options of a chip are the catalogue values of its group, the current one marked', async () => {
    const { chipOptions } = await load();
    const options = chipOptions({ kind: 'era', value: '1970s' }, CATALOG);
    assert.deepEqual(options.map(o => o.value), CATALOG.era);
    assert.equal(options.find(o => o.current).value, '1970s');
  });

  test('the chips carry their group and value, so the page knows what to change', async () => {
    const { extractionChips } = await load();
    const chips = extractionChips(extraction());
    assert.deepEqual(chips.map(c => [c.kind, c.value]), [['scene', 'village'], ['era', '1970s'], ['crew', '15_50'], ['time', 'dawn']]);
  });

  test('an extraction without a catalogue (an older answer) cannot be changed', async () => {
    const { changeChip } = await load();
    const { refused } = changeChip(extraction(), { kind: 'era', from: '1970s', to: 'contemporary' }, null);
    assert.equal(refused, 'not_in_catalog');
  });
});
