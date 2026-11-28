import { expect, test } from '@playwright/test';
import { openFromMenu, pick, signIn } from '../support/app.js';
import { e2eUsers } from '../support/environment.js';
import { hourFor, twoDigits } from '../support/time-slots.js';

// Runs on the phone projects: an Android phone and an iPhone (VA04, UI02, NFR15).
test('logs an entry on a phone-sized screen (VA04, EMP06–EMP10)', async ({ page }, testInfo) => {
  const { employee } = e2eUsers();
  const hour = hourFor(testInfo, 15);
  const start = `${twoDigits(hour)}:00`;
  const end = `${twoDigits(hour + 1)}:00`;
  const description = `Stand-up with the team (${testInfo.project.name})`;
  await signIn(page, employee);

  await openFromMenu(page, 'New entry');
  await expect(page.getByRole('heading', { level: 1, name: 'New log entry' })).toBeVisible();
  await pick(page, 'Entry type', 'Meeting');
  await page.getByLabel('Description').fill(description);
  await page.getByLabel('Start time').fill(start);
  await page.getByLabel('End time').fill(end);
  // EMP09: hours are shown before saving, calculated from the times.
  await expect(page.getByRole('status').filter({ hasText: /^1h$/ })).toBeVisible();
  // DEC-030: a meeting has no status to choose.
  await expect(page.getByRole('radiogroup', { name: 'Status' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save entry' }).click();

  await expect(page.getByText(/Entry saved: 1h\./)).toBeVisible();
  // EMP10: the form clears and stays open for the next entry.
  await expect(page.getByLabel('Description')).toHaveValue('');

  // UI02: the phone layout never scrolls sideways.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await openFromMenu(page, 'Today');
  const today = page.getByRole('list', { name: "Today's entries" });
  await expect(today.getByText(`${start}–${end}`)).toBeVisible();
  await expect(today.getByText(description)).toBeVisible();
});
