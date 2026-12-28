// T052 (specs/011-m3-compare; FR-019, FR-020, Q4, SR-192, SR-193, decision 4): the pure display rules of SC-18 and of
// the method page in app/provinces/[slug]/province-view.js. `t` is the English translator of lib/i18n.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiMessage as t } from '../../lib/i18n/index.js';

const view = () => import('../../app/provinces/[slug]/province-view.js');
const component = (key, raw, score, n) => ({ key, raw, score, n, small_sample: n < 10 });
const READINESS = {
  index: 71.25, enough_data: true, reason: null, components_used: 3,
  components: [component('verified_locations', 100, 100, 5), component('data_completeness', 95.6, 95.6, 5),
    component('verified_partners', 2, 40, 2), component('province_response', null, null, 0)],
  condition: { verified_locations: 5, min_verified_locations: 5, fresh_contact: true, contact_window_months: 12 },
  trend: { shown: false, reason: 'not_enough_history' }, method_href: '/provinces/method', computed_at: '2026-12-29T00:00:00Z'
};

test('FR-019: the index is shown rounded to 1 decimal, with "computed from k / 4 components"', async () => {
  const { readinessModel, indexText } = await view();
  assert.equal(indexText(71.25, 'en'), '71.3');
  assert.equal(indexText(71.25, 'vi'), '71,3');
  const m = readinessModel(t, READINESS, 'en');
  assert.equal(m.value, '71.3');
  assert.equal(m.note, '');
  assert.equal(m.used, t('province.used', { k: 3 }));
  assert.ok(m.used.includes('3') && m.used.includes('4'));
});

test('US-5 Sc2: index NULL → — and "Not enough data yet"', async () => {
  const { readinessModel, indexText } = await view();
  assert.equal(indexText(null, 'en'), '—');
  const m = readinessModel(t, { ...READINESS, index: null, enough_data: false, reason: 'not_enough_data' }, 'en');
  assert.equal(m.value, '—');
  assert.equal(m.note, t('province.not_enough'));
  assert.equal(t('province.not_enough'), 'Not enough data yet');
});

test('SR-192 / BR-007: each component shows raw (C3 a number of organisations), score 0–100 and n; small sample as text; — for n = 0', async () => {
  const { readinessModel } = await view();
  const [c1, c2, c3, c4] = readinessModel(t, READINESS, 'en').components;
  assert.equal(c1.label, t('province.c.verified_locations'));
  assert.deepEqual([c1.raw, c1.score, c1.n], ['100%', '100', '5']);
  assert.deepEqual([c2.raw, c2.score], ['95.6%', '95.6']);
  assert.equal(c3.raw, t('province.c3_raw', { count: 2 }), 'a number of organisations, not a percentage');
  assert.equal(c3.score, '40');
  for (const c of [c1, c2, c3]) assert.equal(c.small, t('province.small_sample'));
  assert.deepEqual([c4.raw, c4.score, c4.n, c4.small], ['—', '—', '0', '']);
  assert.ok(readinessModel(t, { ...READINESS, components: READINESS.components.map((c) => ({ ...c, n: 12, small_sample: false })) }, 'en').components.every((c) => c.small === ''));
});

test('decision 4: the trend panel says there is not enough history yet', async () => {
  const { readinessModel } = await view();
  assert.equal(readinessModel(t, READINESS, 'en').trend, t('province.trend.hidden'));
  assert.equal(t('province.trend.hidden'), 'Not enough history to draw a trend yet');
});

test('Q4: the guest model holds no index or component value', async () => {
  const { guestModel } = await view();
  const g = guestModel(t, { province: { slug: 'ninh-binh', name: 'Ninh Bình', region: 'north', merged_from: ['Ninh Bình', 'Hà Nam', 'Nam Định'] }, location_count: 2, locations_href: '/locations?provinces=19' });
  assert.deepEqual(Object.keys(g).sort(), ['locations', 'locations_href', 'merged_note', 'name', 'sign_in']);
  assert.equal(g.locations, t('province.view_locations', { count: 2, name: 'Ninh Bình' }));
  assert.equal(g.merged_note, t('province.merged_note', { names: 'Ninh Bình, Hà Nam, Nam Định' }));
  assert.doesNotMatch(JSON.stringify(g), /index|score|verified_locations|\d+\.\d/);
});

test('FR-020 / SR-194: the merger line after a redirect from an old name', async () => {
  const { mergerLine } = await view();
  assert.equal(mergerLine(t, 'Quảng Nam', 'Đà Nẵng'), t('province.merged_from', { old: 'Quảng Nam', name: 'Đà Nẵng' }));
  assert.equal(mergerLine(t, null, 'Đà Nẵng'), '');
});

test('SR-193: the method model lists the 4 components, 25 % weights, re-weighting over k, the condition and the small-sample rule', async () => {
  const { methodModel } = await view();
  const m = methodModel(t);
  assert.deepEqual(m.components.map((c) => c.key), ['verified_locations', 'data_completeness', 'verified_partners', 'province_response']);
  for (const c of m.components) {
    assert.equal(c.weight, '25%');
    assert.ok(c.measure && c.sample, `${c.key} has its measure and its n`);
  }
  assert.equal(m.formula, t('province.method.formula'));
  assert.equal(m.condition, t('province.method.condition', { min: 5, months: 12 }));
  assert.equal(m.small, t('province.method.small', { n: 10 }));
  assert.equal(m.missing, t('province.method.missing'));
});
