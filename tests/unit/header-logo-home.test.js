// Live fix 2 (Nam Tran, 29/12/2026): the logo in the site header goes to the landing page "/" (SC-01), not to
// /locations, and its link is named "CINEMATCH — trang chủ" (en "CINEMATCH — home"), so a screen-reader user hears
// where it leads. The name starts with the visible wordmark (WCAG 2.5.3 Label in Name).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dictionary } from '../../lib/i18n/index.js';

const header = fs.readFileSync('app/components/site-header.js', 'utf8');
const logo = fs.readFileSync('app/components/ui/logo.js', 'utf8');

test('live fix 2: the header logo links to "/" with the home label from the dictionary', () => {
  const tag = header.match(/<Logo\b[^>]*\/>/)?.[0];
  assert.ok(tag, 'the header renders <Logo … />');
  assert.match(tag, /href="\/"/);
  assert.doesNotMatch(tag, /href="\/locations"/);
  assert.match(tag, /label=\{t\('header\.home'\)\}/);
});

test('live fix 2: the home label reads "CINEMATCH — trang chủ" (vi) and starts with the wordmark in both languages', () => {
  const vi = dictionary('vi');
  const en = dictionary('en');
  assert.equal(vi['header.home'], 'CINEMATCH — trang chủ');
  assert.equal(en['header.home'], 'CINEMATCH — home');
  for (const d of [vi, en]) assert.ok(d['header.home'].startsWith(d['frame.brand']));
});

test('live fix 2: a linked Logo with a label carries it as aria-label, even when the wordmark shows', () => {
  // The aria-label rule of the Logo: a link with an explicit label is always named by that label
  assert.match(logo, /href && label/);
  assert.match(logo, /'aria-label': label/);
});
