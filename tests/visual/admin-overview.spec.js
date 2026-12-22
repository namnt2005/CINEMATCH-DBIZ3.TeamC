// SC-34 overview at the four widths (specs/010-m10-backoffice T104; R10, OQ 4).
// Served by the mock admin dev server (admin-helpers.js), so the latest-actions panel is shown.
// The server works out "now" itself and the test cannot set it: the greeting, the date line, the "oldest … days"
// lines and the two quarter panels (demand, report: the last finished quarter) change with the day, so they are
// masked. Their content is checked by tests/unit/overview-data.test.js and tests/contracts/overview-api.test.js.
import { test, expect } from '@playwright/test';
import { ADMIN, useVietnamese, open } from './admin-helpers.js';

test.beforeEach(async ({ context }) => { await useVietnamese(context, ADMIN); });

test('SC-34 overview as admin, with latest actions', async ({ page }) => {
  await open(page, expect, `${ADMIN}/admin`);
  await expect(page.locator('#latest-title')).toBeVisible();
  const mask = [
    page.locator('#main-content h1'),
    page.locator('#main-content header [class*="_lead__"]'),
    page.locator('#main-content [class*="overview_detail__"]'),
    page.locator('section[aria-labelledby="demand-title"]'),
    page.locator('section[aria-labelledby="report-title"]')
  ];
  await expect(page).toHaveScreenshot('sc34-overview-admin.png', { fullPage: true, mask });
});
