// G-PUB screens on Light v4 at the four widths (docs/design/groups/G-PUB.md): SC-02, SC-03, SC-48, SC-30, SC-31,
// SC-42, SC-43 and /legal/nda. SC-01 is the landing.png image of ui-kit.spec.js.
// Offline data: SQLite + seed, LLM_PROVIDER=mock, so the content check runs in keyword mode. *See the result* (SC-02)
// and *Check content* (SC-03) write one row to the in-memory database of the test server, nothing else.
// Stubbed in the browser: the SC-03 Checking state (the answer is held back) and the SC-03 Error state (HTTP 500).
// The SC-42 signed-in record is served by the mock vfda_staff server (port 3101).
import { test, expect } from '@playwright/test';
import { STAFF, useVietnamese, open } from './admin-helpers.js';

const GUEST = 'http://localhost:3100';

// 26 words that meet the keyword rules of the seed (history, military, violence): the result has findings
const WITH_FINDINGS = 'Bộ phim kể về một người lính trong chiến tranh biên giới, có cảnh quay tại khu quân sự và cảnh bạo lực trên phố cùng nhiều chi tiết khác về lịch sử.';
// 29 words with no keyword of the seed: the result has no findings
const NO_FINDINGS = 'A quiet story about a family who runs a small noodle shop in an old town, cooking every morning and talking with neighbours about the weather and the market.';

test.beforeEach(async ({ context }) => {
  await useVietnamese(context, GUEST);
  await useVietnamese(context, STAFF);
});

async function answer(page, labels) {
  // a question folds into its answer once chosen, so click (check() would wait for the radio to stay checked)
  for (const name of labels) await page.getByRole('radio', { name, exact: true }).click();
}

test('SC-02 router, default', async ({ page }) => {
  await open(page, expect, `${GUEST}/start`);
  await expect(page.getByRole('button', { name: 'Xem kết quả' })).toBeDisabled();
  await expect(page).toHaveScreenshot('pub-sc02-default.png', { fullPage: true });
});

test('SC-02 router, results A, B and C; C keeps the legal caveat', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.clear());
  const cases = [['a', ['Có', 'Ngoài Việt Nam', 'Công ty nước ngoài']], ['b', ['Có', 'Tại Việt Nam', 'Công ty Việt Nam']], ['c', ['Không — chỉ thuê người hoặc dịch vụ']]];
  for (const [letter, labels] of cases) {
    await open(page, expect, `${GUEST}/start`);
    await answer(page, labels);
    await page.getByRole('button', { name: 'Xem kết quả' }).click();
    await expect(page.locator('main').getByText('Kết quả', { exact: true })).toBeVisible();
    if (letter === 'c') await expect(page.locator('main').getByRole('note')).toBeVisible();
    await expect(page).toHaveScreenshot(`pub-sc02-result-${letter}.png`, { fullPage: true });
  }
});

test('SC-02 router, no rule matches', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.clear());
  await open(page, expect, `${GUEST}/start`);
  await answer(page, ['Có', 'Cả hai', 'Công ty Việt Nam']);
  await page.getByRole('button', { name: 'Xem kết quả' }).click();
  await expect(page.getByRole('button', { name: /Phân khúc A/ })).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc02-no-match.png', { fullPage: true });
});

test('SC-03 pre-check, empty, ready and over limit', async ({ page }) => {
  await open(page, expect, `${GUEST}/pre-check`);
  const submit = page.getByRole('button', { name: 'Kiểm tra nội dung' });
  await expect(submit).toBeDisabled();
  await expect(page).toHaveScreenshot('pub-sc03-empty.png', { fullPage: true });
  await page.locator('#summary').fill(WITH_FINDINGS);
  await expect(submit).toBeEnabled();
  await expect(page).toHaveScreenshot('pub-sc03-ready.png', { fullPage: true });
  await page.locator('#summary').fill(Array.from({ length: 210 }, (_, i) => `word${i}`).join(' '));
  await expect(submit).toBeDisabled();
  await expect(page).toHaveScreenshot('pub-sc03-over-limit.png', { fullPage: true });
});

