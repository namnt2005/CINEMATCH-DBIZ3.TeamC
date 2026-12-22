import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// T057 (specs/010-m10-backoffice): periods of the demand index, lib/demand/period.js (research R5, SC-39 #4–#5).
// FR-005. API chosen by this test:
//   periodOf(granularity, start, { today }) → { ok: true, value: { granularity, start, end } } | { ok: false, error: 'demand.error.period' }
//   inPeriod(instant, period)               → true when the instant falls in the period in Vietnam time (UTC+7)
const period = () => import('../../lib/demand/period.js');
const TODAY = '2026-12-22';

describe('FR-005: demand periods (T057)', () => {
  test('FR-005: Q3 2026 → 01/07–30/09/2026', async () => {
    const { periodOf } = await period();
    assert.deepEqual(periodOf('quarter', '2026-07-01', { today: TODAY }), { ok: true, value: { granularity: 'quarter', start: '2026-07-01', end: '2026-09-30' } });
  });

  test('FR-005: September 2026 → 01/09–30/09/2026; February 2028 ends on the 29th', async () => {
    const { periodOf } = await period();
    assert.deepEqual(periodOf('month', '2026-09-01', { today: TODAY }).value, { granularity: 'month', start: '2026-09-01', end: '2026-09-30' });
    assert.equal(periodOf('month', '2028-02-01', { today: '2028-03-01' }).value.end, '2028-02-29');
  });

  test('FR-005: year 2026 → 01/01–31/12/2026', async () => {
    const { periodOf } = await period();
    assert.deepEqual(periodOf('year', '2026-01-01', { today: TODAY }).value, { granularity: 'year', start: '2026-01-01', end: '2026-12-31' });
  });

  test('FR-005: the current period (started, not ended) is allowed', async () => {
    const { periodOf } = await period();
    assert.equal(periodOf('quarter', '2026-10-01', { today: TODAY }).ok, true);
    assert.equal(periodOf('month', TODAY.slice(0, 8) + '01', { today: TODAY }).ok, true);
  });

  test('FR-005: a period that starts after today is refused with demand.error.period', async () => {
    const { periodOf } = await period();
    assert.deepEqual(periodOf('quarter', '2027-01-01', { today: TODAY }), { ok: false, error: 'demand.error.period' });
    assert.deepEqual(periodOf('month', '2026-12-23', { today: TODAY }), { ok: false, error: 'demand.error.period' });
  });

  test('FR-005: a bad granularity or a malformed date is refused with demand.error.period', async () => {
    const { periodOf } = await period();
    for (const [g, s] of [['week', '2026-09-01'], ['', '2026-09-01'], [undefined, '2026-09-01'], ['month', '01/09/2026'], ['month', '2026-02-30'], ['quarter', ''], ['year', null]]) {
      assert.deepEqual(periodOf(g, s, { today: TODAY }), { ok: false, error: 'demand.error.period' }, `${g} ${s}`);
    }
  });

  test('FR-005 (Vietnam time): 30/09/2026 23:30 UTC belongs to October, not to Q3 or September', async () => {
    const { periodOf, inPeriod } = await period();
    const q3 = periodOf('quarter', '2026-07-01', { today: TODAY }).value;
    const sep = periodOf('month', '2026-09-01', { today: TODAY }).value;
    const oct = periodOf('month', '2026-10-01', { today: TODAY }).value;
    assert.equal(inPeriod('2026-09-30T23:30:00Z', q3), false);
    assert.equal(inPeriod('2026-09-30T23:30:00Z', sep), false);
    assert.equal(inPeriod('2026-09-30T23:30:00Z', oct), true);
    assert.equal(inPeriod('2026-09-30T16:59:59Z', sep), true, '23:59:59 in Vietnam is still September');
    assert.equal(inPeriod('2026-07-01T00:00:00+07:00', q3), true, 'the first instant of the quarter');
  });
});
