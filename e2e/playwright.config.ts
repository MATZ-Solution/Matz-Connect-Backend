import { defineConfig, devices } from '@playwright/test';
import { E2E_BASE_URL } from './support/environment.js';

/**
 * VA04: end-to-end tests of the built app in a real browser. Global setup seeds a dedicated
 * database and starts the production build of the API, which also serves the web app (DEC-008).
 *
 * E2E_BROWSER_CHANNEL=msedge runs the tests in the installed Microsoft Edge instead of Playwright's
 * own Chromium, which then does not need downloading (`npm run e2e:install -w @matz/e2e`).
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  globalSetup: './global-setup.ts',
  // One shared database and server: tests run one at a time so they never race each other.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: E2E_BASE_URL,
    channel: process.env.E2E_BROWSER_CHANNEL || undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
