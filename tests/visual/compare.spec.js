// SC-17 Location comparison and the SC-14 compare tray (specs/011-m3-compare T029; FR-016, FR-017, SR-181 … SR-185)
// at the four widths. Offline: SQLite + seed, LLM_PROVIDER=mock, guest server on port 3100 (row 8 shows *Sign in to
// see*). Seed photo files live on storage.cinematch.example, which never resolves, so every column shows the photo
// placeholder. The basket lives in sessionStorage; nothing here writes data.
import { test, expect } from '@playwright/test';
import { useVietnamese, open } from './admin-helpers.js';

const GUEST = 'http://localhost:3100';
const QUERY = 'scene_types=karst&crew_size=15_50&shoot_month=3';

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, GUEST);
});

async function table(page) {
  await expect(page.locator('main table')).toBeVisible();
  await expect(page.locator('main table img')).toHaveCount(0);
}

test('SC-17 default with 3 locations and the SC-14 query', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations/compare?ids=trang-an,tam-coc,cai-rang&${QUERY}`);
  await table(page);
  await expect(page.locator('main h1')).toHaveText('So sánh 3 / 4 địa điểm');
  await expect(page.locator('main tbody tr')).toHaveCount(8);
  await expect(page.getByRole('link', { name: '+ Thêm địa điểm (còn 1 chỗ)' })).toBeVisible();
  await expect(page).toHaveScreenshot('cmp-sc17-default.png', { fullPage: true });
});

test('SC-17 four full: no add slot; Remove takes a column out', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations/compare?ids=trang-an,tam-coc,cai-rang,ha-long`);
  await table(page);
  await expect(page.locator('main thead th[scope="col"]')).toHaveCount(5);
  await expect(page.getByRole('link', { name: /Thêm địa điểm/ })).toHaveCount(0);
  await expect(page).toHaveScreenshot('cmp-sc17-full.png', { fullPage: true });
  await page.getByRole('button', { name: 'Bỏ Ha Long Bay khỏi bảng so sánh' }).click();
  await expect(page.locator('main thead th[scope="col"]')).toHaveCount(4);
  await expect(page).toHaveURL(/ids=trang-an,tam-coc,cai-rang$/);
});

test('SC-17 too many: the first 4 and a notice', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations/compare?ids=trang-an,tam-coc,cai-rang,ha-long,phong-nha`);
  await table(page);
  await expect(page.getByText('Chỉ so sánh được 4 địa điểm; các địa điểm còn lại đã được bỏ ra.')).toBeVisible();
  await expect(page).toHaveScreenshot('cmp-sc17-too-many.png', { fullPage: true });
});

test('SC-17 empty: fewer than two locations', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations/compare?ids=trang-an`);
  await expect(page.getByText('Cần ít nhất hai địa điểm để so sánh')).toBeVisible();
  await expect(page).toHaveScreenshot('cmp-sc17-empty.png', { fullPage: true });
});

test('SC-14 tray: two ticked, then a fifth refused', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations`);
  const boxes = page.getByRole('checkbox', { name: 'So sánh' });
  await expect(boxes.first()).toBeVisible();
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  const tray = page.getByRole('region', { name: 'Khay so sánh' });
  await expect(tray.getByText('Đang so sánh 2 / 4')).toBeVisible();
  await expect(tray.getByRole('link', { name: 'Xem so sánh' })).toBeVisible();
  await expect(page).toHaveScreenshot('cmp-sc14-tray.png', { fullPage: true });
  for (const i of [2, 3, 4]) await boxes.nth(i).check({ force: true }).catch(() => {});
  await expect(tray.getByText('Đang so sánh 4 / 4')).toBeVisible();
  await expect(tray.getByText('Tối đa 4 — bỏ một địa điểm để thêm địa điểm khác')).toBeVisible();
  await expect(boxes.nth(4)).not.toBeChecked();
  await expect(page).toHaveScreenshot('cmp-sc14-tray-max.png', { fullPage: true });
});
