import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, closeDatabase, getOne } from '../../lib/db/client.js';
import { validLocationBody, STAFF_ID, TRANG_AN } from '../contracts/admin-helpers.js';

// T003 (specs/011-m3-compare): `compare` is a reserved location slug, because /locations/compare (SC-17) is a
// static route that always wins over /locations/[slug] (research R3, FR-016). A location whose English name gives
// the slug `compare` is refused with SLUG_RESERVED (409), in the node:sqlite twin and in the Supabase twin.
const SESSION = { role: 'vfda_staff', isAuthenticated: true, userId: STAFF_ID };

function seedSlugs() {
  const dir = path.join('data', 'seed');
  const file = fs.readdirSync(dir).find(f => /^\d{2}_location\.csv$/.test(f));
  const [head, ...rows] = parseCsv(fs.readFileSync(path.join(dir, file), 'utf8'));
  const at = head.indexOf('slug');
  return rows.map(r => r[at]);
}

describe('Reserved slug `compare` (T003, R3, FR-016)', () => {
  beforeEach(() => closeDatabase());

  test('R3: no seed location has the slug `compare`', () => {
    assert.ok(seedSlugs().length > 0);
    assert.ok(!seedSlugs().includes('compare'));
  });

  test('R3: the reserved list holds `compare` and is shared by both twins', async () => {
    const { RESERVED_SLUGS } = await import('../../lib/db/admin-locations.js');
    assert.deepEqual([...RESERVED_SLUGS], ['compare']);
    for (const twin of ['sqlite', 'supabase']) {
      const source = fs.readFileSync(path.join('lib', 'db', twin, 'admin-locations.js'), 'utf8');
      assert.match(source, /assertSlugAllowed\(/, `${twin} twin checks the reserved slug`);
    }
  });

  test('R3: creating a location named “Compare” is refused with SLUG_RESERVED (409) and nothing is written', async () => {
    const { createLocation } = await import('../../lib/db/sqlite/admin-locations.js');
    const before = getOne('SELECT count(*) AS n FROM location').n;
    assert.throws(() => createLocation(validLocationBody({ name_en: 'Compare' }), SESSION),
      (err) => err.code === 'SLUG_RESERVED' && err.status === 409);
    assert.equal(getOne('SELECT count(*) AS n FROM location').n, before);
  });

  test('R3: “Compare Hill” still gets its own slug (only the exact slug is reserved)', async () => {
    const { createLocation } = await import('../../lib/db/sqlite/admin-locations.js');
    const created = createLocation(validLocationBody({ name_en: 'Compare Hill' }), SESSION);
    assert.equal(created.slug, 'compare-hill');
  });

  test('R3: renaming never changes a slug, so a rename to “Compare” keeps the old address', async () => {
    const { updateLocation } = await import('../../lib/db/sqlite/admin-locations.js');
    updateLocation(TRANG_AN, { name_en: 'Compare' }, SESSION);
    assert.equal(getOne('SELECT slug FROM location WHERE location_id = ?', [TRANG_AN]).slug, 'trang-an');
  });

  test('R3: the shared guard refuses `compare` and accepts other slugs', async () => {
    const { assertSlugAllowed } = await import('../../lib/db/admin-shape.js');
    assert.throws(() => assertSlugAllowed('compare'), (err) => err.code === 'SLUG_RESERVED' && err.status === 409);
    assert.doesNotThrow(() => assertSlugAllowed('trang-an'));
  });
});
