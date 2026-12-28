// build-log §3 row 108, Nam Tran's decision of 29/12/2026 (with §3 row 6 and decision C2 of 23/12/2026): on SC-17 row 6
// an empty list `[]` of rainy_months or months_to_avoid means "no month recorded" → *meets*; only NULL (no data yet)
// gives *to verify* (BR-003). research.md R4 row 6 says the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const LOC = { slug: 'x', name_en: 'X', name_vi: 'X', province_id: '19', province_name: 'P', image_url: null };
const weather = async (loc, month = 3) => {
  const { buildComparison } = await import('../../lib/locations/compare.js');
  const t = buildComparison([{ ...LOC, ...loc }], { shoot_month: month }, {}, true);
  return t.rows.find((r) => r.key === 'weather').cells[0].state;
};

test('row 108: rainy_months [] and months_to_avoid [] → meets', async () => {
  assert.equal(await weather({ rainy_months: '[]', months_to_avoid: '[]' }), 'meets');
});

test('row 108: rainy_months NULL → to_verify, even when months_to_avoid is []', async () => {
  assert.equal(await weather({ rainy_months: null, months_to_avoid: '[]' }), 'to_verify');
  assert.equal(await weather({ rainy_months: '', months_to_avoid: '[]' }), 'to_verify');
});

test('row 108: a recorded month still gives caution', async () => {
  assert.equal(await weather({ rainy_months: '[3]', months_to_avoid: '[]' }), 'caution');
  assert.equal(await weather({ rainy_months: '[]', months_to_avoid: '[3]' }), 'caution');
});

test('row 108: research.md R4 row 6 says [] = no month recorded (meets) and only NULL = to verify', () => {
  const r4 = fs.readFileSync('specs/011-m3-compare/research.md', 'utf8').split('## R4.')[1].split('\n## ')[0];
  assert.doesNotMatch(r4, /`rainy_months` empty/);
  assert.match(r4, /`\[\]`[^\n]*meets/);
  assert.match(r4, /NULL[^\n]*to verify/);
});
