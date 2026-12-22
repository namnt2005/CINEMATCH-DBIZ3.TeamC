// G-PROJ cluster 1 on Light v4 at the four widths (docs/design/groups/proj.md): the project workspace (X-05), SC-10,
// SC-11, SC-12, SC-13. Offline data: SQLite + seed. The pages are served by the two member servers of
// project-helpers.js (owner Lena Park on 3103, view member Daniel Okafor on 3104); their header is the staff header.
// Day counts depend on today's date (todayInVietnam on the server), so the lines that show them are masked.
// Stubbed in the browser: SC-11 create failure (HTTP 500). Nothing here writes data: the archive dialog is
// cancelled and the stubbed POST never reaches the server.
import { test, expect } from '@playwright/test';
import { useVietnamese, open } from './admin-helpers.js';
import { OWNER, READER, LAST_FERRY, MONSOON, RICE_AND_SALT } from './project-helpers.js';

// Lines that count days from today: shoot date lines, the deadline strip
const dated = (page) => [page.getByText(/còn \d+ ngày|đã qua|ngày trước/)];

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, OWNER);
  await useVietnamese(context, READER);
});

test('Project navigation keeps the X-05 order and project= on Locations, Partners and Consultation', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}`);
  const nav = page.getByRole('navigation', { name: 'Mục của dự án' });
  const links = nav.getByRole('link');
  await expect(links).toHaveText(['Tổng quan', 'Kiểm tra nội dung', 'Hồ sơ', 'Bộ giấy tờ', 'Bản song ngữ', 'Hạn nộp', 'Địa điểm', 'Đối tác', 'Tỉnh', 'Tư vấn VFDA', 'Cài đặt']);
  await expect(nav.getByRole('link', { name: 'Địa điểm' })).toHaveAttribute('href', `/locations?project=${LAST_FERRY}`);
  await expect(nav.getByRole('link', { name: 'Đối tác' })).toHaveAttribute('href', `/partners?project=${LAST_FERRY}`);
  await expect(nav.getByRole('link', { name: 'Tư vấn VFDA' })).toHaveAttribute('href', `/consult?project=${LAST_FERRY}`);
  await expect(nav.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page');
});

test('SC-10 my projects, preparing and draft tabs', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects`);
  await expect(page.getByRole('tab', { name: /Đang chuẩn bị/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveScreenshot('proj-sc10-default.png', { fullPage: true, mask: dated(page) });
  await page.getByRole('tab', { name: /Nháp/ }).click();
  await expect(page.getByText('Monsoon Signal')).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc10-draft.png', { fullPage: true, mask: dated(page) });
});

test('SC-11 create project panel, discard dialog and create failure', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects?new=1`);
  const panel = page.getByRole('region', { name: 'Tạo dự án mới' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Tạo dự án' })).toBeDisabled();
  await expect(page).toHaveScreenshot('proj-sc11-panel.png', { fullPage: true, mask: dated(page) });

  await panel.getByLabel('Tên dự án').fill('Night Market Song');
  await panel.getByRole('button', { name: 'Đóng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bỏ những gì bạn đã nhập?' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc11-discard.png', { mask: dated(page) });
  await dialog.getByRole('button', { name: 'Tiếp tục nhập' }).click();
  await expect(dialog).toBeHidden();

  await page.route('**/api/projects', (route) => (route.request().method() === 'POST'
    ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"INTERNAL"}' })
    : route.continue()));
  await panel.getByLabel('Định dạng').selectOption('feature');
  await panel.getByLabel('Luồng').selectOption('A');
  await panel.getByRole('button', { name: 'Tạo dự án' }).click();
  await expect(panel.getByRole('alert')).toContainText('Thông tin bạn nhập vẫn được giữ');
  await expect(panel.getByLabel('Tên dự án')).toHaveValue('Night Market Song');
  await expect(page).toHaveScreenshot('proj-sc11-failed.png', { fullPage: true, mask: dated(page) });
});

test('SC-12 dashboard, segment A with the deadline strip; segment C draft without a dossier gauge', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}`);
  await expect(page.getByRole('meter', { name: 'Mức sẵn sàng chung' })).toBeVisible();
  await expect(page.getByRole('meter', { name: 'Hậu cần' })).toHaveAttribute('aria-valuetext', '—');
  await expect(page).toHaveScreenshot('proj-sc12-default.png', { fullPage: true, mask: dated(page) });

  await open(page, expect, `${OWNER}/projects/${MONSOON}`);
  await expect(page.getByRole('meter', { name: 'Hồ sơ và giấy phép' })).toHaveCount(0);
  await expect(page).toHaveScreenshot('proj-sc12-segment-c.png', { fullPage: true, mask: dated(page) });
});

test('SC-13 settings, owner with the archive dialog; view member read-only', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/settings`);
  await expect(page.getByRole('button', { name: 'Gửi lời mời' })).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc13-owner.png', { fullPage: true });
  await page.getByRole('button', { name: 'Lưu trữ dự án…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Lưu trữ dự án' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc13-archive-dialog.png');
  await dialog.getByRole('button', { name: 'Huỷ' }).click();
  await expect(dialog).toBeHidden();

  await open(page, expect, `${READER}/projects/${RICE_AND_SALT}/settings`);
  await expect(page.getByText('Bạn chỉ có quyền xem dự án này.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gửi lời mời' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lưu trữ dự án…' })).toHaveCount(0);
  await expect(page).toHaveScreenshot('proj-sc13-viewer.png', { fullPage: true });
});
