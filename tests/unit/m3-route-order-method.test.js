// T049 (specs/011-m3-compare; R3, R8, FR-019, SR-193): /provinces/method is a static folder next to
// app/provinces/[slug]/, so the App Router resolves it before the dynamic segment, and no province slug is "method".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seedTable } from './province-oracle.js';

test('R3 / SR-193: the method page is a static folder beside app/provinces/[slug]', () => {
  assert.ok(fs.existsSync('app/provinces/[slug]/page.js'), 'the SC-18 dynamic page exists');
  assert.ok(fs.existsSync('app/provinces/method/page.js'), 'app/provinces/method/page.js exists');
});

test('R8: "method" is not a province slug in the province seed', () => {
  const slugs = seedTable('province').map((p) => p.slug);
  assert.equal(slugs.length, 34);
  assert.ok(!slugs.includes('method'));
});

test('R8: the method page shows no province number (no view read, no API call)', () => {
  const src = fs.readFileSync('app/provinces/method/page.js', 'utf8');
  assert.doesNotMatch(src, /v_province_readiness|getProvincePage|\/api\/provinces/);
});
