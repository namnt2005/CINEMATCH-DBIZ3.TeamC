// G-ADMIN on Light v4 at the four widths (docs/design/groups/admin.md): SC-35 locations, SC-36 verification queue,
// SC-37 legal rule base (admin, read-only), /admin/notices and /admin/partners/invite, all in ui/workspace-shell with the
// shared admin menu (X-06). Served by the mock vfda_staff (3101) and admin (3102) dev servers. Nothing here writes data:
// the dialogs are opened and cancelled. There is no vfda_legal mock server, so SC-37 as the Legal Board is the Tester's.
import { test, expect } from '@playwright/test';
import { STAFF, ADMIN, useVietnamese, open } from './admin-helpers.js';

const menu = (page) => page.getByRole('navigation', { name: 'Menu quản trị' });

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, STAFF);
  await useVietnamese(context, ADMIN);
});

test('SC-35 locations: the table in the workspace; Publish disabled with its reason; Unpublish asks in a dialog', async ({ page }) => {
  await open(page, expect, `${STAFF}/admin/locations`);
  await expect(menu(page).getByRole('link', { name: /^Địa điểm quay/ })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page).toHaveScreenshot('admin-sc35-default.png', { fullPage: true });

  await page.getByRole('button', { name: /^Chờ liên hệ/ }).click();
  await expect(page.getByRole('button', { name: /^Chờ liên hệ/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('row', { name: /Mũi Né Sand Dunes/ }).getByRole('button', { name: 'Sửa' }).first().click();
  await expect(page.locator('#editor-title')).toHaveText('Mũi Né Sand Dunes');
  const publish = page.getByRole('button', { name: 'Đăng', exact: true });
  await expect(publish).toBeDisabled();
  await expect(publish).toHaveAttribute('aria-describedby', 'publish-reason');
  await expect(page.locator('#publish-reason')).not.toBeEmpty();
  await expect(page).toHaveScreenshot('admin-sc35-editor-blocked.png', { fullPage: true });

  await page.getByRole('button', { name: /^Chờ liên hệ/ }).click();
  // Wait for the published list before clicking Unpublish, or the click can land on the previous list and the page
  // behind the dialog changes; then start from the top so the scroll position is the same each run (flaky at 390 px;
  // fix approved by Nam Tran 23/12/2026).
  await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/admin/locations?') && r.url().includes('status=published')
      && r.request().method() === 'GET'),
    page.getByRole('button', { name: /^Đã đăng/ }).first().click()
  ]);
  await expect(page.getByRole('button', { name: /^Đã đăng/ }).first()).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('table').getByRole('button', { name: 'Gỡ đăng' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('textbox')).toBeVisible();
  await expect(page).toHaveScreenshot('admin-sc35-unpublish-dialog.png');
  await dialog.getByRole('button', { name: 'Huỷ' }).click();
  await expect(dialog).toBeHidden();
});

test('SC-36 verification queue: status tabs with counts, the table and the detail panel', async ({ page }) => {
  await open(page, expect, `${STAFF}/admin/verification`);
  await expect(menu(page).getByRole('link', { name: /^Xác minh đối tác/ })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tab', { name: /^Đang chờ/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveScreenshot('admin-sc36-default.png', { fullPage: true });
});

test('SC-37 for admin: read-only notice and no write control; staff get the not-authorised panel', async ({ page }) => {
  await open(page, expect, `${ADMIN}/admin/legal-rules`);
  await expect(page.getByText('Bạn đang xem với vai trò quản trị: chỉ Ban Pháp chế VFDA được tạo, ký hoặc gỡ quy định.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Quy tắc mới/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Gỡ', exact: true })).toHaveCount(0);
  await expect(page).toHaveScreenshot('admin-sc37-admin-readonly.png', { fullPage: true });
  await open(page, expect, `${STAFF}/admin/legal-rules`);
  await expect(page.getByText('Trang này chỉ dành cho Ban Pháp chế VFDA và quản trị viên.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Đăng nhập/ })).toHaveAttribute('href', '/login?next=%2Fadmin%2Flegal-rules');
  await expect(page).toHaveScreenshot('admin-sc37-not-authorised.png', { fullPage: true });
});

test('/admin/notices: review tabs in the workspace', async ({ page }) => {
  await open(page, expect, `${STAFF}/admin/notices`);
  await expect(menu(page).getByRole('link', { name: /^Thông báo địa phương/ })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tab', { name: 'Chờ duyệt' })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveScreenshot('admin-notices-default.png', { fullPage: true });
});

test('/admin/partners/invite: existing or new organisation, invitations table', async ({ page }) => {
  await open(page, expect, `${STAFF}/admin/partners/invite`);
  await expect(menu(page).getByRole('link', { name: /^Mời đối tác/ })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveScreenshot('admin-invite-default.png', { fullPage: true });
  await page.getByRole('radio', { name: 'Tổ chức mới' }).check();
  await expect(page.getByRole('textbox', { name: /Tên tổ chức/ })).toBeVisible();
  await expect(page).toHaveScreenshot('admin-invite-new-org.png', { fullPage: true });
});
