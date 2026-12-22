// G-LOC screens on Light v4 at the four widths (docs/design/groups/G-LOC.md): SC-14, SC-15, SC-16.
// Offline data: SQLite + seed, LLM_PROVIDER=mock. Seed photo files live on storage.cinematch.example, which never
// resolves, so SC-16 always shows its photo-error frame. The Leaflet map loads OpenStreetMap tiles from the
// network, so the map region is masked in every SC-16 image.
// Stubbed in the browser: SC-14 Loading (answer held back) and Error (HTTP 500); SC-15 03 Extracting (held back),
// 05 Network retry (HTTP 500), 06 Fallback confirmation (the mock answer with fallback: true) and 07 No understood
// attributes (an empty answer).
// The SC-16 member view is served by the mock vfda_staff server (port 3101). Nothing here writes data.
import { test, expect } from '@playwright/test';
import { STAFF, useVietnamese, open } from './admin-helpers.js';

const GUEST = 'http://localhost:3100';
const SCENE = 'Một chợ nổi trên sông lúc bình minh, nhiều thuyền và một đoàn khoảng 30 người ở phố cổ.';
const narrow = (testInfo) => testInfo.project.use.viewport.width < 1024;
const map = (page) => [page.locator('[role="region"][aria-label^="Bản đồ"]')];

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, GUEST);
  await useVietnamese(context, STAFF);
});

test('SC-14 suggestions, default; filters open below 1024 px', async ({ page }, testInfo) => {
  await open(page, expect, `${GUEST}/locations?scene_types=river`);
  await expect(page.locator('main article').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Bỏ tiêu chí/ })).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc14-default.png', { fullPage: true });
  if (narrow(testInfo)) {
    const toggle = page.getByRole('button', { name: 'Hiện bộ lọc' });
    await expect(page.locator('#location-filters')).toBeHidden();
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Ẩn bộ lọc' })).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#location-filters')).toBeVisible();
    await expect(page).toHaveScreenshot('loc-sc14-filters-open.png', { fullPage: true });
  }
});

test('SC-14 suggestions, loading and error', async ({ page }) => {
  let release;
  await page.route('**/api/locations/search**', (route) => new Promise((done) => { release = () => done(route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"INTERNAL"}' })); }));
  // the search answer is held back, so the network never goes idle: plain goto instead of open()
  await page.goto(`${GUEST}/locations`);
  await expect(page.locator('main [role="status"]')).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc14-loading.png', { fullPage: true });
  release();
  await expect(page.locator('main').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc14-error.png', { fullPage: true });
});

test('SC-14 suggestions, empty', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations?q=zzzqqq`);
  await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc14-empty.png', { fullPage: true });
});

test('SC-15 describe empty, sample, confirm criteria and edited criteria', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations/match`);
  await expect(page.getByRole('button', { name: 'Phân tích mô tả' })).toBeDisabled();
  await expect(page).toHaveScreenshot('loc-sc15-01-empty.png', { fullPage: true });
  await page.locator('#scene-desc').fill(SCENE);
  await expect(page).toHaveScreenshot('loc-sc15-02-sample.png', { fullPage: true });
  await page.getByRole('button', { name: 'Phân tích mô tả' }).click();
  await expect(page.getByRole('button', { name: 'Tìm địa điểm phù hợp' })).toBeEnabled();
  await expect(page).toHaveScreenshot('loc-sc15-04-confirm.png', { fullPage: true });
  const chips = page.getByRole('button', { name: /^Bỏ tiêu chí/ });
  const before = await chips.count();
  await chips.first().click();
  await expect(chips).toHaveCount(before - 1);
  await expect(page).toHaveScreenshot('loc-sc15-08-edited.png', { fullPage: true });
});

test('SC-15 extracting and network retry (both extractors failed, X-10)', async ({ page }) => {
  let release;
  await page.route('**/api/locations/extract-scene', (route) => new Promise((done) => { release = () => done(route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"INTERNAL"}' })); }));
  await open(page, expect, `${GUEST}/locations/match`);
  await page.locator('#scene-desc').fill(SCENE);
  await page.getByRole('button', { name: 'Phân tích mô tả' }).click();
  await expect(page.locator('main [role="status"]').first()).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc15-03-extracting.png', { fullPage: true });
  release();
  await expect(page.locator('main').getByRole('alert')).toBeVisible();
  await expect(page.locator('#scene-desc')).toHaveValue(SCENE);
  await expect(page).toHaveScreenshot('loc-sc15-05-retry.png', { fullPage: true });
});

test('SC-15 fallback confirmation (X-10) and no understood attributes', async ({ page }) => {
  await page.route('**/api/locations/extract-scene', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, provider: 'rules', fallback: true } });
  });
  await open(page, expect, `${GUEST}/locations/match`);
  await page.locator('#scene-desc').fill(SCENE);
  await page.getByRole('button', { name: 'Phân tích mô tả' }).click();
  await expect(page.getByText('Bộ trích: luật')).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc15-06-fallback.png', { fullPage: true });

  // 07: the mock extractor always returns an era, so the empty answer is stubbed
  await page.unroute('**/api/locations/extract-scene');
  await page.route('**/api/locations/extract-scene', (route) => route.fulfill({ json: {
    provider: 'gemini', fallback: false, mapped_synonyms: [], rejected: [],
    attributes: { scene_types: [], era: null, time_of_day: [], crowd_scale: null, shoot_month: null }
  } }));
  await page.locator('#scene-desc').fill('xin chào các bạn thân mến');
  await page.getByRole('button', { name: 'Phân tích mô tả' }).click();
  await expect(page.getByRole('button', { name: 'Tìm địa điểm phù hợp' })).toBeDisabled();
  await expect(page).toHaveScreenshot('loc-sc15-07-no-attributes.png', { fullPage: true });
});

test('SC-16 detail, guest: no contact in the page source; photo error frame', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations/hoi-an`);
  await expect(page.locator('main figure').first()).toBeVisible();
  expect(await page.content()).not.toContain('+84 000 000 105');
  await expect(page.locator('main a[href="/login?next=%2Flocations%2Fhoi-an"]').first()).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc16-guest.png', { fullPage: true, mask: map(page) });
});

test('SC-16 detail, no approved photo yet and a long name', async ({ page }) => {
  await open(page, expect, `${GUEST}/locations/ca-mau-cape`);
  await expect(page.getByText('Chưa có ảnh đã duyệt.').first()).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc16-no-photo.png', { fullPage: true, mask: map(page) });
});

test('SC-16 detail, member sees the contact', async ({ page }) => {
  await open(page, expect, `${STAFF}/locations/hoi-an`);
  await expect(page.getByText('+84 000 000 105')).toBeVisible();
  await expect(page).toHaveScreenshot('loc-sc16-member.png', { fullPage: true, mask: map(page) });
});

test('SC-16 not found', async ({ page }) => {
  const res = await page.goto(`${GUEST}/locations/khong-co`);
  expect(res.status()).toBe(404);
  await expect(page.locator('main').getByText('Không tìm thấy địa điểm')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
  await expect(page).toHaveScreenshot('loc-sc16-not-found.png', { fullPage: true });
});
