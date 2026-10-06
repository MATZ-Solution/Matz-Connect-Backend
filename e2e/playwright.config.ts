import { defineConfig, devices } from '@playwright/test';
import { E2E_BASE_URL } from './support/environment.js';

/**
 * VA04: end-to-end tests of the built app in real browsers. Global setup seeds a dedicated
 * database and starts the production build of the API, which also serves the web app (DEC-008).
 *
 * D23 / NFR15 name Chrome, Edge, Firefox and Safari, including Safari on iPhone, so the desktop
 * tests run in all three browser engines and the phone test on an Android and an iPhone profile.
 * CI runs every project. Locally, E2E_BROWSER_CHANNEL=msedge runs the Chromium projects in the
 * installed Microsoft Edge, which needs no download:
 *   npx playwright test --project=chromium --project=mobile-chrome
 */
const chromiumChannel = process.env.E2E_BROWSER_CHANNEL || undefined;

/** Tests that set up their own phone, or need Chromium's DevTools protocol. */
const PHONE_TESTS = /on-phone\.spec\.ts$/;
const CHROMIUM_ONLY_PHONE_TESTS = /page-speed\.spec\.ts$/;

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  globalSetup: './global-setup.ts',
  // One shared database and server: tests run one at a time so they never race each other.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  // A real browser on a shared CI runner now and then hangs on its first page load (seen in
  // Firefox). One retry absorbs that; a test that fails twice still fails the run.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: E2E_BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: [PHONE_TESTS, CHROMIUM_ONLY_PHONE_TESTS],
      use: { ...devices['Desktop Chrome'], channel: chromiumChannel },
    },
    {
      name: 'firefox',
      testIgnore: [PHONE_TESTS, CHROMIUM_ONLY_PHONE_TESTS],
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      testIgnore: [PHONE_TESTS, CHROMIUM_ONLY_PHONE_TESTS],
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'mobile-chrome',
      testMatch: [PHONE_TESTS, CHROMIUM_ONLY_PHONE_TESTS],
      use: { ...devices['Pixel 7'], channel: chromiumChannel },
    },
    {
      name: 'mobile-safari',
      testMatch: PHONE_TESTS,
      use: { ...devices['iPhone 13'] },
    },
  ],
});
