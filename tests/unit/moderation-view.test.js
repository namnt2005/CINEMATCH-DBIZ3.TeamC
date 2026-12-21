import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T019 (specs/010-m10-backoffice): what SC-38 shows from the queue rows.
// FR-001 (queue of pending content), spec §9 (oldest first), SC-38 #3–#9, edge case "Updated after submission".
const view = () => import('../../lib/moderation/view.js');

const ORG = '35683fa1-af07-55a0-8bdd-276a37becc29';
const items = [
  { content_id: 'b', content_type: 'location_image', content_status: 'pending', submitted_at: '2026-09-27T11:05:00+07:00', submitted_content: null },
  { content_id: 'a', content_type: 'org_profile', organisation_id: ORG, content_status: 'pending', submitted_at: '2026-09-26T16:20:00+07:00',
    submitted_content: { capability_desc_en: 'New', resubmissions: 1 } },
  { content_id: 'c', content_type: 'org_profile', organisation_id: ORG, content_status: 'approved', submitted_at: '2026-09-11T10:00:00+07:00',
    decided_at: '2026-09-12T09:30:00+07:00', submitted_content: { capability_desc_en: 'Old', resubmissions: 0 } },
  { content_id: 'd', content_type: 'location_image', content_status: 'hidden', submitted_at: '2026-09-02T14:00:00+07:00', decided_at: '2026-09-03T10:15:00+07:00' }
];

describe('Moderation view (T019)', () => {
  test('FR-001 / spec §9: the queue holds pending items only, oldest first', async () => {
    const { orderQueue } = await view();
    assert.deepEqual(orderQueue(items).map(i => i.content_id), ['a', 'b']);
  });

  test('FR-001: the queue can be filtered by content type', async () => {
    const { orderQueue } = await view();
    assert.deepEqual(orderQueue(items, { type: 'location_image' }).map(i => i.content_id), ['b']);
    assert.deepEqual(orderQueue(items, { type: 'org_profile' }).map(i => i.content_id), ['a']);
  });

  test('Edge case / SR-385: an item saved again before review is marked "Updated after submission"', async () => {
    const { orderQueue } = await view();
    const [first, second] = orderQueue(items);
    assert.equal(first.resubmitted, true);
    assert.equal(first.label_key, 'moderation.updated_after_submission');
    assert.equal(second.resubmitted, false);
    assert.equal(second.label_key, null);
  });

  test('SC-38 #9: the date of the last approval of the same organisation', async () => {
    const { lastApprovedAt } = await view();
    assert.equal(lastApprovedAt(items, ORG), '2026-09-12T09:30:00+07:00');
    assert.equal(lastApprovedAt(items, 'other'), null);
  });

  test('SC-38 empty state: "Nothing waiting for review" with the date of the last decision', async () => {
    const { emptyState } = await view();
    assert.equal(emptyState(items), null, 'not empty while items wait');
    const decided = items.filter(i => i.content_status !== 'pending');
    assert.deepEqual(emptyState(decided), { key: 'moderation.empty', last_decision_at: '2026-09-12T09:30:00+07:00' });
    assert.deepEqual(emptyState([]), { key: 'moderation.empty', last_decision_at: null });
  });
});
