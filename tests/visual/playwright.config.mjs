// npm run test:visual — screenshots of the UI kit (/dev/ui) and the landing page at the four widths of the
// handoff (360, 390, 768, 1440), plus keyboard checks of the header (docs/design/integration-plan.md §5.3).
// Outside `npm test`: it needs a browser (`npx playwright install chromium`) and starts `next dev` on port 3100.
// Data: SQLite + seed (no Supabase URL), LLM_PROVIDER=mock, visitor = guest. Output goes to .next/visual so a
// running `npm run dev` is left alone. Reference images live in tests/visual/__screenshots__/.
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const PORT = 3100;
const widths = [
  { name: 'w360', width: 360, height: 780 },
  { name: 'w390', width: 390, height: 844 },
  { name: 'w768', width: 768, height: 1024 },
  { name: 'w1440', width: 1440, height: 900 }
];

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.js$/,
  outputDir: '../../.next/visual-results',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}-{projectName}{ext}',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'vi-VN',
    colorScheme: 'light',
    trace: 'off'
  },
  projects: widths.map(({ name, width, height }) => ({
    name,
    use: { ...devices['Desktop Chrome'], viewport: { width, height }, deviceScaleFactor: 1, isMobile: false, hasTouch: false }
  })),
  webServer: {
    command: `npx next dev -p ${PORT}`,
    cwd: ROOT,
    url: `http://localhost:${PORT}/`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'development',
      NEXT_DIST_DIR: '.next/visual',
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_SUPABASE_URL: '',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
      SUPABASE_SECRET_KEY: '',
      LLM_PROVIDER: 'mock',
      MOCK_AUTH_DEFAULT_ROLE: ''
    }
  }
});
