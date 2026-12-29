import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POST } from '../../app/api/locations/extract-scene/route.js';

// T005 (specs/011-m3-compare, contracts/extract-scene-catalog.contract.md; FR-012, SC-15 SR-092, SR-093, decision 13):
// the extraction answer keeps every existing field and adds `catalog`, read from config/scene-catalog.json, so SC-15
// can offer only catalogue values when a chip is changed. Also in fallback mode, where the chips stay editable.
const CATALOG = JSON.parse(fs.readFileSync(path.join('config', 'scene-catalog.json'), 'utf8'));
const EXPECTED = {
  version: CATALOG.version,
  scene_types: CATALOG.scene_types,
  era: CATALOG.era,
  crowd_scale: CATALOG.crew_capacity,
  time_of_day: CATALOG.time_of_day
};
const OLD_FIELDS = ['provider', 'fallback', 'raw', 'attributes', 'valid_attributes', 'mapped_synonyms', 'rejected', 'editable'];

function post(description) {
  return POST(new Request('http://localhost:3000/api/locations/extract-scene', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description })
  }));
}

async function withEnv(vars, fn) {
  const saved = { ...process.env };
  for (const [k, v] of Object.entries(vars)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  try { return await fn(); } finally { process.env = saved; }
}

describe('POST /api/locations/extract-scene — catalogue (T005, FR-012)', () => {
  test('FR-012: the answer carries `catalog` with the four chip groups and the version of config/scene-catalog.json', async () => {
    await withEnv({ LLM_PROVIDER: 'mock' }, async () => {
      const res = await post('A fishing village at dawn, 1970s, about 30 extras');
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.deepEqual(data.catalog, EXPECTED);
    });
  });

  test('contract: the change is additive — every existing field is still there', async () => {
    await withEnv({ LLM_PROVIDER: 'mock' }, async () => {
      const data = await (await post('A fishing village at dawn, 1970s, about 30 extras')).json();
      for (const field of OLD_FIELDS) assert.ok(field in data, `${field} kept`);
      // The rule-based extractor reads "waterside village" here and maps it to a catalogue scene type
      assert.ok(data.mapped_synonyms.length > 0 && data.mapped_synonyms.every(m => data.catalog.scene_types.includes(m.mapped)), 'the synonym mapping is still reported');
    });
  });

  test('spec edge case: in fallback mode (Gemini without a key) `catalog` is returned too', async () => {
    await withEnv({ LLM_PROVIDER: 'gemini', GEMINI_API_KEY: undefined, GEMINI_MODEL: undefined }, async () => {
      const data = await (await post('cảnh chợ nổi lúc bình minh, 20 người, tháng 3')).json();
      assert.equal(data.fallback, true);
      assert.deepEqual(data.catalog, EXPECTED);
    });
  });

  test('contract: the catalogue holds no synonym table, no province list and no location name (BR-001)', async () => {
    await withEnv({ LLM_PROVIDER: 'mock' }, async () => {
      const { catalog } = await (await post('A fishing village at dawn, 1970s, about 30 extras')).json();
      assert.deepEqual(Object.keys(catalog).sort(), ['crowd_scale', 'era', 'scene_types', 'time_of_day', 'version']);
    });
  });
});
