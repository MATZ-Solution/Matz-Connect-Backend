import { expect, test } from '@playwright/test';
import { e2eUsers } from '../support/environment.js';
import { chooseWithKeyboard, tabTo } from '../support/keyboard.js';

test('signs in and logs an entry with the keyboard alone (NFR14)', async ({ page }) => {
  const { admin } = e2eUsers();
  await page.goto('/login');

  await tabTo(page, page.getByLabel('Email'));
  await page.keyboard.type(admin.email);
  await tabTo(page, page.getByLabel('Password', { exact: true }));
  await page.keyboard.type(admin.password);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

  await tabTo(
    page,
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'New entry' }),
  );
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'New log entry' })).toBeVisible();

  await tabTo(page, page.getByRole('combobox', { name: /^Entry type/ }));
  await chooseWithKeyboard(page, 'Admin/Documentation');
  await tabTo(page, page.getByLabel('Description'));
  await page.keyboard.type('Wrote the Admin guide');
  // Time fields follow the system's clock: hours, minutes, then "A" for a.m. on a 12-hour clock,
  // which a 24-hour clock ignores.
  await tabTo(page, page.getByLabel('Start time'));
  await page.keyboard.type('1000A');
  await tabTo(page, page.getByLabel('End time'));
  await page.keyboard.type('1030A');
  await expect(page.getByText('0.50 hours')).toBeVisible();
  await tabTo(page, page.getByRole('combobox', { name: /^Status/ }));
  await chooseWithKeyboard(page, 'Completed');
  await tabTo(page, page.getByRole('button', { name: 'Save entry' }));
  await page.keyboard.press('Enter');

  await expect(page.getByText(/Entry saved: 0\.50 hours/)).toBeVisible();
});
