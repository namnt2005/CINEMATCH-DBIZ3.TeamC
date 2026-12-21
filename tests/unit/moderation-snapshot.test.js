import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T018 (specs/010-m10-backoffice): the submitted version of an organisation profile (decision D1).
// BR-001: what a partner publishes waits in moderation_item.submitted_content; only the public and member-layer
// fields go there. The private layer (rate card, past clients, direct contact) is never public and is saved at once.
const snapshot = () => import('../../lib/moderation/snapshot.js');

const PUBLIC_AND_MEMBER = ['org_name', 'legal_form', 'founded_year', 'hq_province', 'service_groups', 'provinces',
  'capability_desc_vi', 'capability_desc_en', 'portfolio', 'working_languages'];
const PRIVATE = ['rate_card', 'past_clients', 'direct_contact'];

const FULL = {
  org_name: 'Mekong Frame Studio', legal_form: 'Công ty TNHH', founded_year: 2019, hq_province: 30,
  service_groups: ['full_production'], provinces: [30, 27],
  capability_desc_vi: 'Sản xuất ở miền Tây.', capability_desc_en: 'Production across the Mekong Delta, now with drones.',
  portfolio: ['Portfolio project 1'], working_languages: ['en', 'vi'],
  rate_card: [{ item: 'Fixer', amount: 2500000, unit: 'day' }], past_clients: ['Kestrel'], direct_contact: 'Tuấn · +84 000 000 130'
};

describe('Moderation snapshot (T018, D1)', () => {
  test('BR-001 (D1): the snapshot holds exactly the ten public and member-layer fields', async () => {
    const { PUBLIC_FIELDS, splitProfile } = await snapshot();
    assert.deepEqual([...PUBLIC_FIELDS].sort(), [...PUBLIC_AND_MEMBER].sort());
    const { snapshot: snap } = splitProfile(FULL);
    assert.deepEqual(Object.keys(snap).sort(), [...PUBLIC_AND_MEMBER].sort());
    assert.equal(snap.capability_desc_en, FULL.capability_desc_en);
  });

  test('BR-001 (D1): rate_card, past_clients and direct_contact never enter the snapshot; they are returned to be saved at once', async () => {
    const { splitProfile } = await snapshot();
    const { snapshot: snap, privateFields } = splitProfile(FULL);
    for (const field of PRIVATE) {
      assert.equal(field in snap, false, field);
      assert.deepEqual(privateFields[field], FULL[field], field);
    }
  });

  test('BR-001 (D1): only the fields the partner sent are in the snapshot; VFDA-owned fields are never carried', async () => {
    const { splitProfile } = await snapshot();
    const { snapshot: snap, privateFields } = splitProfile({ capability_desc_en: 'Only this', verified_until: '2030-01-01', art13_eligible: true, slug: 'x' });
    assert.deepEqual(snap, { capability_desc_en: 'Only this' });
    assert.deepEqual(privateFields, {});
  });

  test('SC-38 #8 (D1): changedFields marks a changed field and keeps the public and submitted values side by side', async () => {
    const { changedFields } = await snapshot();
    const live = { org_name: 'Mekong Frame Co.', capability_desc_en: 'Production and logistics in the Mekong Delta.' };
    const rows = changedFields(live, { org_name: 'Mekong Frame Co.', capability_desc_en: 'Now with drones.', resubmissions: 1 });
    assert.deepEqual(rows, [
      { field: 'org_name', public_value: 'Mekong Frame Co.', submitted_value: 'Mekong Frame Co.', changed: false },
      { field: 'capability_desc_en', public_value: 'Production and logistics in the Mekong Delta.', submitted_value: 'Now with drones.', changed: true }
    ]);
  });

  test('SC-38 #8: lists are compared by value, not by reference', async () => {
    const { changedFields } = await snapshot();
    const rows = changedFields({ provinces: [30, 27] }, { provinces: [30, 27] });
    assert.equal(rows[0].changed, false);
  });

  test('FR-002 (D1): applySnapshot maps the snapshot onto organisation and organisation_member_layer columns', async () => {
    const { applySnapshot } = await snapshot();
    const { snapshot: snap } = (await snapshot()).splitProfile(FULL);
    const out = applySnapshot({ ...snap, resubmissions: 2 });
    assert.deepEqual(Object.keys(out.organisation).sort(), ['founded_year', 'hq_province', 'legal_form', 'org_name', 'provinces', 'service_groups']);
    assert.deepEqual(Object.keys(out.organisation_member_layer).sort(), ['capability_desc_en', 'capability_desc_vi', 'portfolio', 'working_languages']);
    assert.equal(out.organisation.org_name, 'Mekong Frame Studio');
    assert.equal('resubmissions' in out.organisation || 'resubmissions' in out.organisation_member_layer, false);
  });
});
