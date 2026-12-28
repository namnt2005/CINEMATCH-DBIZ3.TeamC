// SC-15 state *08 Edited criteria* after interactions 3 and 5 (specs/011-m3-compare T012; FR-012, SR-092, SR-093)
// at the four widths. Offline: SQLite + seed, LLM_PROVIDER=mock, guest server on port 3100. The description is
// quickstart Slice 1: the mock extractor maps "waterside village" to floating_village. Nothing here writes data:
// changing a criterion only changes the page state, and the search is not run.
import { test, expect } from '@playwright/test';
import { useVietnamese, open } from './admin-helpers.js';

const GUEST = 'http://localhost:3100';
const SCENE = 'A fishing village at dawn, 1970s, about 30 extras';

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, GUEST);
});

async function analyse(page) {
  await open(page, expect, `${GUEST}/locations/match`);
  await page.locator('#scene-desc').fill(SCENE);
  await page.getByRole('button', { name: 'Phân tích mô tả' }).click();
  await expect(page.getByRole('button', { name: 'Tìm địa điểm phù hợp' })).toBeEnabled();
}

test('SC-15 change a chip to another catalogue value (interaction 3)', async ({ page }) => {
  await analyse(page);
  await page.getByRole('button', { name: /^Đổi Thời điểm/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  // only catalogue values of the same group are offered
  await expect(dialog.locator('#change-value option')).not.toHaveCount(0);
  await expect(page).toHaveScreenshot('loc-sc15-09-change-dialog.png', { fullPage: true });
  await dialog.locator('#change-value').selectOption('dusk');
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /^Bỏ tiêu chí: Thời điểm: hoàng hôn/ })).toBeVisible();
  await expect(page.locator('main p[role="status"]')).toHaveText('Đã đổi sang “hoàng hôn”.');
  await expect(page).toHaveScreenshot('loc-sc15-10-chip-changed.png', { fullPage: true });
});

test('SC-15 Change on the mapping line (interaction 5)', async ({ page }) => {
  await analyse(page);
  await page.getByRole('button', { name: 'Đổi giá trị được ánh xạ từ “waterside village”' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('#change-value').selectOption('village');
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('(bạn đã đổi)')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Bỏ tiêu chí: Cảnh: Làng quê/ })).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc15-11-mapping-changed.png', { fullPage: true });
});
