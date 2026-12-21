import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';

// T073 (specs/010-m10-backoffice): the report commentary, lib/reports/commentary.js (research R7). FR-006, BR-004, SR-403.
// API chosen by this test (the M2/M5 injectable Gemini client):
//   draftCommentary(index, { env, client }) → { method: 'gemini'|'mock'|'none', narrative_vi, narrative_en, unreferenced }
//   verifyReferences(text, index)           → [{ number, tag }] — the numbers that fail (tag null when untagged)
// A number is bound to the first tag [I1]…[I6] after it, before the next number or the end of the sentence.
const commentary = () => import('../../lib/reports/commentary.js');
const KEY = 'test-gemini-key-7f3a91';
const MODEL_SECRET_TEXT = 'MODEL-ONLY-SENTENCE-91c2';
const GEMINI = { LLM_PROVIDER: 'gemini', GEMINI_API_KEY: KEY, GEMINI_MODEL: 'gemini-test', NODE_ENV: 'test' };
const MOCK = { LLM_PROVIDER: 'mock', NODE_ENV: 'test' };

const INDEX = {
  period: { granularity: 'quarter', start: '2026-07-01', end: '2026-09-30' },
  indicators: [
    { id: 'I1', status: 'ok', sample_size: 6, value: [{ segment: 'A', format: 'feature', count: 4 }, { segment: 'B', format: 'tv', count: 2 }] },
    { id: 'I2', status: 'ok', sample_size: 6, value: [{ country: 'GB', count: 3 }, { country: 'JP', count: 2 }, { country: 'FR', count: 1 }] },
    { id: 'I3', status: 'not_enough_data', sample_size: 3, value: null },
    { id: 'I4', status: 'post_launch', sample_size: 0, value: null },
    { id: 'I5', status: 'ok', sample_size: 6, value: { base: 6, requested: 4, confirmed: 2, requested_pct: 66.7, confirmed_pct: null } },
    { id: 'I6', status: 'post_launch', sample_size: 0, value: null }
  ]
};
const allowed = { I1: [6, 4, 2], I2: [6, 3, 2, 1], I3: [3], I4: [0], I5: [6, 4, 2, 66.7], I6: [0] };
const geminiClient = (answer) => {
  const requests = [];
  return { requests, models: { generateContent: async (req) => { requests.push(req); return { text: JSON.stringify(answer) }; } } };
};
/** Every number with its tag, read independently of the module (dates of the period removed first). */
function tagged(text) {
  const clean = text.replace(/\b(Q[1-4])\b|\b\d{1,2}\/\d{1,2}(\/\d{4})?\b|\b20\d\d\b/g, ' ');
  return [...clean.matchAll(/(\d+(?:[.,]\d+)?)\s*%?[^\d[.]*?\[(I[1-6])\]/g)].map(m => [Number(m[1].replace(',', '.')), m[2]]);
}
const numbers = (text) => (text.replace(/\b(Q[1-4])\b|\b\d{1,2}\/\d{1,2}(\/\d{4})?\b|\b20\d\d\b|\[I[1-6]\]/g, ' ').match(/\d+(?:[.,]\d+)?/g) || []);

let restore = [];
function captureLogs() {
  const lines = [];
  for (const name of ['log', 'info', 'warn', 'error', 'debug']) {
    const original = console[name];
    console[name] = (...args) => lines.push(args.map(String).join(' '));
    restore.push(() => { console[name] = original; });
  }
  return lines;
}
afterEach(() => { restore.forEach(r => r()); restore = []; });

describe('FR-006: mock draft (T073)', () => {
  test('FR-006, BR-004: the mock gives VI and EN narratives; every number carries [I1]…[I6] and matches that indicator', async () => {
    const { draftCommentary } = await commentary();
    const out = await draftCommentary(INDEX, { env: MOCK });
    assert.equal(out.method, 'mock');
    for (const lang of ['narrative_vi', 'narrative_en']) {
      const text = out[lang];
      assert.ok(text && text.trim().length > 0, lang);
      const pairs = tagged(text);
      assert.equal(pairs.length, numbers(text).length, `${lang}: every number has a tag`);
      for (const [n, tag] of pairs) assert.ok(allowed[tag].includes(n), `${lang}: ${n} [${tag}] is a value or sample size of ${tag}`);
    }
    assert.deepEqual(out.unreferenced, []);
  });

  test('SR-403: not_enough_data and post_launch indicators are named as such and never estimated', async () => {
    const { draftCommentary } = await commentary();
    const out = await draftCommentary(INDEX, { env: MOCK });
    for (const tag of ['I3', 'I4', 'I6']) {
      for (const lang of ['narrative_vi', 'narrative_en']) {
        assert.ok(out[lang].includes(`[${tag}]`), `${lang} names ${tag}`);
        assert.ok(!tagged(out[lang]).some(([, t]) => t === tag), `${lang}: no figure for ${tag}`);
      }
    }
    assert.match(out.narrative_en, /not enough data/i);
    assert.match(out.narrative_en, /post-launch/i);
  });

  test('R7: mock is refused in production — no draft (method none)', async () => {
    const { draftCommentary } = await commentary();
    const out = await draftCommentary(INDEX, { env: { LLM_PROVIDER: 'mock', NODE_ENV: 'production' } });
    assert.equal(out.method, 'none');
    assert.equal(out.narrative_vi ?? null, null);
    assert.equal(out.narrative_en ?? null, null);
  });

  test('R7: with no provider set there is no draft (method none)', async () => {
    const { draftCommentary } = await commentary();
    assert.equal((await draftCommentary(INDEX, { env: { NODE_ENV: 'test' } })).method, 'none');
  });
});

describe('BR-004: verifyReferences (T073)', () => {
  test('BR-004: an untagged number and a number that does not match its tag are listed; correct ones are not', async () => {
    const { verifyReferences } = await commentary();
    const text = '6 projects [I1] were created. 42 projects [I1] came from abroad. 7 countries sent projects. 66.7% [I5] sent a request.';
    const failing = verifyReferences(text, INDEX);
    assert.deepEqual(failing.map(f => Number(f.number)).sort((a, b) => a - b), [7, 42]);
    assert.equal(failing.find(f => Number(f.number) === 7).tag ?? null, null);
    assert.equal(failing.find(f => Number(f.number) === 42).tag, 'I1');
  });

  test('R7: years and dates of the period (2026, Q3, 30/09) pass without a tag', async () => {
    const { verifyReferences } = await commentary();
    assert.deepEqual(verifyReferences('Trong Q3 2026, từ 01/07 đến 30/09/2026, có 6 dự án [I1].', INDEX), []);
  });

  test('BR-004: a figure given for a post_launch indicator is refused', async () => {
    const { verifyReferences } = await commentary();
    assert.deepEqual(verifyReferences('Budgets average 5 [I4] million.', INDEX).map(f => Number(f.number)), [5]);
  });
});

describe('FR-006: Gemini, fake client (T073)', () => {
  test('FR-006: an invented number in the model answer is listed in unreferenced', async () => {
    const { draftCommentary } = await commentary();
    const client = geminiClient({ narrative_vi: 'Có 6 dự án [I1] và 99 dự án [I2].', narrative_en: '6 projects [I1]; 99 projects [I2].' });
    const out = await draftCommentary(INDEX, { env: GEMINI, client });
    assert.equal(out.method, 'gemini');
    assert.equal(client.requests.length, 1);
    assert.ok(out.unreferenced.some(u => Number(u.number) === 99), 'the invented 99 is listed');
    assert.ok(!out.unreferenced.some(u => Number(u.number) === 6));
  });

  test('R7: only aggregated figures are sent — the request holds the indicators and no key', async () => {
    const { draftCommentary } = await commentary();
    const client = geminiClient({ narrative_vi: 'Có 6 dự án [I1].', narrative_en: '6 projects [I1].' });
    await draftCommentary(INDEX, { env: GEMINI, client });
    const sent = JSON.stringify(client.requests[0]);
    assert.ok(sent.includes('I5'), 'the figures are in the request');
    assert.ok(!sent.includes(KEY), 'the key is not in the request body');
  });

  test('edge case: a client that throws gives method none and no narrative (Draft unavailable — write it by hand)', async () => {
    const { draftCommentary } = await commentary();
    const client = { models: { generateContent: async () => { throw new Error('503 model overloaded'); } } };
    const out = await draftCommentary(INDEX, { env: GEMINI, client });
    assert.equal(out.method, 'none');
    assert.equal(out.narrative_vi ?? null, null);
    assert.equal(out.narrative_en ?? null, null);
  });

  test('R7: the key and the model text never appear in a log or in the error path; the key is never returned', async () => {
    const { draftCommentary } = await commentary();
    const lines = captureLogs();
    const ok = await draftCommentary(INDEX, { env: GEMINI, client: geminiClient({ narrative_vi: `${MODEL_SECRET_TEXT} 6 dự án [I1].`, narrative_en: `${MODEL_SECRET_TEXT} 6 projects [I1].` }) });
    await draftCommentary(INDEX, { env: GEMINI, client: { models: { generateContent: async () => { throw new Error(`bad answer: ${MODEL_SECRET_TEXT}`); } } } });
    const logged = lines.join('\n');
    assert.ok(!logged.includes(KEY), 'no key in a log');
    assert.ok(!logged.includes(MODEL_SECRET_TEXT), 'no model text in a log');
    assert.ok(!JSON.stringify(ok).includes(KEY), 'no key in the return value');
  });
});