test('SC-03 pre-check, checking and error', async ({ page }) => {
  let release;
  await page.route('**/api/precheck', (route) => new Promise((done) => { release = () => done(route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"INTERNAL"}' })); }));
  await open(page, expect, `${GUEST}/pre-check`);
  await page.locator('#summary').fill(WITH_FINDINGS);
  await page.getByRole('button', { name: 'Kiểm tra nội dung' }).click();
  await expect(page.getByRole('button', { name: /Đang kiểm tra/ })).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc03-checking.png', { fullPage: true });
  release();
  await expect(page.locator('main').getByRole('alert')).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc03-error.png', { fullPage: true });
});

test('SC-48 result with findings (guest: save needs log-in, next= kept), then session expired', async ({ page, browser }) => {
  await open(page, expect, `${GUEST}/pre-check`);
  await page.locator('#summary').fill(WITH_FINDINGS);
  await page.getByRole('button', { name: 'Kiểm tra nội dung' }).click();
  await page.waitForURL(/\/pre-check\/r\//);
  await expect(page.locator('#finding-1')).toBeVisible();
  const url = page.url();
  const path = new URL(url).pathname;
  await expect(page.locator(`main a[href="/login?next=${encodeURIComponent(path)}"]`)).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc48-findings.png', { fullPage: true });

  // Session expired: the same result in a new browser that has no copy of the text
  const other = await browser.newContext({ viewport: page.viewportSize() });
  await useVietnamese(other, GUEST);
  const fresh = await other.newPage();
  await open(fresh, expect, url);
  await expect(fresh.locator('mark')).toHaveCount(0);
  await expect(fresh).toHaveScreenshot('pub-sc48-session-expired.png', { fullPage: true });
  await other.close();
});

test('SC-48 no findings, with the keyword-mode limit line', async ({ page }) => {
  await open(page, expect, `${GUEST}/pre-check`);
  await page.locator('#summary').fill(NO_FINDINGS);
  await page.getByRole('button', { name: 'Kiểm tra nội dung' }).click();
  await page.waitForURL(/\/pre-check\/r\//);
  await expect(page.getByRole('note').first()).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc48-no-findings.png', { fullPage: true });
});

test('SC-48 result not found', async ({ page }) => {
  await open(page, expect, `${GUEST}/pre-check/r/khong-co`);
  await expect(page.locator('main').getByRole('alert')).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc48-not-found.png', { fullPage: true });
});

test('SC-30 requirements library, default and a filter kept in the URL', async ({ page }) => {
  await open(page, expect, `${GUEST}/requirements`);
  await expect(page.getByRole('button', { name: 'Tất cả chủ đề' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveScreenshot('pub-sc30-default.png', { fullPage: true });
  await open(page, expect, `${GUEST}/requirements?segment=C`);
  await expect(page.getByRole('button', { name: /^C ·/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveScreenshot('pub-sc30-segment-c.png', { fullPage: true });
});

test('SC-31 requirement detail, default and not found', async ({ page }) => {
  await open(page, expect, `${GUEST}/requirements`);
  const first = page.locator('main ul li h2 a').first();
  const href = await first.getAttribute('href');
  await open(page, expect, `${GUEST}${href}`);
  await expect(page.getByRole('navigation', { name: 'Thư viện quy định' })).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc31-default.png', { fullPage: true });
  await open(page, expect, `${GUEST}/requirements/khong-co`);
  await expect(page).toHaveScreenshot('pub-sc31-not-found.png', { fullPage: true });
});

test('SC-42 privacy: guest, version unavailable, signed in', async ({ page }) => {
  await open(page, expect, `${GUEST}/privacy`);
  await expect(page.locator('main').getByRole('group', { name: 'Ngôn ngữ' })).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc42-guest.png', { fullPage: true });
  await open(page, expect, `${GUEST}/privacy?version=0.0`);
  await expect(page.locator('main').getByRole('alert')).toBeVisible();
  await expect(page).toHaveScreenshot('pub-sc42-version-unavailable.png', { fullPage: true });
  await open(page, expect, `${STAFF}/privacy`);
  await expect(page).toHaveScreenshot('pub-sc42-signed-in.png', { fullPage: true });
});

test('SC-43 terms, guest', async ({ page }) => {
  await open(page, expect, `${GUEST}/terms`);
  await expect(page).toHaveScreenshot('pub-sc43-guest.png', { fullPage: true });
});

test('/legal/nda follows SC-42 (X-07)', async ({ page }) => {
  await open(page, expect, `${GUEST}/legal/nda`);
  await expect(page.getByRole('note')).toBeVisible();
  await expect(page).toHaveScreenshot('pub-nda.png', { fullPage: true });
});
