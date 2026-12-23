// Flow tests with two people (e2e/shared/*.spec.ts): sync and sharing between two signed-in test users, on a deployed
// preview that has test login (ENABLE_TEST_LOGIN in the EAS preview environment). Run against a preview with
// `E2E_TEST_LOGIN_KEY=… E2E_BASE_URL=https://recipe-buddy--<id>.expo.app npx playwright test -c playwright.shared.config.ts`. They run after
// each pull request's preview is deployed (.github/workflows/web-deploy.yml). See docs/how-to-test.md.
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) throw new Error('E2E_BASE_URL: the preview to test, e.g. https://recipe-buddy--abc123.expo.app');
if (!process.env.E2E_TEST_LOGIN_KEY) throw new Error('E2E_TEST_LOGIN_KEY: the key for test login (TEST_LOGIN_KEY of the EAS preview environment)');
const results = process.env.E2E_RESULTS ?? `${(process.env.TMPDIR ?? '/tmp').replace(/\/$/, '')}/recipe-buddy-e2e-shared`;

export default defineConfig({
  testDir: './e2e/shared',
  outputDir: `${results}/results`,
  timeout: 240_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: `${results}/report` }]] : 'list',
  use: {
    baseURL,
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 800 },
  },
});
