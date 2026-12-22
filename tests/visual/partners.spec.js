// G-PART on Light v4 at the four widths (docs/design/groups/part.md): SC-19, SC-20, SC-23, /requests, SC-25, SC-21,
// SC-22, the partner invitation and project= on /locations, /partners and /requests. Offline data: SQLite + seed.
// Guest server 3100; member server 3103 (Lena Park, owner of The Last Ferry, project-helpers.js). The offline mock
// gives a user id only with the vfda_staff role, so the partner-only screens (SC-21, SC-22, the partner inbox) and the
// member form of SC-23 show the state that role reaches; their default states go to the Tester (build-log §3).
import { test, expect } from '@playwright/test';
import { useVietnamese, open } from './admin-helpers.js';
import { OWNER, LAST_FERRY } from './project-helpers.js';

const GUEST = 'http://localhost:3100';
const BEN_XUA = 'benxua';
const FERRY_TO_BEN_XUA = '0bf889da-e22c-5f2d-964f-50993f13e6c7';   // accepted, both NDA rows
const FERRY_TO_DO_NGANG = '25023992-0ef7-540f-ae2d-07cc3aeadfeb';  // withdrawn (end state)
const narrow = (info) => ['w360', 'w390'].includes(info.project.name);

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, GUEST);
  await useVietnamese(context, OWNER);
});

test('SC-19 directory for a guest: Verified with its month, explainer, filters behind a button below 768 px', async ({ page }, info) => {
  await open(page, expect, `${GUEST}/partners`);
  await expect(page.getByRole('heading', { level: 1, name: 'Đối tác dịch vụ Việt Nam' })).toBeVisible();
  await expect(page.getByText(/^✓ VFDA xác minh · \d{4}-\d{2}$/).first()).toBeVisible();
  await expect(page.locator('#verified-explainer')).toBeVisible();
  await expect(page).toHaveScreenshot('part-sc19-guest.png', { fullPage: true });
  if (narrow(info)) {
    await page.getByRole('button', { name: 'Hiện bộ lọc' }).click();
    await expect(page.getByRole('button', { name: 'Ẩn bộ lọc' })).toHaveAttribute('aria-expanded', 'true');
    await expect(page).toHaveScreenshot('part-sc19-filters-open.png', { fullPage: true });
  }
});

test('SC-19 empty: no match offers Clear filters; Not verified shows only with the switch off', async ({ page }) => {
  await open(page, expect, `${GUEST}/partners?q=zzzqqq`);
  await expect(page.getByRole('link', { name: 'Xoá bộ lọc' })).toHaveAttribute('href', '/partners');
  await expect(page).toHaveScreenshot('part-sc19-empty.png', { fullPage: true });
  await open(page, expect, `${GUEST}/partners?verified_only=false`);
  await expect(page.getByText('Chưa được xác minh').first()).toBeVisible();
});

test('SC-19 from a project: the workspace marks Partners and every link keeps project=', async ({ page }) => {
  await open(page, expect, `${OWNER}/partners?project=${LAST_FERRY}`);
  await expect(page.getByRole('navigation', { name: 'Mục của dự án' }).getByRole('link', { name: 'Đối tác' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'Bến Xưa Production Services' })).toHaveAttribute('href', `/partners/${BEN_XUA}?project=${LAST_FERRY}`);
  const send = page.getByRole('link', { name: 'Gửi yêu cầu' }).first();
  await expect(send).toHaveAttribute('href', new RegExp(`/request\\?project=${LAST_FERRY}$`));
  await expect(page).toHaveScreenshot('part-sc19-project.png', { fullPage: true });
});

test('SC-20 profile for a guest: layers 2 and 3 locked, sign-in comes back here', async ({ page }) => {
  await open(page, expect, `${GUEST}/partners/${BEN_XUA}`);
  const layers = page.getByRole('listitem').filter({ hasText: 'Lớp 3 · Sau khi chấp nhận và NDA' });
  await expect(layers).toContainText('đã khóa');
  await expect(page.getByRole('link', { name: 'Đăng nhập' }).last()).toHaveAttribute('href', `/login?next=${encodeURIComponent(`/partners/${BEN_XUA}`)}`);
  await expect(page.locator('#checked')).toBeVisible();
  await expect(page).toHaveScreenshot('part-sc20-guest.png', { fullPage: true });
});

