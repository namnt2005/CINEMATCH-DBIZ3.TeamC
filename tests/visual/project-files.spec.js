// G-PROJ cluster 2 on Light v4 at the four widths (docs/design/groups/proj.md): the project content check (SC-48
// pattern), SC-27 dossier, SC-26 document kit, SC-28 bilingual draft editor, SC-29 countdown. Offline data: SQLite +
// seed, served by the member servers of project-helpers.js (owner Lena Park on 3103, view member Daniel Okafor on 3104).
// Date-dependent parts are masked: the dossier check time (now), and on SC-29 the recommended-date card and the
// milestone axis (days left and passed/next states change with today's date).
// Stubbed in the browser, so nothing is written: the SC-26 upload (upload-url answers, the signed PUT fails) and the
// SC-28 paragraph save (first 500, then 200).
import { test, expect } from '@playwright/test';
import { useVietnamese, open } from './admin-helpers.js';
import { OWNER, READER, LAST_FERRY, MONSOON, RICE_AND_SALT } from './project-helpers.js';

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, OWNER);
  await useVietnamese(context, READER);
});

test('Project content check: saved findings for the owner, view only for a view member', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/content`);
  await expect(page.getByRole('navigation', { name: 'Mục của dự án' }).getByRole('link', { name: 'Kiểm tra nội dung' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText(/Bộ quy tắc .* · \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
  await expect(page).toHaveScreenshot('proj-content-default.png', { fullPage: true });

  await open(page, expect, `${READER}/projects/${RICE_AND_SALT}/content`);
  await expect(page.getByRole('button', { name: 'Đánh dấu đã xem xét' })).toHaveCount(0);
  await expect(page).toHaveScreenshot('proj-content-viewer.png', { fullPage: true });
});

test('SC-27 dossier: four components a–d, verdict as status, segment C notice', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/dossier`);
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(5);
  await expect(page.getByRole('status').filter({ hasText: 'Chưa sẵn sàng để nộp' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Xem lịch đếm ngược của dự án' })).toHaveAttribute('href', `/projects/${LAST_FERRY}/timeline`);
  await expect(page).toHaveScreenshot('proj-sc27-default.png', { fullPage: true, mask: [page.getByText(/kiểm tra lúc/)] });

  await open(page, expect, `${OWNER}/projects/${MONSOON}/dossier`);
  await expect(page.getByText('Dự án phân khúc C không cần giấy phép quay phim theo Điều 13.')).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc27-segment-c.png', { fullPage: true });
});

test('SC-26 document kit: default, read-only segment view, upload stopped when the signed PUT fails', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/documents`);
  await expect(page.getByRole('heading', { name: 'Bắt buộc theo luật' })).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc26-default.png', { fullPage: true });

  await page.getByRole('group', { name: 'Xem danh sách của phân khúc' }).getByRole('button', { name: 'B' }).click();
  await expect(page).toHaveURL(/segment=B/);
  await expect(page.getByText('Đang xem danh sách của phân khúc B — dự án của bạn thuộc phân khúc A.')).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc26-segment-b.png', { fullPage: true });

  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/documents`);
  let recorded = 0;
  await page.route(`**/api/projects/${LAST_FERRY}/documents/upload-url`, (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ upload_url: `${OWNER}/__stub-signed-put`, path: `${LAST_FERRY}/stub.pdf` })
  }));
  await page.route('**/__stub-signed-put', (route) => route.fulfill({ status: 500, body: '' }));
  await page.route(`**/api/projects/${LAST_FERRY}/documents`, (route) => { recorded += 1; return route.fulfill({ status: 201, contentType: 'application/json', body: '{}' }); });
  await page.locator('input[type="file"]').setInputFiles({ name: 'van-ban-cam-ket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 stub') });
  await page.getByLabel('Tệp này là giấy tờ nào?').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Xác nhận và tải lên' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa tải lên xong — hãy thử lại' })).toBeVisible();
  expect(recorded).toBe(0);
  await expect(page).toHaveScreenshot('proj-sc26-upload-failed.png', { fullPage: true });
});

test('SC-28 bilingual editor: default, failed save keeps the text and retries that paragraph, empty intake', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/bilingual/A13_SCRIPT_VI`);
  await expect(page.getByRole('button', { name: 'Xác nhận cả tài liệu' })).toHaveCount(0);
  await expect(page).toHaveScreenshot('proj-sc28-default.png', { fullPage: true });

  let fail = true;
  await page.route('**/drafts/A13_SCRIPT_VI/paragraphs/7', (route) => (route.request().method() === 'PATCH'
    ? route.fulfill({ status: fail ? 500 : 200, contentType: 'application/json', body: fail ? '{"error":"INTERNAL"}' : '{}' })
    : route.continue()));
  const field = page.getByLabel('Bản tiếng Việt 7');
  await field.fill('Họ cùng nhau nâng con đò lên và sửa nó suốt mùa mưa.');
  const failed = page.getByRole('alert').filter({ hasText: 'Chưa lưu được — văn bản của bạn vẫn còn trên màn hình' });
  await expect(failed).toBeVisible({ timeout: 10_000 });
  await expect(field).toHaveValue('Họ cùng nhau nâng con đò lên và sửa nó suốt mùa mưa.');
  await expect(page).toHaveScreenshot('proj-sc28-save-error.png', { fullPage: true });
  fail = false;
  await page.getByRole('button', { name: 'Lưu lại đoạn này' }).click();
  await expect(failed).toBeHidden();
  await expect(page.getByText('Đã lưu', { exact: true })).toBeVisible();

  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/bilingual/FOREIGN_CREW_LIST`);
  await expect(page.getByRole('heading', { name: 'Tải kịch bản tiếng Anh lên để bắt đầu' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo bản nháp tiếng Việt' })).toBeDisabled();
  await expect(page).toHaveScreenshot('proj-sc28-empty.png', { fullPage: true });
});

test('SC-29 countdown: shoot date, buffer, recommended date, milestones; segment C', async ({ page }) => {
  await open(page, expect, `${OWNER}/projects/${LAST_FERRY}/timeline`);
  const card = page.getByRole('region', { name: 'Hạn nộp khuyến nghị (có dự phòng)' });
  await expect(card).toBeVisible();
  const axis = page.getByRole('list', { name: 'Các mốc' });
  await expect(axis.getByRole('listitem')).toHaveCount(4);
  await page.getByText('Xem dạng bảng').click();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc29-default.png', { fullPage: true, mask: [card, axis, page.getByRole('table')] });

  await open(page, expect, `${OWNER}/projects/${MONSOON}/timeline`);
  await expect(page.getByText('Dự án phân khúc C không cần giấy phép quay theo Điều 13 — không có đếm ngược.')).toBeVisible();
  await expect(page).toHaveScreenshot('proj-sc29-segment-c.png', { fullPage: true });
});
