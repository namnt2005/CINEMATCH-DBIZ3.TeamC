import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T017 (specs/010-m10-backoffice): the input rules of a moderation decision and of the queue filter.
// FR-001 (queue filter), FR-002 (decision), BR-002 (a hidden item needs a reason of 10–1000 characters, trimmed).
const input = () => import('../../lib/moderation/input.js');

describe('Moderation input (T017)', () => {
  test('FR-002: the decision is approved or hidden; anything else is refused with moderation.error.decision', async () => {
    const { validateDecision } = await input();
    assert.equal(validateDecision({ decision: 'approved' }).ok, true);
    assert.equal(validateDecision({ decision: 'hidden', reason: 'The photo shows a person who did not consent.' }).ok, true);
    for (const decision of [undefined, '', 'pending', 'approve', 'APPROVED', 'deleted', 42]) {
      const out = validateDecision({ decision, reason: 'A long enough reason.' });
      assert.equal(out.ok, false, String(decision));
      assert.equal(out.errors.decision, 'moderation.error.decision', String(decision));
    }
  });

  test('BR-002 / US-1 Sc2: hiding without a reason is refused with moderation.error.reason (A reason is required to hide content)', async () => {
    const { validateDecision } = await input();
    for (const reason of [undefined, null, '', '   ', '\n\t ']) {
      const out = validateDecision({ decision: 'hidden', reason });
      assert.equal(out.ok, false, JSON.stringify(reason));
      assert.equal(out.errors.reason, 'moderation.error.reason', JSON.stringify(reason));
    }
  });

  test('BR-002: the reason counts 10–1000 characters after trimming — 9 refused, 10 and 1000 accepted, 1001 refused', async () => {
    const { validateDecision } = await input();
    const at = (n) => validateDecision({ decision: 'hidden', reason: `  ${'x'.repeat(n)}  ` });
    assert.equal(at(9).ok, false);
    assert.equal(at(9).errors.reason, 'moderation.error.reason');
    assert.equal(at(10).ok, true);
    assert.equal(at(10).value.reason, 'x'.repeat(10), 'stored trimmed');
    assert.equal(at(1000).ok, true);
    assert.equal(at(1001).ok, false);
    assert.equal(at(1001).errors.reason, 'moderation.error.reason');
  });

  test('FR-002: approving needs no reason', async () => {
    const { validateDecision } = await input();
    const out = validateDecision({ decision: 'approved' });
    assert.equal(out.ok, true);
    assert.equal(out.value.decision, 'approved');
  });

  test('FR-001: the queue filter is org_profile, location_image or none; showcase (phase 2) is refused', async () => {
    const { validateQueueType } = await input();
    assert.deepEqual(validateQueueType(undefined), { ok: true, value: null });
    assert.deepEqual(validateQueueType(''), { ok: true, value: null });
    assert.deepEqual(validateQueueType('org_profile'), { ok: true, value: 'org_profile' });
    assert.deepEqual(validateQueueType('location_image'), { ok: true, value: 'location_image' });
    for (const type of ['showcase', 'location', 'ORG_PROFILE', 'x']) {
      const out = validateQueueType(type);
      assert.equal(out.ok, false, type);
      assert.equal(out.error, 'moderation.error.type', type);
    }
  });
});
