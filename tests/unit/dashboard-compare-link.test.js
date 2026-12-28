// T035 (specs/011-m3-compare; FR-018, plan Summary *From SC-12*): the SC-12 *Locations* gauge gets a separate
// compareHref to the project's shortlist comparison when the project has shortlist rows. The existing action
// stays { href: '/locations/match', … } (tests/unit/dashboard-view.test.js:66 is not changed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCsv } from '../../lib/db/client.js';

const load = () => import('../../app/projects/[id]/dashboard-view.js');
const file = fs.readdirSync('data/seed').find((f) => /^\d+_segment_requirement\.csv$/.test(f));
const [header, ...rows] = parseCsv(fs.readFileSync(`data/seed/${file}`, 'utf8'));
const REQUIREMENTS = rows.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? '']))).map((r) => ({ ...r, needed: r.needed === 'true' }));
const ROW = {
  segment: 'A', content_score: 80, locations_score: 75, partners_score: 70, dossier_score: 25, logistics_score: null,
  gauges_shown: 'content,locations,partners,dossier,logistics', gauges_counted: 4, readiness_total: 62.5,
  content_action: 'content.review_findings', locations_action: 'locations.backup', partners_action: 'partners.confirm',
  dossier_action: 'dossier.add_missing', logistics_action: 'logistics.phase2'
};
const PROJECT = '8b0fd28f-7963-5089-879a-6970d82e04af';

test('FR-018: with shortlist rows (locations_score > 0) the Locations card links to /locations/compare?project=<id>', async () => {
  const { gaugeCards, gaugeLabels } = await load();
  const cards = Object.fromEntries(gaugeCards(ROW, gaugeLabels(REQUIREMENTS, 'A', 'en'), PROJECT).map((c) => [c.gauge, c]));
  assert.equal(cards.locations.compareHref, `/locations/compare?project=${PROJECT}`);
  assert.deepEqual(cards.locations.button, { href: '/locations/match', label: 'dashboard.action.locations' }, 'the action is unchanged');
  for (const g of ['content', 'partners', 'dossier']) assert.ok(!cards[g].compareHref, `${g} has no compare link`);
});

test('no shortlist (score 0), no view row or no project id → no compare link', async () => {
  const { gaugeCards, gaugeLabels } = await load();
  const labels = gaugeLabels(REQUIREMENTS, 'A', 'en');
  const of = (row, id) => gaugeCards(row, labels, id).find((c) => c.gauge === 'locations')?.compareHref ?? null;
  assert.equal(of({ ...ROW, locations_score: 0, locations_action: 'locations.shortlist' }, PROJECT), null);
  assert.equal(of(null, PROJECT), null);
  assert.equal(of(ROW, null), null);
});
