import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// T097 (specs/010-m10-backoffice) [characterization]: contracts/screens.contract.md — the header shows the *Admin* link
// (label key header.admin) for vfda_staff, vfda_legal and admin only, and not for member, partner or a signed-out visitor.
// app/components/site-header.js is a client component with JSX, so the test reads the role rule from its source: the
// condition of the navigation item labelled t('header.admin') and the role list it uses, evaluated for each role.
// E1 may already show the link to some roles (X-06), so some cases may pass at once.
const SOURCE = fs.readFileSync('app/components/site-header.js', 'utf8');

function adminLinkShown(role) {
  const item = SOURCE.match(/^\s*(.+?)\s*\?\s*\{\s*href:\s*'([^']+)',\s*label:\s*t\('header\.admin'\)\s*\}/m);
  assert.ok(item, 'a navigation item labelled header.admin');
  const declarations = [...SOURCE.matchAll(/^\s*const (\w+) = (\[[^\]]*\]\.includes\(state\.role\));/gm)].map(m => `const ${m[1]} = ${m[2]};`).join('\n');
  const state = { signedIn: role !== 'guest', role, name: null, unread: 0 };
  return Boolean(new Function('state', `${declarations}\nreturn (${item[1]});`)(state));
}

describe('screens.contract.md: the Admin link in the header (T097)', () => {
  for (const role of ['vfda_staff', 'vfda_legal', 'admin']) {
    test(`SC-34: the header shows the Admin link to ${role}`, () => assert.equal(adminLinkShown(role), true));
  }
  for (const role of ['member', 'partner', 'guest']) {
    test(`SR-371: the header does not show the Admin link to ${role}`, () => assert.equal(adminLinkShown(role), false));
  }
});
