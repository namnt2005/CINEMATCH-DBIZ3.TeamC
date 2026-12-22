// SC-38 content moderation at the four widths (specs/010-m10-backoffice T037; FR-001, FR-002, BR-002).
// Served by the mock vfda_staff dev server (admin-helpers.js). Nothing here writes data: no decision is sent (the
// empty-reason refusal is checked in the browser before any request).
// Views: the queue with the first item open (the compare table visible); the hide-reason error; EN at 1440 only.
import { test, expect } from '@playwright/test';
import { STAFF, useVietnamese, open } from './admin-helpers.js';

const NARROW = (testInfo) => testInfo.project.name === 'w360' || testInfo.project.name === 'w390';

/** Opens SC-38 with the first (oldest) item shown. Below 768 px the list and the item are two steps. */
async function firstItem(page, testInfo) {
  await open(page, expect, `${STAFF}/admin/moderation`);
  if (NARROW(testInfo)) await page.locator('[aria-labelledby="moderation-queue-title"] tbody').getByRole('button').first().click();
  await expect(page.locator('#moderation-item-title')).toBeVisible();
  await expect(page.locator('[aria-labelledby="moderation-item-title"] table')).toBeVisible();
}

test.beforeEach(async ({ context }) => { await useVietnamese(context, STAFF); });

test('SC-38 queue with the first item open', async ({ page }, testInfo) => {
  await firstItem(page, testInfo);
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

test('SC-38 in English at 1440', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'w1440', 'the EN view is captured at 1440 only (T037)');
  await firstItem(page, testInfo);
  await page.getByRole('button', { name: 'EN', exact: true }).first().click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'Hide with reason', exact: true })).toBeVisible();
  await expect(page.locator('#moderation-item-title')).toBeVisible();
  await expect(page).toHaveScreenshot('sc38-en.png', { fullPage: true });
});
