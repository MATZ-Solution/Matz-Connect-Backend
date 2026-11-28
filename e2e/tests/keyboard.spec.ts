import { expect, test, type Page } from '@playwright/test';
import { open } from '../support/app.js';
import { e2eUsers } from '../support/environment.js';
import { chooseRadioWithKeyboard, nextKey, tabTo } from '../support/keyboard.js';
import { hourFor, twoDigits } from '../support/time-slots.js';

test('signs in and logs an entry with the keyboard alone (NFR14)', async ({
  page,
  browserName,
}, testInfo) => {
  // An employee: the Admin logs different entry types (DEC-031).
  const { employee } = e2eUsers();
  const next = nextKey(browserName);
  // A morning hour, different for each browser project (they share one database).
  const hour = twoDigits(hourFor(testInfo, 6));
  await open(page, '/login');

  await tabTo(page, page.getByLabel('Email'), next);
  await page.keyboard.type(employee.email);
  await tabTo(page, page.getByLabel('Password', { exact: true }), next);
  await page.keyboard.type(employee.password);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

  const mainMenu = page.getByRole('navigation', { name: 'Main' });
  await tabTo(page, mainMenu.getByRole('link', { name: 'New entry' }), next);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'New log entry' })).toBeVisible();

  // Tab stops on the first entry type; the arrow keys move to the others.
  await tabTo(page, page.getByRole('radio', { name: 'Project Work', exact: true }), next);
  await chooseRadioWithKeyboard(page, 'Admin/Documentation');
  await tabTo(page, page.getByLabel('Description'), next);
  await page.keyboard.type(`Wrote the user guide (${testInfo.project.name})`);
  await tabTo(page, page.getByLabel('Start time'), next);
  await typeTime(page, browserName, hour, '00');
  await tabTo(page, page.getByLabel('End time'), next);
  await typeTime(page, browserName, hour, '30');
  await expect(page.getByRole('status').filter({ hasText: /^30m$/ })).toBeVisible();
  await tabTo(page, page.getByRole('radio', { name: 'Completed', exact: true }), next);
  await chooseRadioWithKeyboard(page, 'Completed');
  await tabTo(page, page.getByRole('button', { name: 'Save entry' }), next);
  await page.keyboard.press('Enter');

  await expect(page.getByText(/Entry saved: 30m\./)).toBeVisible();
});

/**
 * Types a time into the focused time field: hours, minutes, then "A" for a.m. on a 12-hour
 * clock, which a 24-hour clock ignores. Playwright's WebKit runs on Linux, whose time field takes
 * no typed input (Safari on a Mac does), so there the focused field is filled directly; every
 * other step stays keyboard-only.
 */
async function typeTime(page: Page, browserName: string, hours: string, minutes: string) {
  if (browserName === 'webkit') {
    await page.locator(':focus').fill(`${hours}:${minutes}`);
    return;
  }
  await page.keyboard.type(`${hours}${minutes}A`);
}
