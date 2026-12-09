// Flow tests of the web app (e2e/*.spec.ts): the main things a person does, clicked through in a real browser at
// phone and computer width. Run with `npm run e2e`. They run on every pull request (.github/workflows/checks.yml).
// See docs/how-to-test.md.
//
// Locally they get a dev server of their own on port 8090 without file watching (CI=1), so a dev server on 8081 that
// is being edited doesn't rebuild under them; it is reused while it runs. With E2E_BUILD=1 (set in CI) they run
// against the built web app instead (`expo export`, then `expo serve`): GitHub's runners are too slow for a dev
// server that compiles each page on its first visit, and the built app is what people get anyway. Results go to the
// system's temp folder, outside the project, where Metro would otherwise watch them.
import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 8090);
const built = Boolean(process.env.E2E_BUILD);
const results = process.env.E2E_RESULTS ?? `${(process.env.TMPDIR ?? '/tmp').replace(/\/$/, '')}/recipe-buddy-e2e`;

export default defineConfig({
  testDir: './e2e',
  // Two people on a deployed preview: playwright.shared.config.ts
  testIgnore: 'shared/**',
  outputDir: `${results}/results`,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: `${results}/report` }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'en-US',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'computer', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: built
      ? `npx expo export --platform web && npx expo serve --port ${port}`
      : `npx expo start --web --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    timeout: 240_000,
    env: { CI: '1', BROWSER: 'none', EXPO_NO_TELEMETRY: '1', NODE_OPTIONS: '--max-old-space-size=8192' },
  },
});
