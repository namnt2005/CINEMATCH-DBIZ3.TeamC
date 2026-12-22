// SC-38 content moderation at the four widths (specs/010-m10-backoffice T037; FR-001, FR-002, BR-002).
// Served by the mock vfda_staff dev server (admin-helpers.js). Nothing here writes data: no decision is sent (the
// empty-reason refusal is checked in the browser before any request).
// Views: the queue with the first item open (the compare visible), in VI and in EN; the hide-reason error (VI).
// Layout checks (22/12/2026): below 768 px the public and submitted versions are two full-width blocks; from 768 px
// the compare table and the queue table fit their panel, no column header is cut, the last column keeps its padding.
import { test, expect } from '@playwright/test';
import { STAFF, useVietnamese, open } from './admin-helpers.js';

const NARROW = (testInfo) => testInfo.project.name === 'w360' || testInfo.project.name === 'w390';
const ITEM = '[aria-labelledby="moderation-item-title"]';
const QUEUE = '[aria-labelledby="moderation-queue-title"]';

/** Opens SC-38 with the first (oldest) item shown, in the given language. Below 768 px the list and the item are two steps. */
async function firstItem(page, testInfo, lang = 'vi') {
  await open(page, expect, `${STAFF}/admin/moderation`);
  if (lang === 'en') {
    await page.getByRole('button', { name: 'EN', exact: true }).first().click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.waitForLoadState('networkidle');
  }
  if (NARROW(testInfo)) await page.locator(`${QUEUE} tbody`).getByRole('button').first().click();
  await expect(page.locator('#moderation-item-title')).toBeVisible();
}

/** The two layout defects of build-log Entry 30, checked on the page as shown. */
async function checkLayout(page, testInfo) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'no horizontal overflow').toBeLessThanOrEqual(0);
  if (NARROW(testInfo)) {
    await expect(page.locator(`${ITEM} table`)).toBeHidden();
    const blocks = page.locator(`${ITEM} section:has(dl)`);
    await expect(blocks).toHaveCount(2);
    const widths = await blocks.evaluateAll((els) => els.map((el) => ({ width: el.getBoundingClientRect().width, parent: el.parentElement.getBoundingClientRect().width })));
    for (const w of widths) expect(Math.round(w.width), 'each version takes the full width').toBe(Math.round(w.parent));
    await expect(blocks.nth(1).locator('ins').first(), 'the changed field is marked in the submitted version').toBeVisible();
    return;
  }
  await expect(page.locator(`${ITEM} table`)).toBeVisible();
  for (const scope of [ITEM, QUEUE]) {
    const fit = await page.locator(`${scope} table`).evaluate((table) => {
      const wrap = table.parentElement;
      const cut = [...table.querySelectorAll('thead th')].filter((th) => th.scrollWidth > th.clientWidth).map((th) => th.textContent);
      return { scroll: wrap.scrollWidth, client: wrap.clientWidth, cut };
    });
    expect(fit.cut, `${scope}: no column header is cut`).toEqual([]);
    expect(fit.scroll, `${scope}: the table fits its panel`).toBeLessThanOrEqual(fit.client);
  }
  const padding = await page.locator(`${ITEM} table thead th`).last().evaluate((th) => getComputedStyle(th).paddingRight);
  expect(padding, 'the last column keeps --space-24 on the right').toBe('24px');
}

test.beforeEach(async ({ context }) => { await useVietnamese(context, STAFF); });

test('SC-38 queue with the first item open', async ({ page }, testInfo) => {
  await firstItem(page, testInfo);
  await checkLayout(page, testInfo);
  await expect(page).toHaveScreenshot('sc38-first-item.png', { fullPage: true });
});

test('SC-38 hide without a reason is refused', async ({ page }, testInfo) => {
  await firstItem(page, testInfo);
  let sent = false;
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/admin/moderation/')) sent = true; });
  await page.getByRole('button', { name: 'Ẩn kèm lý do', exact: true }).click();
  await expect(page.getByText('Cần nhập lý do để ẩn nội dung (10–1000 ký tự).')).toBeVisible();
  expect(sent, 'no decision is sent (BR-002)').toBe(false);
  await expect(page).toHaveScreenshot('sc38-reason-error.png', { fullPage: true });
});

test('SC-38 in English', async ({ page }, testInfo) => {
  await firstItem(page, testInfo, 'en');
  await expect(page.getByRole('button', { name: 'Hide with reason', exact: true })).toBeVisible();
  await checkLayout(page, testInfo);
  await expect(page).toHaveScreenshot('sc38-en.png', { fullPage: true });
});
