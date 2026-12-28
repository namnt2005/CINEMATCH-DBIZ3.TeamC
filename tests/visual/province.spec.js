// SC-18 Provincial readiness index and /provinces/method (specs/011-m3-compare T064; FR-019, FR-020, Q4, SR-192 …
// SR-194, decision 4) at the four widths. Offline: SQLite + seed. Guest on port 3100; a signed-in member (Lena Park)
// on port 3103. No seed province has enough data, so the member sees *Not enough data yet* and the hidden trend.
// The *Last updated* line holds the time of reading and is masked.
import { test, expect } from '@playwright/test';
import { useVietnamese, open } from './admin-helpers.js';
import { OWNER } from './project-helpers.js';

const GUEST = 'http://localhost:3100';

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, GUEST);
  await useVietnamese(context, OWNER);
});

test('SC-18 guest: public facts and a sign-in prompt, no index in the page', async ({ page }) => {
  await open(page, expect, `${GUEST}/provinces/ninh-binh`);
  await expect(page.locator('main h1')).toHaveText('Ninh Bình');
  await expect(page.getByText('Hợp nhất từ: Ninh Bình, Hà Nam, Nam Định')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Xem 2 bối cảnh tại Ninh Bình' })).toHaveAttribute('href', '/locations?provinces=19');
  await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true }).last()).toBeVisible();
  // Q4: the rendered page holds no index, component or sample size (the i18n dictionary in the page is text only)
  const main = await page.locator('main').innerHTML();
  expect(main).not.toMatch(/\/ 4 thành phần|Chưa đủ dữ liệu|mẫu nhỏ|Cỡ mẫu/);
  await expect(page).toHaveScreenshot('prov-sc18-guest.png', { fullPage: true });
});

test('SC-18 member: — with Not enough data yet, components with n and small sample, hidden trend', async ({ page }) => {
  await open(page, expect, `${OWNER}/provinces/ninh-binh`);
  await expect(page.getByText('Chưa đủ dữ liệu', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Chưa đủ lịch sử để vẽ xu hướng')).toBeVisible();
  await expect(page.locator('main table tbody tr')).toHaveCount(4);
  await expect(page.getByText('mẫu nhỏ').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Cách tính chỉ số/ })).toHaveAttribute('href', '/provinces/method');
  await expect(page).toHaveScreenshot('prov-sc18-member.png', { fullPage: true, mask: [page.locator('[data-updated]')] });
});

test('SC-18 old name: Quảng Nam redirects to Đà Nẵng with the merger line', async ({ page }) => {
  await page.goto(`${GUEST}/provinces/quang-nam`);
  await expect(page).toHaveURL(/\/provinces\/da-nang\?from=/);
  await expect(page.getByText('Quảng Nam nay thuộc Đà Nẵng.')).toBeVisible();
  await expect(page).toHaveScreenshot('prov-sc18-redirect.png', { fullPage: true });
});

test('/provinces/method: the formula, weights, condition and small sample, public', async ({ page }) => {
  await open(page, expect, `${GUEST}/provinces/method`);
  await expect(page.locator('main h1')).toHaveText('Cách tính chỉ số');
  await expect(page.getByText(/Trọng số 25%/)).toHaveCount(4);
  await expect(page).toHaveScreenshot('prov-method.png', { fullPage: true });
});
