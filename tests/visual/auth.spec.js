// G-AUTH screens SC-04 to SC-09 on Light v4 at the four widths (docs/design/groups/G-AUTH.md).
// Offline data: SQLite + seed, no Supabase, so sign-up, log-in and reset answer with their real offline
// responses (AUTH_UNAVAILABLE, the expired-link panel). The one exception is the SC-05 Error state: the
// sign-in answer is stubbed in the browser to INVALID_CREDENTIALS to check that a wrong password and an
// unknown e-mail get one shared message. SC-09 is served by the mock vfda_staff server (port 3101).
// Nothing here writes data.
import { test, expect } from '@playwright/test';
import { STAFF, useVietnamese, open } from './admin-helpers.js';

const GUEST = 'http://localhost:3100';

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, GUEST);
  await useVietnamese(context, STAFF);
});

test('SC-04 sign up, default; the tabs keep next=', async ({ page }) => {
  await open(page, expect, `${GUEST}/signup?next=%2Fprojects`);
  const tabs = page.getByRole('navigation', { name: 'Đăng ký hoặc đăng nhập' });
  await expect(tabs.getByRole('link', { name: 'Đăng nhập', exact: true })).toHaveAttribute('href', '/login?next=%2Fprojects');
  await expect(page.locator('input[name="full_name"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo tài khoản' })).toBeDisabled();
  await expect(page).toHaveScreenshot('auth-sc04-default.png', { fullPage: true });
});

test('SC-04 sign up, validation', async ({ page }) => {
  await open(page, expect, `${GUEST}/signup`);
  await page.locator('input[name="full_name"]').focus();
  await page.locator('input[name="email"]').fill('ten@');
  await page.locator('input[name="password"]').fill('ngan');
  await page.locator('input[name="org_name"]').focus();
  await expect(page.locator('#email-error')).toBeVisible();
  await expect(page.locator('#full_name-error')).toBeVisible();
  await expect(page).toHaveScreenshot('auth-sc04-validation.png', { fullPage: true });
});

test('SC-05 log in, default and e-mail format error', async ({ page }) => {
  await open(page, expect, `${GUEST}/login?next=%2Fnotifications`);
  const tabs = page.getByRole('navigation', { name: 'Đăng ký hoặc đăng nhập' });
  await expect(tabs.getByRole('link', { name: 'Tạo tài khoản', exact: true })).toHaveAttribute('href', '/signup?next=%2Fnotifications');
  await expect(page).toHaveScreenshot('auth-sc05-default.png', { fullPage: true });
  await page.locator('input[name="email"]').fill('ten@cong-ty');
  await page.locator('input[name="password"]').focus();
  await expect(page.locator('#login-email-error')).toBeVisible();
  await expect(page).toHaveScreenshot('auth-sc05-email-error.png', { fullPage: true });
});

test('SC-05 log in, error is one shared message', async ({ page }) => {
  await page.route('**/api/auth/sign-in', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"INVALID_CREDENTIALS"}' }));
  await open(page, expect, `${GUEST}/login`);
  await page.locator('input[name="email"]').fill('khong-co@example.com');
  await page.locator('input[name="password"]').fill('mat-khau-sai-1');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).last().click();
  await expect(page.getByRole('alert').filter({ hasText: 'Email hoặc mật khẩu không đúng.' })).toBeVisible();
  await expect(page.locator('input[name="password"]')).toHaveValue('');
  await expect(page).toHaveScreenshot('auth-sc05-error.png', { fullPage: true });
});

test('SC-05 log in, verification link expired', async ({ page }) => {
  await open(page, expect, `${GUEST}/login?error=link_expired`);
  await expect(page.getByText('Liên kết đã hết hạn')).toBeVisible();
  await expect(page).toHaveScreenshot('auth-sc05-link-expired.png', { fullPage: true });
});

test('SC-06 forgot password, default and retry', async ({ page }) => {
  await open(page, expect, `${GUEST}/forgot-password`);
  await expect(page).toHaveScreenshot('auth-sc06-default.png', { fullPage: true });
  await page.locator('input[name="email"]').fill('ten@example.com');
  await page.getByRole('button', { name: 'Gửi liên kết đặt lại' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa gửi được email' })).toBeVisible();
  await expect(page).toHaveScreenshot('auth-sc06-retry.png', { fullPage: true });
});

test('SC-07 reset password, link expired (no recovery session offline)', async ({ page }) => {
  await open(page, expect, `${GUEST}/reset-password`);
  await expect(page.getByRole('link', { name: 'Gửi liên kết mới' })).toHaveAttribute('href', '/forgot-password');
  await expect(page).toHaveScreenshot('auth-sc07-expired.png', { fullPage: true });
});

test('SC-08 my account, offline notice', async ({ page }) => {
  await open(page, expect, `${GUEST}/account`);
  await expect(page).toHaveScreenshot('auth-sc08-offline.png', { fullPage: true });
});

test('SC-09 notifications, all and unread', async ({ page }) => {
  await open(page, expect, `${STAFF}/notifications`);
  await expect(page.locator('#main-content h1')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Chưa đọc' })).toHaveAttribute('href', '/notifications?filter=unread');
  await expect(page).toHaveScreenshot('auth-sc09-all.png', { fullPage: true });
  await open(page, expect, `${STAFF}/notifications?filter=unread`);
  await expect(page.getByRole('link', { name: 'Chưa đọc' })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveScreenshot('auth-sc09-unread.png', { fullPage: true });
});

test('G-AUTH focus is visible on the first field', async ({ page }) => {
  await open(page, expect, `${GUEST}/login`);
  await page.locator('input[name="email"]').focus();
  const outline = await page.locator('input[name="email"]').evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).toBe('solid');
});
