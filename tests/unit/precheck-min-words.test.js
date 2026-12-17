import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// SC-03: the word counter and, below 20 words, the line "At least 20 words needed (n missing)" right under the button,
// which the button points to with aria-describedby (M2 FR-005, 20–200 words).
const vi = JSON.parse(fs.readFileSync('lib/i18n/vi.json', 'utf8'));
const en = JSON.parse(fs.readFileSync('lib/i18n/en.json', 'utf8'));
const view = () => import('../../lib/content-check/view.js');
const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');

describe('SC-03 minimum-words hint', () => {
  test('below 20 words the hint says how many are missing; from 20 words there is none', async () => {
    const { minWordsHint } = await view();
    assert.deepEqual(minWordsHint(''), { key: 'precheck.min_words', vars: { n: 20 } });
    assert.deepEqual(minWordsHint(words(1)), { key: 'precheck.min_words', vars: { n: 19 } });
    assert.deepEqual(minWordsHint(words(19)), { key: 'precheck.min_words', vars: { n: 1 } });
    assert.equal(minWordsHint(words(20)), null);
    assert.equal(minWordsHint(words(150)), null);
  });

  test('the hint text exists in both languages and shows the missing count', () => {
    assert.equal(vi['precheck.min_words'], 'Cần ít nhất 20 từ (còn thiếu {n})');
    assert.equal(en['precheck.min_words'], 'At least 20 words needed ({n} missing)');
    assert.equal(vi['precheck.counter'], '{n} / 200 từ');
    assert.equal(en['precheck.counter'], '{n} / 200 words');
  });

  test('the submit button has aria-describedby pointing at the hint, which sits right under it', () => {
    const src = fs.readFileSync('app/pre-check/precheck-form.js', 'utf8');
    const button = src.match(/<button type="submit"[^>]*>/)?.[0] || '';
    const id = (button.match(/aria-describedby=\{[^}]*'([a-z0-9-]+)'/) || [])[1];
    assert.ok(id, 'aria-describedby on the submit button');
    const after = src.slice(src.indexOf(button));
    assert.match(after, new RegExp(`id="${id}"`), 'the hint element follows the button');
    assert.match(src, /const hint = minWordsHint\(text\)/, 'the hint comes from minWordsHint()');
    assert.match(after, new RegExp(`hint \\? <p id="${id}"[^>]*>\\{t\\(hint\\.key, hint\\.vars\\)\\}`), 'the element under the button shows that hint');
  });
});
