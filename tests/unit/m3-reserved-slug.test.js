import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, closeDatabase, getOne } from '../../lib/db/client.js';
import { validLocationBody, STAFF_ID, TRANG_AN, callAdmin } from '../contracts/admin-helpers.js';

// T003 (specs/011-m3-compare), revised by Nam Tran's decision of 29/12/2026 (build-log §3 row 106): a location
// whose English name gives a reserved slug (a static route next to /locations/[slug] or /api/locations/[slug],
// such as /locations/compare, SC-17) gets the first free suffix, `compare-2`, `compare-3`, … (research R3), and the
// answer names the slug it was set to, so SC-35 can say *Slug đã được đặt thành …*. There is no SLUG_RESERVED error.
const SESSION = { role: 'vfda_staff', isAuthenticated: true, userId: STAFF_ID };

function seedSlugs() {
  const dir = path.join('data', 'seed');
  const file = fs.readdirSync(dir).find(f => /^\d{2}_location\.csv$/.test(f));
  const [head, ...rows] = parseCsv(fs.readFileSync(path.join(dir, file), 'utf8'));
  const at = head.indexOf('slug');
  return rows.map(r => r[at]);
}

/** Static folders that sit next to a `[slug]` folder: each would hide a location with that slug. */
function staticSiblings(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('[') && !d.name.startsWith('('))
    .map((d) => d.name);
}

describe('Reserved slugs get a suffix (T003, R3, FR-016, build-log §3 row 106)', () => {
  beforeEach(() => closeDatabase());

  test('R3: every static route next to /locations/[slug] and /api/locations/[slug] is reserved', async () => {
    const { RESERVED_SLUGS } = await import('../../lib/db/admin-shape.js');
    const routes = new Set([...staticSiblings(path.join('app', 'locations')), ...staticSiblings(path.join('app', 'api', 'locations'))]);
    assert.ok(routes.has('compare'));
    for (const name of routes) assert.ok(RESERVED_SLUGS.includes(name), `${name} is reserved`);
  });

  test('R3: no seed location has a reserved slug', async () => {
    const { RESERVED_SLUGS } = await import('../../lib/db/admin-shape.js');
    assert.ok(seedSlugs().length > 0);
    for (const slug of RESERVED_SLUGS) assert.ok(!seedSlugs().includes(slug), slug);
  });

  test('R3: resolveSlug keeps a free slug, gives a reserved one the first free suffix', async () => {
    const { resolveSlug } = await import('../../lib/db/admin-shape.js');
    assert.deepEqual(resolveSlug('trang-an-2', []), { slug: 'trang-an-2', requested_slug: null });
    assert.deepEqual(resolveSlug('compare', []), { slug: 'compare-2', requested_slug: 'compare' });
    assert.deepEqual(resolveSlug('compare', ['compare-2']), { slug: 'compare-3', requested_slug: 'compare' });
    assert.deepEqual(resolveSlug('compare', ['compare-2', 'compare-3', 'compare-hill']), { slug: 'compare-4', requested_slug: 'compare' });
  });

  test('R3: creating “Compare” gives compare-2, a second one compare-3; the answer names the slug', async () => {
    const { createLocation } = await import('../../lib/db/sqlite/admin-locations.js');
    const first = createLocation(validLocationBody({ name_en: 'Compare' }), SESSION);
    assert.equal(first.slug, 'compare-2');
    assert.equal(first.requested_slug, 'compare');
    assert.equal(getOne('SELECT slug FROM location WHERE location_id = ?', [first.location_id]).slug, 'compare-2');
    const second = createLocation(validLocationBody({ name_en: 'Compare' }), SESSION);
    assert.equal(second.slug, 'compare-3');
  });

  test('R3: POST /api/admin/locations with “Compare” answers 201 with slug compare-2 and requested_slug', async () => {
    const res = await callAdmin('list', 'POST', { body: validLocationBody({ name_en: 'Compare' }) });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.slug, 'compare-2');
    assert.equal(body.requested_slug, 'compare');
  });

  test('R3: an ordinary name has no requested_slug; “Compare Hill” keeps compare-hill', async () => {
    const { createLocation } = await import('../../lib/db/sqlite/admin-locations.js');
    const created = createLocation(validLocationBody({ name_en: 'Compare Hill' }), SESSION);
    assert.equal(created.slug, 'compare-hill');
    assert.equal(created.requested_slug, undefined);
  });

  test('R3: renaming never changes a slug, so a rename to “Compare” keeps the old address', async () => {
    const { updateLocation } = await import('../../lib/db/sqlite/admin-locations.js');
    updateLocation(TRANG_AN, { name_en: 'Compare' }, SESSION);
    assert.equal(getOne('SELECT slug FROM location WHERE location_id = ?', [TRANG_AN]).slug, 'trang-an');
  });

  test('R3: both twins resolve the slug with the shared rule; SLUG_RESERVED is gone', async () => {
    for (const twin of ['sqlite', 'supabase']) {
      const source = fs.readFileSync(path.join('lib', 'db', twin, 'admin-locations.js'), 'utf8');
      assert.match(source, /resolveSlug\(/, `${twin} twin uses resolveSlug`);
      assert.doesNotMatch(source, /SLUG_RESERVED|assertSlugAllowed/, `${twin} twin no longer refuses`);
    }
    const shape = fs.readFileSync(path.join('lib', 'db', 'admin-shape.js'), 'utf8');
    assert.doesNotMatch(shape, /SLUG_RESERVED/);
    for (const lang of ['vi', 'en']) {
      const dict = JSON.parse(fs.readFileSync(path.join('lib', 'i18n', `${lang}.json`), 'utf8'));
      assert.equal(dict['admin.api.SLUG_RESERVED'], undefined, `${lang}: no SLUG_RESERVED message`);
    }
  });

  test('SC-35: the save notice names the slug it was set to, only when it was adjusted', async () => {
    const { slugNotice } = await import('../../app/admin/locations/admin-locations-view.js');
    const vi = JSON.parse(fs.readFileSync(path.join('lib', 'i18n', 'vi.json'), 'utf8'));
    const tVi = (key, vars = {}) => vi[key].replace(/\{(\w+)\}/g, (_, k) => vars[k]);
    assert.equal(slugNotice({ slug: 'compare-2', requested_slug: 'compare' }, tVi), 'Slug đã được đặt thành compare-2.');
    assert.equal(slugNotice({ slug: 'compare-hill' }, tVi), null);
    const client = fs.readFileSync(path.join('app', 'admin', 'locations', 'admin-locations-client.js'), 'utf8');
    assert.match(client, /slugNotice\(/, 'SC-35 shows the notice after a create');
  });
});
