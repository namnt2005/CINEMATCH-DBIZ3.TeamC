// Live fix 1 (Nam Tran, 29/12/2026): SC-14 /locations shows the "x% match" score only when the URL carries a scene
// description or a criterion (scene types from SC-15, crew size, shooting month, province, region). Opened with no
// parameter, the page lists the published locations without any "%": there is nothing to match against yet.
// The name search box (q) only narrows the list; it is not a scoring criterion (lib/scoring/engine.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dictionary, translate } from '../../lib/i18n/index.js';
import { deserializeFilterState } from '../../app/locations/use-filter-state.js';
import { hasMatchCriteria, scoreText } from '../../app/locations/labels.js';

const vi = dictionary('vi');
const t = (key, vars) => translate(vi, key, vars);

test('live fix 1: /locations without parameters has no match criteria and no "%"', () => {
  const filters = deserializeFilterState('');
  assert.equal(hasMatchCriteria(filters), false);
  assert.equal(scoreText(t, filters, 80), null);
  assert.equal(scoreText(t, deserializeFilterState('?'), 55), null);
});

test('live fix 1: a name search alone (q) is not a criterion: still no "%"', () => {
  const filters = deserializeFilterState('?q=ha%20long');
  assert.equal(hasMatchCriteria(filters), false);
  assert.equal(scoreText(t, filters, 80), null);
});

test('live fix 1: scene types, crew size, month, province or region bring the score back', () => {
  for (const qs of ['?scene_types=karst', '?crew_size=15_50', '?shoot_month=7', '?provinces=1', '?region=north']) {
    const filters = deserializeFilterState(qs);
    assert.equal(hasMatchCriteria(filters), true, qs);
    assert.equal(scoreText(t, filters, 80), translate(vi, 'search.score', { score: 80 }), qs);
    assert.match(scoreText(t, filters, 80), /80%/);
  }
});

test('live fix 1: the SC-14 card takes its score from scoreText (never t("search.score") directly)', () => {
  const src = fs.readFileSync('app/locations/locations-client.js', 'utf8');
  assert.match(src, /score=\{scoreText\(t, filters, loc\.score\)\}/);
  assert.doesNotMatch(src, /t\('search\.score'/);
});
