// The site header keeps its links on one row for every role (decision of Nguyễn Trần Nam, 22/12/2026, after the
// Admin link for vfda_legal pushed a link onto a second row at 768 px). /dev/ui shows the header of each role:
// guest, member, partner, vfda_staff, vfda_legal, admin. Below 768 px the links are in the folded menu; from 768 px
// each header is either one row of links (data-layout "row" or "stacked") or folded (data-layout "folded").
// The guest header keeps the layout of the E1 reference images (header-*.png). Runs at 360, 390, 768 and 1440.
import { test, expect } from '@playwright/test';
import { ADMIN, useVietnamese, open } from './admin-helpers.js';

const MOBILE = (testInfo) => testInfo.project.use.viewport.width < 768;

for (const locale of ['vi', 'en']) {
  test(`every role sample on /dev/ui keeps its links on one row (${locale})`, async ({ page, context }, testInfo) => {
    await context.addCookies([{ name: 'locale', value: locale, url: 'http://localhost:3100' }]);
    await page.goto('/dev/ui');
    await page.waitForLoadState('networkidle');
    const headers = await page.locator('[data-frame="header"]').evaluateAll((bars) => bars.map((bar) => {
      const items = [...bar.querySelectorAll('nav li')].filter((li) => li.offsetParent !== null);
      const tops = new Set(items.map((li) => Math.round(li.getBoundingClientRect().top)));
      const toggle = bar.querySelector('button[aria-expanded]');
      return {
        layout: bar.dataset.layout,
        rows: tops.size,
        toggle: Boolean(toggle && toggle.offsetParent !== null),
        overflow: bar.scrollWidth > bar.clientWidth
      };
    }));
    // The page header, then the six role samples
    expect(headers.length).toBe(7);
    headers.forEach((h, i) => {
      expect(h.overflow, `header ${i} is not wider than its frame`).toBe(false);
      if (MOBILE(testInfo) || h.layout === 'folded') {
        expect(h.toggle, `header ${i} folds behind the menu button`).toBe(true);
        expect(h.rows, `header ${i} shows no links outside the menu`).toBe(0);
      } else {
        expect(h.toggle, `header ${i} shows no menu button`).toBe(false);
        expect(h.rows, `header ${i} has one row of links`).toBe(1);
      }
    });
    // Guest keeps the E1 layout at every width
    expect(headers[1].layout).toBe('row');
  });
}

test('admin: from 768 px the folded menu opens, lists the Admin link and closes with Escape', async ({ browser }, testInfo) => {
  test.skip(MOBILE(testInfo), 'below 768 px the folded menu is checked by ui-kit.spec.js');
  const context = await browser.newContext({ viewport: testInfo.project.use.viewport });
  await useVietnamese(context, ADMIN);
  const page = await context.newPage();
  await open(page, expect, `${ADMIN}/admin`);
  const bar = page.locator('body > header [data-frame="header"]').first();
  const layout = await bar.getAttribute('data-layout');
  const toggle = bar.locator('button[aria-expanded]');
  if (layout !== 'folded') {
    await expect(toggle).toBeHidden();
    await expect(bar.locator('nav a[href="/admin"]')).toBeVisible();
  } else {
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(bar.locator('nav a[href="/admin"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  }
  await context.close();
});