test('SC-20 profile for the producer of an accepted request with both NDA: layer 3 open, in the workspace', async ({ page }) => {
  await open(page, expect, `${OWNER}/partners/${BEN_XUA}?project=${LAST_FERRY}`);
  await expect(page.getByRole('listitem').filter({ hasText: 'Lớp 3 · Sau khi chấp nhận và NDA' })).toContainText('đang xem');
  await expect(page.getByRole('heading', { name: 'Bảng giá, khách hàng cũ, liên hệ trực tiếp' })).toBeVisible();
  await expect(page).toHaveScreenshot('part-sc20-accepted.png', { fullPage: true });
});

test('SC-23: a guest signs in first and keeps project=; with no eligible project the form is an empty state', async ({ page }) => {
  await page.goto(`${GUEST}/partners/${BEN_XUA}/request?project=${LAST_FERRY}`);
  expect(new URL(page.url()).searchParams.get('next')).toBe(`/partners/${BEN_XUA}/request?project=${LAST_FERRY}`);
  await open(page, expect, `${OWNER}/partners/${BEN_XUA}/request?project=${LAST_FERRY}`);
  await expect(page.getByText('Mỗi yêu cầu gắn với một dự án')).toBeVisible();
  await expect(page).toHaveScreenshot('part-sc23-no-project.png', { fullPage: true });
});

test('/requests of a project: the SC-36 table in the workspace; sign-in keeps project=', async ({ page }) => {
  await page.goto(`${GUEST}/requests?project=${LAST_FERRY}`);
  expect(new URL(page.url()).searchParams.get('next')).toBe(`/requests?project=${LAST_FERRY}`);
  await open(page, expect, `${OWNER}/requests?project=${LAST_FERRY}`);
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Bến Xưa Production Services' })).toHaveAttribute('href', `/requests/${FERRY_TO_BEN_XUA}?project=${LAST_FERRY}`);
  await expect(page).toHaveScreenshot('part-requests-project.png', { fullPage: true });
});

test('SC-25 for the producer: five steps, read-only thread, workspace; an end state changes nothing', async ({ page }) => {
  await open(page, expect, `${OWNER}/requests/${FERRY_TO_BEN_XUA}`);
  await expect(page.getByRole('list', { name: 'Tiến trình yêu cầu' }).getByRole('listitem')).toHaveCount(5);
  await expect(page.getByRole('navigation', { name: 'Mục của dự án' }).getByRole('link', { name: 'Đối tác' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: /Sửa|Xoá/ })).toHaveCount(0);
  await expect(page).toHaveScreenshot('part-sc25-accepted.png', { fullPage: true });
  await open(page, expect, `${OWNER}/requests/${FERRY_TO_DO_NGANG}`);
  await expect(page.getByText('Yêu cầu đã kết thúc: Đã rút')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tiến trình yêu cầu' })).toHaveCount(0);
  await expect(page).toHaveScreenshot('part-sc25-withdrawn.png', { fullPage: true });
});

test('SC-21 and SC-22 for an account that is not a partner; unknown partner invitation', async ({ page }) => {
  await open(page, expect, `${OWNER}/partners/me`);
  await expect(page.getByRole('alert').filter({ hasText: 'Trang này dành cho tài khoản đối tác.' })).toBeVisible();
  await expect(page).toHaveScreenshot('part-sc21-not-partner.png', { fullPage: true });
  await open(page, expect, `${OWNER}/partners/me/verify`);
  await expect(page.getByRole('alert').filter({ hasText: 'Trang này dành cho tài khoản đối tác.' })).toBeVisible();
  await open(page, expect, `${GUEST}/invitations/partner/not-a-real-code`);
  await expect(page.getByText('Liên kết mời không hợp lệ.')).toBeVisible();
  await expect(page).toHaveScreenshot('part-invitation-unknown.png', { fullPage: true });
});

test('/locations from a project: the workspace marks Locations and the result links keep project=', async ({ page }) => {
  await open(page, expect, `${OWNER}/locations?project=${LAST_FERRY}`);
  await expect(page.getByRole('navigation', { name: 'Mục của dự án' }).getByRole('link', { name: 'Địa điểm' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1, name: 'Gợi ý địa điểm phù hợp' })).toBeVisible();
  await expect(page.locator(`a[href^="/locations/"][href$="?project=${LAST_FERRY}"]`).first()).toBeVisible();
  await expect(page).toHaveScreenshot('part-locations-project.png', { fullPage: true });
});
