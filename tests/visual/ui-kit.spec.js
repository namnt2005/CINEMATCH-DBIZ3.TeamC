// Visual and keyboard checks of the UI foundation (docs/design/integration-plan.md §5.2, §5.3).
// Each test runs once per project of playwright.config.mjs: w360, w390, w768, w1440.
import { test, expect } from '@playwright/test';

const MOBILE = (testInfo) => testInfo.project.use.viewport.width < 768;

// Scrolls through the page so lazy images load before a full-page capture
async function loadLazyImages(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');
}

test.beforeEach(async ({ context }) => {
  // Vietnamese first (the default language); the language test switches to English itself
  await context.addCookies([{ name: 'locale', value: 'vi', url: 'http://localhost:3100' }]);
});

test('UI kit page /dev/ui shows every component', async ({ page }) => {
  const response = await page.goto('/dev/ui');
  expect(response?.status(), '/dev/ui answers outside production').toBe(200);
  await page.waitForLoadState('networkidle');
  await loadLazyImages(page);
  await expect(page).toHaveScreenshot('dev-ui.png', { fullPage: true });
});

test('landing page /', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await loadLazyImages(page);
  await expect(page).toHaveScreenshot('landing.png', { fullPage: true });
});

test('site header and footer', async ({ page }) => {
  await page.goto('/privacy');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('body > header').first()).toHaveScreenshot('header.png');
  await expect(page.locator('body > footer').first()).toHaveScreenshot('footer.png');
});

test('content frame is at most 1200 px wide with 16 px side padding', async ({ page }, testInfo) => {
  await page.goto('/privacy');
  const box = await page.locator('[data-frame="header"]').first().boundingBox();
  const width = testInfo.project.use.viewport.width;
  expect(box, 'the header has a content frame').not.toBeNull();
  expect(box.width).toBeLessThanOrEqual(1200);
  if (width <= 1232) expect(Math.round(box.x)).toBe(0);
  const padding = await page.locator('[data-frame="header"]').first().evaluate((el) => getComputedStyle(el).paddingLeft);
  expect(padding).toBe('16px');
});

test('switching VI/EN keeps the page being viewed', async ({ page }, testInfo) => {
  await page.goto('/privacy');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  if (MOBILE(testInfo)) await page.locator('header button[aria-expanded]').first().click();
  await page.getByRole('button', { name: 'EN', exact: true }).first().click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(new URL(page.url()).pathname).toBe('/privacy');
});

test('below 768 px the menu folds and works with the keyboard', async ({ page }, testInfo) => {
  test.skip(!MOBILE(testInfo), 'compact menu only below 768 px');
  await page.goto('/privacy');
  const toggle = page.locator('header button[aria-expanded]').first();
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const panelId = await toggle.getAttribute('aria-controls');
  const panel = page.locator(`[id="${panelId}"]`);
  await expect(panel).toBeHidden();

  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  await expect(page).toHaveScreenshot('menu-open.png');

  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();

  await page.keyboard.press(' ');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press(' ');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('from 768 px the navigation is shown without a menu button', async ({ page }, testInfo) => {
  test.skip(MOBILE(testInfo), 'full navigation from 768 px');
  await page.goto('/privacy');
  await expect(page.locator('header button[aria-expanded]').first()).toBeHidden();
  await expect(page.locator('header nav a[href="/locations/match"]').first()).toBeVisible();
});
