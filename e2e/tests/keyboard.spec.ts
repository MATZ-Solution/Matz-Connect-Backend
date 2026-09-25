import { expect, test } from '@playwright/test';
import { e2eUsers } from '../support/environment.js';
import { chooseWithKeyboard, nextKey, tabTo } from '../support/keyboard.js';
import { hourFor, twoDigits } from '../support/time-slots.js';

test('signs in and logs an entry with the keyboard alone (NFR14)', async ({
  page,
  browserName,
}, testInfo) => {
  const { admin } = e2eUsers();
  const next = nextKey(browserName);
  // Morning hours, typed as hours, minutes, then "A" for a.m. on a 12-hour clock; a 24-hour
  // clock ignores the "A". Time fields follow the system's clock format.
  const hour = twoDigits(hourFor(testInfo, 6));
  await page.goto('/login');

  await tabTo(page, page.getByLabel('Email'), next);
  await page.keyboard.type(admin.email);
  await tabTo(page, page.getByLabel('Password', { exact: true }), next);
  await page.keyboard.type(admin.password);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

  const mainMenu = page.getByRole('navigation', { name: 'Main' });
  await tabTo(page, mainMenu.getByRole('link', { name: 'New entry' }), next);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'New log entry' })).toBeVisible();

  await tabTo(page, page.getByRole('combobox', { name: /^Entry type/ }), next);
  await chooseWithKeyboard(page, 'Admin/Documentation');
  await tabTo(page, page.getByLabel('Description'), next);
  await page.keyboard.type(`Wrote the Admin guide (${testInfo.project.name})`);
  await tabTo(page, page.getByLabel('Start time'), next);
  await page.keyboard.type(`${hour}00A`);
  await tabTo(page, page.getByLabel('End time'), next);
  await page.keyboard.type(`${hour}30A`);
  await expect(page.getByText('0.50 hours')).toBeVisible();
  await tabTo(page, page.getByRole('combobox', { name: /^Status/ }), next);
  await chooseWithKeyboard(page, 'Completed');
  await tabTo(page, page.getByRole('button', { name: 'Save entry' }), next);
  await page.keyboard.press('Enter');

  await expect(page.getByText(/Entry saved: 0\.50 hours/)).toBeVisible();
});
