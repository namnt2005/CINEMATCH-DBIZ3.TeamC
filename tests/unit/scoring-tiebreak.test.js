import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { filterAndRankResults } from '../../lib/scoring/engine.js';

// Ranking ties (M3 BR-001, SC-15): equal scores are ordered by slug ascending, so SQLite and Supabase, which may return
// the published locations in different orders, always show the same list.
const item = (slug, score) => ({ score, excluded: false, match_reasons: ['scene_types'], location: { slug } });

describe('Ranking: equal scores are ordered by slug', () => {
  test('two locations with 74 points come out in the same order whatever the input order', () => {
    const a = item('trang-an', 74);
    const b = item('ha-long', 74);
    const top = item('phong-nha', 90);
    const one = filterAndRankResults([a, b, top]).map(r => r.location.slug);
    const two = filterAndRankResults([b, top, a]).map(r => r.location.slug);
    assert.deepEqual(one, ['phong-nha', 'ha-long', 'trang-an']);
    assert.deepEqual(two, one);
  });
});
