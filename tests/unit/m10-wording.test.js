import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { findBanned } from '../../lib/content-check/wording.js';

// T009 (specs/010-m10-backoffice): the M10 screen text, research R12 and M2 BR-003.
// Each M10 prefix and the hidden-content notification key exist in lib/i18n/vi.json and en.json with the same key set,
// and no value uses a banned word of lib/content-check/wording.js (approved, accepted, compliant, safe … / được duyệt,
// chấp nhận, hợp pháp, an toàn …). Used by T055, T071, T093 and T106.
const PREFIXES = ['moderation.', 'demand.', 'reports.', 'audit.', 'adminhome.', 'adminmenu.'];
const KEY = 'notification.event.moderation.hidden';
const LANGS = ['vi', 'en'];

const dictionaries = Object.fromEntries(LANGS.map(lang =>
  [lang, JSON.parse(fs.readFileSync(path.join('lib', 'i18n', `${lang}.json`), 'utf8'))]));
const keysOf = (lang, prefix) => Object.keys(dictionaries[lang]).filter(k => k.startsWith(prefix)).sort();

describe('M10 wording (T009, R12, M2 BR-003)', () => {
  for (const prefix of PREFIXES) {
    test(`R12: keys under "${prefix}" exist in vi.json and en.json with the same key set`, () => {
      const vi = keysOf('vi', prefix);
      const en = keysOf('en', prefix);
      assert.ok(vi.length > 0, `no "${prefix}" key in vi.json`);
      assert.ok(en.length > 0, `no "${prefix}" key in en.json`);
      assert.deepEqual(vi.filter(k => !en.includes(k)), [], `"${prefix}" keys missing from en.json`);
      assert.deepEqual(en.filter(k => !vi.includes(k)), [], `"${prefix}" keys missing from vi.json`);
    });

    test(`M2 BR-003: no "${prefix}" value contains a banned word`, () => {
      const found = [];
      for (const lang of LANGS) {
        for (const key of keysOf(lang, prefix)) {
          const words = findBanned(dictionaries[lang][key], lang);
          if (words.length) found.push(`${lang} ${key}: ${words.join(', ')}`);
        }
      }
      assert.deepEqual(found, []);
    });
  }

  test(`R12: "${KEY}" exists in vi.json and en.json, without a banned word`, () => {
    for (const lang of LANGS) {
      const value = dictionaries[lang][KEY];
      assert.equal(typeof value, 'string', `${KEY} missing from ${lang}.json`);
      assert.ok(value.trim().length > 0, `${KEY} is empty in ${lang}.json`);
      assert.deepEqual(findBanned(value, lang), [], `${lang} ${KEY}`);
    }
  });
});
