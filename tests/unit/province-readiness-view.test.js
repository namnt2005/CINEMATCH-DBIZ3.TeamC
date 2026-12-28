import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase, query } from '../../lib/db/client.js';
import { seedData, expectedRows, normalise } from './province-oracle.js';

// T046 (specs/011-m3-compare; FR-019, BR-007, BR-008, decisions 1, 2, 5; data-model §5): v_province_readiness on
// node:sqlite with the seed. Expected values are computed in tests/unit/province-oracle.js from the location,
// authority_contact, organisation, province_notice and province seed CSVs.
describe('v_province_readiness on the seed (T046)', () => {
  let rows;
  let expected;
  before(() => {
    closeDatabase();
    rows = query('SELECT * FROM v_province_readiness ORDER BY province_id').map(normalise);
    expected = expectedRows(seedData());
  });
  const of = (list, slug) => list.find((r) => r.slug === slug);

  test('one row per province (34)', () => {
    assert.equal(rows.length, expected.length);
    assert.equal(rows.length, 34);
  });

  test('C1–C4 raw, score and n, small-sample flags, k, the condition and the index match the formula for every province', () => {
    for (const e of expected) assert.deepEqual(of(rows, e.slug), e, e.slug);
  });

  test('BR-008: an unpublished location (Cửa Vạn) is left out of C1 n; an awaiting one (Mũi Né) counts in C1 only', () => {
    const quangNinh = of(rows, 'quang-ninh');
    assert.equal(quangNinh.c1_n, 1, 'Hạ Long only');
    assert.equal(quangNinh.c1_raw, 100);
    const mui = seedData().location.find((l) => l.slug === 'mui-ne');
    const p = of(rows, seedData().province.find((x) => Number(x.province_id) === Number(mui.province_id)).slug);
    assert.ok(p.c1_n > p.c2_n, 'awaiting_contact counts in C1 n, not in C2 n');
  });

  test('C2: [] in months_to_avoid / rainy_months counts as a value (Cái Răng, Tam Cốc)', () => {
    const canTho = of(rows, seedData().province.find((x) => Number(x.province_id) === Number(seedData().location.find((l) => l.slug === 'cai-rang').province_id)).slug);
    assert.equal(canTho.c2_n, 1);
    assert.equal(canTho.c2_raw, 100);
  });

  test('US-5 Sc2: Ninh Bình has 2 verified locations, so enough_data false and readiness_index NULL; its components still show', () => {
    const nb = of(rows, 'ninh-binh');
    assert.equal(nb.verified_locations, 2);
    assert.equal(nb.enough_data, false);
    assert.equal(nb.readiness_index, null);
    assert.equal(nb.c1_n, 2);
    assert.ok(nb.components_used >= 2);
  });

  test('Hải Phòng has no location: c1_n = c2_n = 0, those raw values NULL and left out of k', () => {
    const hp = of(rows, 'hai-phong');
    assert.equal(hp.c1_n, 0);
    assert.equal(hp.c2_n, 0);
    assert.equal(hp.c1_raw, null);
    assert.equal(hp.c2_raw, null);
    assert.ok(hp.components_used <= 2);
  });

  test('no seed province has enough data (the seed is not changed)', () => {
    assert.equal(rows.filter((r) => r.enough_data).length, 0);
  });

  test('FR-019: readiness_index is stored with at most 2 decimals; computed_at is set', () => {
    const raw = query('SELECT readiness_index, computed_at FROM v_province_readiness');
    for (const r of raw) {
      if (r.readiness_index !== null) assert.equal(Number(r.readiness_index), Math.round(Number(r.readiness_index) * 100) / 100);
      assert.ok(r.computed_at);
    }
  });
});
