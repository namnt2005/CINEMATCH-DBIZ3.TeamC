import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const loadContent = () => import('../../app/landing-content.js');
const vi = JSON.parse(fs.readFileSync('lib/i18n/vi.json', 'utf8'));
const en = JSON.parse(fs.readFileSync('lib/i18n/en.json', 'utf8'));
const pageSource = () => fs.readFileSync('app/page.js', 'utf8');

// Every dictionary key a source file passes to t('…')
const keysIn = (source) => [...source.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]);

describe('SC-01 landing page (T010, FR-001, Clarifications Q3, plan D2, SR-012, SR-013)', () => {
  test('Clarifications Q3: no text of the landing page names VFDA, in Vietnamese or English', async () => {
    const { LANDING, landingKeys } = await loadContent();
    const keys = [...new Set([...keysIn(pageSource()), ...landingKeys(LANDING)])];
    assert.ok(keys.length >= 10, 'the page reads its text from the dictionary');
    for (const key of keys) {
      assert.ok(key in vi && key in en, `missing key ${key}`);
      assert.doesNotMatch(vi[key], /VFDA/i, `vi ${key}`);
      assert.doesNotMatch(en[key], /VFDA/i, `en ${key}`);
    }
    assert.doesNotMatch(pageSource(), /VFDA/i);
  });

  test('Clarifications Q3: the page title and description (search results, link previews) do not name VFDA either', async () => {
    const source = pageSource();
    assert.match(source, /export async function generateMetadata/);
    const keys = [...source.matchAll(/(title|description): t\(['"]([^'"]+)['"]\)/g)].map(m => m[2]);
    assert.ok(keys.length === 2, `title and description keys: ${keys}`);
    for (const key of keys) {
      assert.doesNotMatch(vi[key], /VFDA/i, `vi ${key}`);
      assert.doesNotMatch(en[key], /VFDA/i, `en ${key}`);
    }
  });

  // tools/decisions.py M1 #3: "The landing page does not mention VFDA at all (no logo, no association name) until
  // VFDA gives written approval." The CINEMATCH logo and the landscape picture are allowed (integration-plan X-02).
  test('Clarifications Q3: no VFDA name or logo on the landing page', async () => {
    const VFDA = /v\W?f\W?d\W?a|film development association|phát triển điện ảnh/i;
    const { LANDING, landingKeys } = await loadContent();
    const source = pageSource();
    const keys = [...new Set([...keysIn(source), ...landingKeys(LANDING)])];
    assert.doesNotMatch(source, VFDA, 'app/page.js');
    // the text of app/landing-content.js is dictionary keys (its comments are not on the page)
    for (const key of keys) {
      assert.doesNotMatch(vi[key] ?? '', VFDA, `vi ${key}`);
      assert.doesNotMatch(en[key] ?? '', VFDA, `en ${key}`);
    }
    // Every image of the page: its file name and its alt text (written or from the dictionary) do not name VFDA
    for (const [tag] of source.matchAll(/<(?:img|Image|Logo)\b[^>]*>/g)) {
      assert.doesNotMatch(tag, VFDA, tag);
      for (const [, key] of tag.matchAll(/alt=\{t\(['"]([^'"]+)['"]/g)) {
        assert.doesNotMatch(`${vi[key] ?? ''} ${en[key] ?? ''}`, VFDA, `alt ${key}`);
      }
    }
  });

  test('Clarifications Q3: on the landing page the footer does not say "operated for VFDA"; elsewhere it still does', async () => {
    const { footerTextKey } = await loadContent();
    assert.doesNotMatch(vi[footerTextKey('/')], /VFDA/);
    assert.doesNotMatch(en[footerTextKey('/')], /VFDA/);
    assert.equal(footerTextKey('/locations'), 'frame.footer');
  });

  test('FR-001: Get started leads to the router at /start', async () => {
    const { LANDING } = await loadContent();
    assert.equal(LANDING.start.href, '/start');
  });

  // X-01 (integration-plan §6, 22/12/2026): the four modules are built, so every item and Quick content check is a
  // live link and nothing reads "coming soon" (SR-012 only forbids promoting modules that do not exist yet).
  test('SR-012 / D2, X-01: four items, each a live link to a built feature; Quick content check is live; no "coming soon"', async () => {
    const { LANDING, landingKeys } = await loadContent();
    assert.equal(LANDING.uncertainties.length, 4);
    assert.deepEqual(LANDING.uncertainties.map(i => i.href), ['/pre-check', '/locations/match', '/partners', '/projects']);
    for (const item of LANDING.uncertainties) assert.equal(item.status, 'live', item.key);
    assert.equal(LANDING.quickCheck.href, '/pre-check');
    assert.equal(LANDING.quickCheck.status, 'live');
    assert.ok(!landingKeys(LANDING).includes('landing.soon'), 'no landing key reads "coming soon"');
    assert.doesNotMatch(pageSource(), /\bsoon\b/i);
  });

  test('SC-01 #10: the 5-step journey, in fixed order', async () => {
    const { LANDING } = await loadContent();
    assert.equal(LANDING.journey.length, 5);
  });

  test('SR-013: no Article 13 strip until the Legal Board approves its wording', async () => {
    const { LANDING, landingKeys } = await loadContent();
    assert.equal(LANDING.article13, undefined);
    for (const key of [...keysIn(pageSource()), ...landingKeys(LANDING)]) assert.doesNotMatch(key, /article/i, key);
    assert.doesNotMatch(pageSource(), /Điều 13|Article 13/);
  });
});
