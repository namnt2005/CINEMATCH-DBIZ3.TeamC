// SC-40 quarterly report at the four widths (specs/010-m10-backoffice T091; FR-006, FR-007, BR-004, BR-005).
// Served by the mock vfda_staff dev server (admin-helpers.js). Only states that write no data (screen rule 7):
// a quarter with no report yet, and the seed's Q3 2026 report before the reread. Drafting, the reread and the
// export are checked by the functional tests T077 and T079, not by a picture.
import { test, expect } from '@playwright/test';
import { STAFF, useVietnamese, open } from './admin-helpers.js';

test.beforeEach(async ({ context }) => { await useVietnamese(context, STAFF); });

test('SC-40 Q2 2026 before any report exists', async ({ page }) => {
  await open(page, expect, `${STAFF}/admin/reports?start=2026-04-01`);
  await expect(page.getByRole('button', { name: 'Chuẩn bị báo cáo quý' }).first()).toBeVisible();
  await expect(page).toHaveScreenshot('sc40-empty.png', { fullPage: true });
});

test('SC-40 seed Q3 2026 report, export disabled before the reread', async ({ page }) => {
  await open(page, expect, `${STAFF}/admin/reports?start=2026-07-01`);
  await expect(page.getByRole('button', { name: 'Xuất PDF mang nhận diện VFDA' })).toBeDisabled();
  await expect(page).toHaveScreenshot('sc40-seed-report.png', { fullPage: true });
});
