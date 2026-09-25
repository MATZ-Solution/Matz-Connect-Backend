import { devices, expect, test } from '@playwright/test';
import { choose, openFromMenu, signIn } from '../support/app.js';
import { e2eUsers } from '../support/environment.js';

// A phone-sized screen with touch (VA04, UI02). The browser type comes from the project.
const { defaultBrowserType: _browser, ...pixel7 } = devices['Pixel 7'];
test.use(pixel7);

test('logs an entry on a phone-sized screen (VA04, EMP06–EMP10)', async ({ page }) => {
  const { employee } = e2eUsers();
  await signIn(page, employee);

  await openFromMenu(page, 'New entry');
  await expect(page.getByRole('heading', { level: 1, name: 'New log entry' })).toBeVisible();
  await choose(page, 'Entry type', 'Meeting');
  await page.getByLabel('Description').fill('Stand-up with the team');
  await page.getByLabel('Start time').fill('15:00');
  await page.getByLabel('End time').fill('16:00');
  // EMP09: hours are shown before saving, calculated from the times.
  await expect(page.getByText('1.00 hours')).toBeVisible();
  await choose(page, 'Status', 'Completed');
  await page.getByRole('button', { name: 'Save entry' }).click();

  await expect(page.getByText(/Entry saved: 1\.00 hours/)).toBeVisible();
  // EMP10: the form clears and stays open for the next entry.
  await expect(page.getByLabel('Description')).toHaveValue('');

  // UI02: the phone layout never scrolls sideways.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await openFromMenu(page, 'Today');
  const today = page.getByRole('list', { name: "Today's entries" });
  await expect(today.getByText('15:00–16:00')).toBeVisible();
  await expect(today.getByText('Stand-up with the team')).toBeVisible();
});
