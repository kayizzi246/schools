import { defineConfig, devices } from '@playwright/test';

/** Screenshots for docs/ADMIN_GUIDE.md and docs/SCHOOL_GUIDE.md:  pnpm --filter @edu/web docs:screenshots */
export default defineConfig({
  testDir: './docs-shots',
  timeout: 90_000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3001',
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 800 },
  },
});
