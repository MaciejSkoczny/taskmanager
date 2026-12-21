import { defineConfig } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
  features: 'specs/*/*.feature',
  steps: 'tests/e2e/steps.js',
  outputDir: 'tests/e2e/.features-gen',
});

export default defineConfig({
  testDir,
  // All scenarios share one database, so they run one after the other.
  workers: 1,
  fullyParallel: false,
  expect: { timeout: 5000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node server/index.js',
    env: { PORT: '4173' },
    url: 'http://127.0.0.1:4173/index.html',
    reuseExistingServer: !process.env.CI,
  },
});
