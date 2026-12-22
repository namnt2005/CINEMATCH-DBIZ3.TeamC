// npm run test:visual — screenshots of the UI kit (/dev/ui) and the landing page at the four widths of the
// handoff (360, 390, 768, 1440), plus keyboard checks of the header (docs/design/integration-plan.md §5.3).
// Outside `npm test`: it needs a browser (`npx playwright install chromium`) and starts `next dev` on port 3100.
// Data: SQLite + seed (no Supabase URL), LLM_PROVIDER=mock, visitor = guest. Output goes to .next/visual so a
// running `npm run dev` is left alone. Reference images live in tests/visual/__screenshots__/.
// The M10 back-office screens (admin-*.spec.js) need a signed-in role. The offline mock reads the role from
// MOCK_AUTH_DEFAULT_ROLE per server, so two more dev servers run beside the guest one: vfda_staff on 3101 and
// admin on 3102 (specs/010-m10-backoffice T053, T069, T091, T104). The guest server on 3100 is unchanged.
// G-PROJ (E3 batch 2) adds two servers whose mock user is a seed member with projects (project-helpers.js): the
// owner on 3103 and a view member on 3104.
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { STAFF_PORT, ADMIN_PORT } from './admin-helpers.js';
import { OWNER_PORT, READER_PORT, OWNER_USER_ID, READER_USER_ID } from './project-helpers.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const PORT = 3100;

// One `next dev` per mock role, each with its own build folder so they do not share .next/visual.
function devServer(port, role, extraEnv = {}, dist = role) {
  return {
    command: `npx next dev -p ${port}`,
    cwd: ROOT,
    url: `http://localhost:${port}/`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'development',
      NEXT_DIST_DIR: dist ? `.next/visual-${dist}` : '.next/visual',
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_SUPABASE_URL: '',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
      SUPABASE_SECRET_KEY: '',
      LLM_PROVIDER: 'mock',
      MOCK_AUTH_DEFAULT_ROLE: role,
      ...extraEnv
    }
  };
}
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
  webServer: [
    devServer(PORT, ''),
    devServer(STAFF_PORT, 'vfda_staff'),
    devServer(ADMIN_PORT, 'admin'),
    devServer(OWNER_PORT, 'vfda_staff', { MOCK_STAFF_USER_ID: OWNER_USER_ID }, 'owner'),
    devServer(READER_PORT, 'vfda_staff', { MOCK_STAFF_USER_ID: READER_USER_ID }, 'reader')
  ]
});
