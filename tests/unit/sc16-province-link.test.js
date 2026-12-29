// build-log §3 row 114, Nam Tran's decision of 29/12/2026 (SC-18 *Shown when*: the province in the SC-16 breadcrumb is an
// entry to SC-18): the province item of the SC-16 breadcrumb links to /provinces/[slug]; a guest goes through
// /login?next=/provinces/[slug] (Q4: the index is for signed-in members only). Province values come from the seed CSV.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, closeDatabase } from '../../lib/db/client.js';

function seedTable(table) {
  const file = fs.readdirSync('data/seed').find((f) => new RegExp(`^\\d+_${table}\\.csv$`).test(f));
  const [head, ...rows] = parseCsv(fs.readFileSync(path.join('data/seed', file), 'utf8'));
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const TRANG_AN = seedTable('location').find((l) => l.slug === 'trang-an');
const PROVINCE = seedTable('province').find((p) => p.province_id === TRANG_AN.province_id);

test('row 114: the SC-16 detail carries the province slug (additive)', async () => {
  closeDatabase();
  const { getLocationDetail } = await import('../../lib/db/location-detail.js');
  const detail = await getLocationDetail('trang-an');
  assert.equal(detail.province.slug, PROVINCE.slug);
  assert.equal(detail.province.name, PROVINCE.name);
});

test('row 114: provincePageHref — a member opens SC-18, a guest goes through sign-in with next=', async () => {
  const { provincePageHref } = await import('../../app/provinces/[slug]/province-view.js');
  assert.equal(provincePageHref(PROVINCE.slug, true), `/provinces/${PROVINCE.slug}`);
  assert.equal(provincePageHref(PROVINCE.slug, false), `/login?next=${encodeURIComponent(`/provinces/${PROVINCE.slug}`)}`);
  assert.equal(provincePageHref(null, true), null, 'no slug → plain text, no link');
});

test('row 114: the SC-16 breadcrumb province item uses provincePageHref', () => {
  const page = fs.readFileSync(path.join('app', 'locations', '[slug]', 'page.js'), 'utf8');
  assert.match(page, /label: location\.province\.name, href: provincePageHref\(location\.province\.slug, signedIn\)/);
});
