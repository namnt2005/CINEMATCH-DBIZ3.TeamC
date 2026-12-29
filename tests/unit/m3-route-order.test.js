// R3, FR-016 (specs/011-m3-compare T016): /locations/compare and /api/locations/compare are static folders next to
// their [slug] siblings, so the App Router resolves them before the dynamic segment; the [slug] handlers do not
// special-case "compare" (the reserved slug of T003 keeps a location from ever taking that address).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const exists = (p) => fs.existsSync(p);

test('R3 / FR-016: the SC-17 page is a static folder beside app/locations/[slug]', () => {
  assert.ok(exists('app/locations/[slug]/page.js'), 'the SC-16 dynamic page exists');
  assert.ok(exists('app/locations/compare/page.js'), 'app/locations/compare/page.js exists');
});

test('R3 / FR-016: the compare API is a static folder beside app/api/locations/[slug]', () => {
  assert.ok(exists('app/api/locations/[slug]/route.js'), 'the location detail route exists');
  assert.ok(exists('app/api/locations/compare/route.js'), 'app/api/locations/compare/route.js exists');
});

test('R3: the [slug] page and API do not special-case "compare"', () => {
  for (const file of ['app/locations/[slug]/page.js', 'app/api/locations/[slug]/route.js']) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /['"`]compare['"`]/, `${file} has no "compare" branch`);
  }
});
