import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { closeDatabase, getDb, query, getOne } from '../../lib/db/client.js';
import { seedData, expectedRows, normalise, monthsAgo } from './province-oracle.js';

// T047 (specs/011-m3-compare; US-5 Scenario 1, FR-019, decisions 1, 2): a province with enough data. The seed is not
// changed: 3 published Ninh Bình locations are inserted into the in-memory node:sqlite database (each created
// awaiting_contact, given a verified authority contact, then published, so trg_location_publish_needs_contact holds),
// which with Tràng An and Tam Cốc makes 5 verified locations. Every inserted row is deleted after each case.
const NINH_BINH = 19;
const seed = seedData();
const template = seed.location.find((l) => l.slug === 'tam-coc');
const contactTemplate = seed.authority_contact.find((c) => c.location_id === template.location_id);
const iso = (d) => d.toISOString().replace('Z', '+00:00');

let inserted = [];
function addFixture(count, verifiedAt) {
  const db = getDb();
  const locations = [];
  const contacts = [];
  for (let i = 0; i < count; i++) {
    const id = randomUUID();
    const loc = { ...template, location_id: id, slug: `fixture-nb-${i}-${id.slice(0, 8)}`, name_en: `Fixture ${i}`, name_vi: `Fixture ${i}`, intake_status: 'awaiting_contact', published: 'false' };
    const cols = Object.keys(loc);
    db.prepare(`INSERT INTO location (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...cols.map((c) => loc[c]));
    const contact = { ...contactTemplate, location_id: id, verified_at: iso(verifiedAt), contact_verified: 'true' };
    const ccols = Object.keys(contact);
    db.prepare(`INSERT INTO authority_contact (${ccols.join(', ')}) VALUES (${ccols.map(() => '?').join(', ')})`).run(...ccols.map((c) => contact[c]));
    db.prepare("UPDATE location SET intake_status = 'published', published = 'true' WHERE location_id = ?").run(id);
    inserted.push(id);
    locations.push({ ...loc, intake_status: 'published', published: 'true' });
    contacts.push(contact);
  }
  return { ...seed, location: [...seed.location, ...locations], authority_contact: [...seed.authority_contact, ...contacts] };
}
function removeFixture() {
  const db = getDb();
  for (const id of inserted) {
    db.prepare('DELETE FROM authority_contact WHERE location_id = ?').run(id);
    db.prepare('DELETE FROM location WHERE location_id = ?').run(id);
  }
  inserted = [];
}
const ninhBinh = () => normalise(getOne('SELECT * FROM v_province_readiness WHERE province_id = ?', [NINH_BINH]));
const expectedNinhBinh = (data) => expectedRows(data).find((r) => r.province_id === NINH_BINH);

describe('US-5 Scenario 1 with an in-test fixture (T047)', () => {
  let counts;
  before(() => {
    closeDatabase();
    counts = { location: getOne('SELECT count(*) AS n FROM location').n, contact: getOne('SELECT count(*) AS n FROM authority_contact').n };
  });
  beforeEach(() => removeFixture());
  after(() => {
    removeFixture();
    closeDatabase();
  });

  test('5 verified locations and a contact verified within 12 months: enough_data and the index Σ(score × 25) / (25 × k)', () => {
    const data = addFixture(3, new Date());
    const row = ninhBinh();
    const e = expectedNinhBinh(data);
    assert.equal(row.verified_locations, 5);
    assert.equal(row.enough_data, true);
    assert.equal(row.components_used, e.components_used);
    assert.notEqual(e.readiness_index, null);
    assert.equal(row.readiness_index, e.readiness_index, 'NUMERIC(5,2), compared at 2 decimals');
    assert.deepEqual(row, e);
  });

  test('the page data: 4 components with raw, score, n, small_sample (C3 raw a count); the index shown with 1 decimal', async () => {
    const data = addFixture(3, new Date());
    const e = expectedNinhBinh(data);
    const { getProvincePage } = await import('../../lib/db/provinces.js');
    const page = await getProvincePage('ninh-binh', { signedIn: true });
    const r = page.readiness;
    assert.deepEqual(r.components.map((c) => c.key), ['verified_locations', 'data_completeness', 'verified_partners', 'province_response']);
    assert.deepEqual(r.components.map((c) => [c.raw, c.score, c.n, c.small_sample]), [
      [e.c1_raw, e.c1_score, e.c1_n, e.c1_small], [e.c2_raw, e.c2_score, e.c2_n, e.c2_small],
      [e.c3_raw, e.c3_score, e.c3_n, e.c3_small], [e.c4_raw, e.c4_score, e.c4_n, e.c4_small]]);
    assert.equal(r.components[2].raw, e.c3_n, 'C3 raw is a number of organisations');
    assert.equal(r.index, e.readiness_index);
    const { indexText } = await import('../../app/provinces/[slug]/province-view.js');
    assert.equal(indexText(r.index, 'en'), e.readiness_index.toFixed(1));
  });

  test('only 2 fixture locations (4 verified): readiness_index NULL, not enough data', () => {
    addFixture(2, new Date());
    const row = ninhBinh();
    assert.equal(row.verified_locations, 4);
    assert.equal(row.enough_data, false);
    assert.equal(row.readiness_index, null);
  });

  test('fixture contacts verified 13 months ago: fresh_contact comes from the seed contacts of Ninh Bình alone', () => {
    const data = addFixture(3, monthsAgo(13));
    const e = expectedNinhBinh(data);
    const seedOnly = expectedNinhBinh(seed);
    const row = ninhBinh();
    assert.equal(row.fresh_contact, seedOnly.fresh_contact);
    assert.equal(row.fresh_contact, e.fresh_contact);
    if (!row.fresh_contact) assert.equal(row.readiness_index, null);
    else assert.equal(row.readiness_index, e.readiness_index);
  });

  test('after the fixture the seed row counts of location and authority_contact are unchanged', () => {
    addFixture(1, new Date());
    removeFixture();
    assert.equal(getOne('SELECT count(*) AS n FROM location').n, counts.location);
    assert.equal(getOne('SELECT count(*) AS n FROM authority_contact').n, counts.contact);
    assert.equal(query('SELECT * FROM location WHERE slug LIKE ?', ['fixture-nb-%']).length, 0);
  });
});
