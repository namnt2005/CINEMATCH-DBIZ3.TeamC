// Shared by the M10 back-office captures (admin-*.spec.js): the mock-role dev servers started by
// playwright.config.mjs and the steps every capture takes before a screenshot.
export const STAFF_PORT = 3101;
export const ADMIN_PORT = 3102;
export const STAFF = `http://localhost:${STAFF_PORT}`;
export const ADMIN = `http://localhost:${ADMIN_PORT}`;

/** Vietnamese first (the default language), on the server the test will open. */
export async function useVietnamese(context, base) {
  await context.addCookies([{ name: 'locale', value: 'vi', url: base }]);
}

/** Opens a page, waits for the network to settle and checks that nothing is wider than the viewport (360 px rule). */
export async function open(page, expect, url) {
  const response = await page.goto(url);
  expect(response?.status(), `${url} answers 200`).toBe(200);
  await page.waitForLoadState('networkidle');
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth
  }));
  expect(scroll, `${url} has no horizontal overflow`).toBeLessThanOrEqual(client);
}
