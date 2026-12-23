import { defineConfig } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
  features: 'specs/*/*.feature',
  steps: 'tests/e2e/steps.js',
  outputDir: 'tests/e2e/.features-gen',
});

// Parallel checkouts (git worktrees) set E2E_PORT, and their own DATABASE_URL, to stay apart.
const port = process.env.E2E_PORT || '4173';

export default defineConfig({
  testDir,
  // All scenarios share one database, so they run one after the other.
  workers: 1,
  fullyParallel: false,
  expect: { timeout: 5000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node server/index.js',
    env: { PORT: port },
    url: `http://127.0.0.1:${port}/index.html`,
    reuseExistingServer: !process.env.CI,
  },
});
