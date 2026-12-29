// Live fix 4 (Nam Tran, 29/12/2026): the SC-14 card shows the first approved photo of the location (Screen Spec SC-14
// #5, `location_image.image_url (first approved)`) with a small line "Ảnh: <usage_right>", and SC-16 shows the same
// line under each photo: the attribution CC BY / CC BY-SA licences require. usage_right is shown as written.
// Expected values come from the seed CSV (location_image, location), found by table name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../../lib/db/client.js';
import { GET } from '../../app/api/locations/search/route.js';
import { dictionary, translate } from '../../lib/i18n/index.js';
import { photoCredit } from '../../app/locations/labels.js';

function seedTable(table) {
  const file = fs.readdirSync('data/seed').find((f) => new RegExp(`^\\d+_${table}\\.csv$`).test(f));
  const [head, ...rows] = parseCsv(fs.readFileSync(path.join('data/seed', file), 'utf8'));
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const LOCATIONS = seedTable('location');
const APPROVED = seedTable('location_image').filter((i) => i.status === 'approved');
const firstApproved = (locationId) => APPROVED.filter((i) => i.location_id === locationId).sort((a, b) => (a.image_url < b.image_url ? -1 : 1))[0] || null;

async function search(qs) {
  const res = await GET(new Request(`http://localhost:3000/api/locations/search${qs}`));
  assert.equal(res.status, 200);
  return (await res.json()).results;
}

test('live fix 4: each SC-14 result carries its first approved photo (image_url + usage_right) or null', async () => {
  const results = await search('?scene_types=karst,river,sea,old_town,market,mountain,cave,floating_village,rice_terrace');
  assert.ok(results.length > 0);
  let withPhoto = 0;
  for (const card of results) {
    const loc = LOCATIONS.find((l) => l.slug === card.slug);
    const expected = firstApproved(loc.location_id);
    if (expected) {
      withPhoto += 1;
      assert.deepEqual(card.photo, { image_url: expected.image_url, usage_right: expected.usage_right }, card.slug);
    } else {
      assert.equal(card.photo, null, card.slug);
    }
  }
  assert.ok(withPhoto > 0, 'the seed has published locations with an approved photo');
});

test('live fix 4: a pending or hidden photo never reaches the card', async () => {
  const results = await search('?scene_types=karst,river,sea,old_town,market,mountain,cave,floating_village,rice_terrace');
  const hiddenOrPending = new Set(seedTable('location_image').filter((i) => i.status !== 'approved').map((i) => i.image_url));
  for (const card of results) if (card.photo) assert.ok(!hiddenOrPending.has(card.photo.image_url), card.slug);
});

test('live fix 4: photoCredit — "Ảnh: <usage_right>" as written; nothing when there is no usage right', () => {
  const vi = dictionary('vi');
  const en = dictionary('en');
  const t = (key, vars) => translate(vi, key, vars);
  assert.equal(vi['photo.credit'], 'Ảnh: {credit}');
  assert.equal(en['photo.credit'], 'Photo: {credit}');
  assert.equal(photoCredit(t, 'CC BY-SA 4.0 – tác giả: Sample Author'), 'Ảnh: CC BY-SA 4.0 – tác giả: Sample Author');
  assert.equal(photoCredit(t, '  '), null);
  assert.equal(photoCredit(t, null), null);
});

test('live fix 4: SC-14 passes the photo and its credit to the card; the card and SC-16 print the credit line', () => {
  const client = fs.readFileSync('app/locations/locations-client.js', 'utf8');
  assert.match(client, /image=\{loc\.photo \?/);
  assert.match(client, /credit=\{loc\.photo \? photoCredit\(t, loc\.photo\.usage_right\) : null\}/);
  const card = fs.readFileSync('app/components/ui/location-card.js', 'utf8');
  assert.match(card, /styles\.credit/);
  assert.match(card, /onError=/); // a photo that cannot load falls back to the "No approved photo yet" frame
  assert.match(card, /showImage && loaded && credit/); // the credit belongs to a photo on screen
  const photo = fs.readFileSync('app/locations/[slug]/location-photo.js', 'utf8');
  assert.match(photo, /photoCredit\(t, image\.usage_right\)/);
});
