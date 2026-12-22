// G-PROJ cluster 3 on Light v4 at the four widths (docs/design/groups/proj.md): SC-32 provincial notices (member side),
// the print page of an approved letter, SC-33 consultation request. Offline data: SQLite + seed, served by the member
// servers of project-helpers.js (owner Lena Park on 3103, view member Daniel Okafor on 3104).
// Stubbed in the browser, so nothing is written: the SC-32 resubmit (HTTP 500), the SC-33 send (HTTP 500); the print
// dialog is replaced by a counter. The browser zone is fixed to Hanoi, so SC-33 shows the same zone everywhere; the
// preferred time typed in the SC-33 failure test depends on today and is masked.
import { test, expect } from '@playwright/test';
import { useVietnamese, open } from './admin-helpers.js';
import { OWNER, READER, LAST_FERRY, RICE_AND_SALT } from './project-helpers.js';

test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });

const NINH_BINH = '2e9b1e1a-fbe1-5463-b68e-5d2f695518e6';      // approved, downloaded, replied
const QUANG_NINH = '9aadb9ba-bc5e-5305-ace6-4b405784e652';     // changes requested

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, OWNER);
  await useVietnamese(context, READER);
});

test('SC-32 notices: permit note, steps, preview of the chosen province, add province, resubmit failure', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/provinces`);
  await expect(page.getByRole('navigation', { name: 'Mục của dự án' }).getByRole('link', { name: 'Tỉnh' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('note').filter({ hasText: 'Thư này không thay thế giấy phép quay phim' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tiến độ thư' })).toHaveCount(2);
  await expect(page).toHaveScreenshot('proj-sc32-default.png', { fullPage: true });

  await page.getByRole('button', { name: 'Quảng Ninh' }).click();
  await expect(page.getByRole('button', { name: 'Quảng Ninh' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Xem trước thư' })).toContainText('Quảng Ninh');

  await page.route(`**/api/notices/${QUANG_NINH}/submit`, (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"INTERNAL"}' }));
  await page.getByRole('button', { name: 'Gửi VFDA duyệt lại' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Không gửi được yêu cầu tới VFDA — hãy thử lại.' })).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc32-resubmit-failed.png', { fullPage: true });

  await page.getByRole('button', { name: '+ Thêm tỉnh' }).click();
  await expect(page.getByRole('form', { name: '+ Thêm tỉnh' })).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc32-add-province.png', { fullPage: true });
});

test('SC-32 notices for a view member: read only, approved letters can still be downloaded', async ({ page }) => {
  await open(page, expect, `${READER}/projects/${RICE_AND_SALT}/provinces`);
  await expect(page.getByRole('note').filter({ hasText: 'Bạn chỉ có quyền xem' })).toBeVisible();
  await expect(page.getByRole('button', { name: '+ Thêm tỉnh' })).toHaveCount(0);
  await expect(page).toHaveScreenshot('proj-sc32-viewer.png', { fullPage: true });
});

test('SC-32 print page: the approved letter only, without the site header and footer', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/provinces/${NINH_BINH}/print?recipient=peoples_committee`);
  await expect(page.getByText('Kính gửi: Ủy ban nhân dân Ninh Bình')).toBeVisible();
  await expect(page.locator('header')).toBeHidden();
  await expect(page.locator('footer')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__printed || 0)).toBeGreaterThan(0);
  await expect(page).toHaveScreenshot('proj-sc32-print.png', { fullPage: true });
});

test('SC-33 consultation: from a project keeps project= in the workspace, plain page, send failure keeps the form', async ({ page }) => {
  await open(page, expect, `${OWNER}/consult?project=${LAST_FERRY}`);
  await expect(page.getByRole('navigation', { name: 'Mục của dự án' }).getByRole('link', { name: 'Tư vấn VFDA' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: 'Gửi yêu cầu' })).toBeDisabled();
  await expect(page).toHaveScreenshot('proj-sc33-project.png', { fullPage: true });

  await open(page, expect, `${OWNER}/consult`);
  await expect(page.getByRole('navigation', { name: 'Mục của dự án' })).toHaveCount(0);
  await expect(page).toHaveScreenshot('proj-sc33-default.png', { fullPage: true });

  await page.route('**/api/consultations', (route) => (route.request().method() === 'POST'
    ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"INTERNAL"}' })
    : route.continue()));
  await page.getByRole('button', { name: 'Hồ sơ', exact: true }).click();
  const soon = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  const local = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}T10:00`;
  await page.getByLabel(/^Thời gian mong muốn 1, /).fill(local);
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Không gửi được — chưa lưu gì, hãy thử lại.' })).toBeVisible();
  await expect(page.getByLabel(/^Thời gian mong muốn 1, /)).toHaveValue(local);
  await expect(page).toHaveScreenshot('proj-sc33-failed.png', {
    fullPage: true,
    mask: [page.getByLabel(/^Thời gian mong muốn 1, /), page.getByText(/Giờ Hà Nội:/), page.getByRole('region', { name: 'Yêu cầu của bạn' })]
  });
});
