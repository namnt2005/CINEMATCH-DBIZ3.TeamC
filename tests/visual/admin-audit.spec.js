// SC-41 audit log at the four widths (specs/010-m10-backoffice T053; FR-008, SR-411, SR-413).
// Served by the mock admin dev server (admin-helpers.js): the page is admin only. Nothing here writes data.
// Views: the unfiltered list; Nguyễn Thị Thu Hà + September 2026; the date error.
import { test, expect } from '@playwright/test';
import { ADMIN, useVietnamese, open } from './admin-helpers.js';

test.beforeEach(async ({ context }) => { await useVietnamese(context, ADMIN); });

test('SC-41 unfiltered list', async ({ page }) => {
  await open(page, expect, `${ADMIN}/admin/audit`);
  await expect(page.locator('#main-content h1')).toBeVisible();
  await expect(page).toHaveScreenshot('sc41-list.png', { fullPage: true });
});

test('SC-41 filtered by Nguyễn Thị Thu Hà and September 2026', async ({ page }) => {
  await open(page, expect, `${ADMIN}/admin/audit`);
  const person = page.getByLabel('Người thực hiện');
  const value = await person.locator('option', { hasText: 'Nguyễn Thị Thu Hà' }).first().getAttribute('value');
  await person.selectOption(value);
  await page.getByLabel('Từ ngày').fill('01/09/2026');
  await page.getByLabel('Đến ngày').fill('30/09/2026');
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await page.waitForLoadState('networkidle');
  await expect(page).toHaveScreenshot('sc41-thu-ha-september.png', { fullPage: true });
});

test('SC-41 date error', async ({ page }) => {
  await open(page, expect, `${ADMIN}/admin/audit`);
  await page.getByLabel('Từ ngày').fill('31/02/2026');
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await expect(page.getByText('Từ ngày').first()).toBeVisible();
  await expect(page).toHaveScreenshot('sc41-date-error.png', { fullPage: true });
});
