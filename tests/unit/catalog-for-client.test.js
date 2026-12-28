import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// T006 (specs/011-m3-compare; FR-012, decision 13): the part of config/scene-catalog.json the SC-15 page may offer.
const CATALOG = JSON.parse(fs.readFileSync(path.join('config', 'scene-catalog.json'), 'utf8'));

describe('catalogForClient() (T006, FR-012)', () => {
  test('FR-012: exactly the four editable chip groups and the version', async () => {
    const { catalogForClient } = await import('../../lib/catalog/validator.js');
    assert.deepEqual(catalogForClient(), {
      version: CATALOG.version,
      scene_types: CATALOG.scene_types,
      era: CATALOG.era,
      crowd_scale: CATALOG.crew_capacity,
      time_of_day: CATALOG.time_of_day
    });
  });

  test('FR-012: synonyms and province mergers stay on the server', async () => {
    const { catalogForClient } = await import('../../lib/catalog/validator.js');
    const out = catalogForClient();
    assert.ok(!('synonyms' in out));
    assert.ok(!('province_mergers_post_2025' in out));
  });

  test('FR-012: a copy is returned, so a caller cannot change the validator’s catalogue', async () => {
    const { catalogForClient, getSceneCatalog } = await import('../../lib/catalog/validator.js');
    catalogForClient().scene_types.push('not-a-type');
    assert.ok(!getSceneCatalog().scene_types.includes('not-a-type'));
  });
});
