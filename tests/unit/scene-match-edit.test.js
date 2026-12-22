// SC-15 #7, SR-092: removing a chip removes that criterion from the search (state 08 Edited criteria).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

const loadView = () => import('../../app/locations/match/match-view.js');
const extraction = { provider: 'rules', attributes: { scene_types: ['river', 'market'], era: 'modern', crowd_scale: '15_50', time_of_day: ['dawn'], shoot_month: 3 } };

describe('SC-15 edited criteria (SR-092)', () => {
  test('SR-092: nothing removed leaves the extraction as it is', async () => {
    const { withoutChips } = await loadView();
    assert.equal(withoutChips(extraction, []), extraction);
  });

  test('SR-092: a removed chip is gone from the chips and from the SC-14 search link', async () => {
    const { withoutChips, extractionChips, searchQuery } = await loadView();
    const edited = withoutChips(extraction, ['scene-market', 'crew']);
    assert.deepEqual(edited.attributes.scene_types, ['river']);
    assert.equal(edited.attributes.crowd_scale, null);
    assert.ok(!extractionChips(edited).some(c => c.key === 'scene-market' || c.key === 'crew'));
    const qs = searchQuery(edited, 3);
    assert.ok(!qs.includes('market'), qs);
    assert.ok(!qs.includes('crew'), qs);
    assert.deepEqual(extraction.attributes.scene_types, ['river', 'market'], 'the original is not changed');
  });

  test('SR-092: era and time of day can be removed too', async () => {
    const { withoutChips, extractionChips } = await loadView();
    const edited = withoutChips(extraction, ['era', 'time-dawn']);
    assert.deepEqual(extractionChips(edited).map(c => c.kind), ['scene', 'scene', 'crew']);
  });
});
