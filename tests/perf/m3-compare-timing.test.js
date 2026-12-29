// T067 (specs/011-m3-compare plan *Performance Goals*): the compare and province APIs answer in under 1 s on the seed.
// Outside the `npm test` globs and skipped unless RUN_PERF=1. Run (Nam Tran):
//   RUN_PERF=1 node --import ./scripts/test-env.mjs --test tests/perf/m3-compare-timing.test.js
// Each route is called once to load the in-memory database (not timed), then 5 times; the slowest call must stay
// under 1 s. The measured times are printed for docs/build/build-log.md.
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { closeDatabase } from '../../lib/db/client.js';

const skip = process.env.RUN_PERF === '1' ? false : 'set RUN_PERF=1 to run the timing checks';
const LENA = '4ef79de6-8efb-58f7-8514-9c0532345ac4';
const LIMIT_MS = 1000;
const RUNS = 5;

async function timed(call) {
  await call();
  const times = [];
  for (let i = 0; i < RUNS; i++) {
    const start = process.hrtime.bigint();
    const res = await call();
    times.push(Number(process.hrtime.bigint() - start) / 1e6);
    assert.equal(res.status, 200);
  }
  return times;
}

function asMember(fn) {
  return async () => {
    const before = process.env.MOCK_STAFF_USER_ID;
    process.env.MOCK_STAFF_USER_ID = LENA;
    try { return await fn({ 'x-mock-role': 'vfda_staff' }); } finally {
      if (before === undefined) delete process.env.MOCK_STAFF_USER_ID; else process.env.MOCK_STAFF_USER_ID = before;
    }
  };
}

describe('M3 API timing on the seed (T067)', { skip }, () => {
  before(() => closeDatabase());

  test('GET /api/locations/compare with 4 ids and the SC-14 query, signed in: under 1 s', async () => {
    const { GET } = await import('../../app/api/locations/compare/route.js');
    const url = 'http://localhost:3000/api/locations/compare?ids=trang-an,tam-coc,cai-rang,ha-long&scene_types=karst&crew_size=15_50&shoot_month=3';
    const times = await timed(asMember((headers) => GET(new Request(url, { headers }), { params: {} })));
    console.log(`compare (4 ids) ms: ${times.map((t) => t.toFixed(1)).join(', ')}; max ${Math.max(...times).toFixed(1)}`);
    assert.ok(Math.max(...times) < LIMIT_MS);
  });

  test('GET /api/provinces/ninh-binh, signed in: under 1 s', async () => {
    const { GET } = await import('../../app/api/provinces/[slug]/route.js');
    const times = await timed(asMember((headers) => GET(new Request('http://localhost:3000/api/provinces/ninh-binh', { headers }), { params: { slug: 'ninh-binh' } })));
    console.log(`province ninh-binh ms: ${times.map((t) => t.toFixed(1)).join(', ')}; max ${Math.max(...times).toFixed(1)}`);
    assert.ok(Math.max(...times) < LIMIT_MS);
  });
});
