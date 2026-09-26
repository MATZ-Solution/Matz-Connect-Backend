import { expect, test } from '@playwright/test';
import { open, signIn } from '../support/app.js';
import { e2eUsers } from '../support/environment.js';

// Runs on the mobile-chrome project (a Pixel 7): throttling needs Chromium's DevTools protocol.
/** NFR02: New Log Entry is ready within 2.5 s (Largest Contentful Paint). */
const LCP_TARGET_MS = 2500;
/** Lighthouse's mobile profile: a slow 4G connection and a mid-range phone's CPU. */
const SLOW_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};
const MID_RANGE_PHONE_CPU_SLOWDOWN = 4;

test('opens New Log Entry within 2.5 seconds on a phone over 4G (NFR02)', async ({ page }) => {
  // Signing in happens at full speed; the measured load is a first visit to the form, cache empty.
  await signIn(page, e2eUsers().employee);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', SLOW_4G);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: MID_RANGE_PHONE_CPU_SLOWDOWN });

  let transferredBytes = 0;
  cdp.on('Network.loadingFinished', (event: { encodedDataLength: number }) => {
    transferredBytes += event.encodedDataLength;
  });

  await open(page, '/entries/new');
  await expect(page.getByRole('heading', { level: 1, name: 'New log entry' })).toBeVisible();
  await expect(page.getByLabel('Description')).toBeEditable();

  const lcp = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          resolve(entries[entries.length - 1]?.startTime ?? Number.NaN);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      }),
  );

  test
    .info()
    .annotations.push(
      { type: 'LCP', description: `${Math.round(lcp)} ms` },
      { type: 'transferred', description: `${Math.round(transferredBytes / 1024)} KB` },
    );
  console.log(
    `NFR02: LCP ${Math.round(lcp)} ms, ${Math.round(transferredBytes / 1024)} KB transferred`,
  );
  expect(lcp).toBeLessThanOrEqual(LCP_TARGET_MS);
});
