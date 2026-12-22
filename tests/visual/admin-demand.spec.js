// SC-39 demand index at the four widths (specs/010-m10-backoffice T069; FR-003–FR-005, BR-002, BR-003).
// Served by the mock vfda_staff dev server (admin-helpers.js). The period comes from the URL, so the images do not
// depend on today. Views: Q3 2026 with charts; Q3 2026 as the data table; September 2026 (as the page opens: the
// table below 768 px, the charts from 768 px).
// The source note ends with "Cập nhật <dd/mm/yyyy hh:mm>.", the time the server computed the index (now), which
// also changes how the note wraps; the capture writes a fixed time there first. The rest of the page is compared.
import { test, expect } from '@playwright/test';
import { STAFF, useVietnamese, open } from './admin-helpers.js';

async function fixUpdatedTime(page) {
  await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      node.nodeValue = node.nodeValue.replace(/Cập nhật \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/, 'Cập nhật 01/10/2026 08:00');
    }
  });
}

const Q3 = `${STAFF}/admin/demand?granularity=quarter&start=2026-07-01`;

test.beforeEach(async ({ context }) => { await useVietnamese(context, STAFF); });

test('SC-39 Q3 2026 with charts', async ({ page }, testInfo) => {
  await open(page, expect, Q3);
  // Below 768 px the page opens on the data table, so the charts tab is chosen first
  if (testInfo.project.use.viewport.width < 768) await page.getByRole('tab', { name: 'Biểu đồ' }).click();
  await expect(page.getByRole('tab', { name: 'Biểu đồ' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[role="tabpanel"] svg').first()).toBeVisible();
  await fixUpdatedTime(page);
  await expect(page).toHaveScreenshot('sc39-q3-charts.png', { fullPage: true });
});

test('SC-39 Q3 2026 as the data table', async ({ page }) => {
  await open(page, expect, Q3);
  await page.getByRole('tab', { name: 'Bảng số liệu' }).click();
  await expect(page.getByRole('tab', { name: 'Bảng số liệu' })).toHaveAttribute('aria-selected', 'true');
  await fixUpdatedTime(page);
  await expect(page).toHaveScreenshot('sc39-q3-table.png', { fullPage: true });
});

test('SC-39 September 2026', async ({ page }) => {
  await open(page, expect, `${STAFF}/admin/demand?granularity=month&start=2026-09-01`);
  await fixUpdatedTime(page);
  await expect(page).toHaveScreenshot('sc39-september.png', { fullPage: true });
});
