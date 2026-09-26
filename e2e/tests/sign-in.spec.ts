import { expect, test } from '@playwright/test';
import { open, signIn } from '../support/app.js';
import { e2eUsers } from '../support/environment.js';

test.describe('signing in (VA04, EMP01, EMP02)', () => {
  test('signs in with a work email and password and lands on Today', async ({ page }) => {
    const { employee } = e2eUsers();

    await signIn(page, employee);

    await expect(page.getByText(employee.name).first()).toBeVisible();
  });

  test('refuses a wrong password without saying which part was wrong (D08)', async ({ page }) => {
    const { employee } = e2eUsers();

    await open(page, '/login');
    await page.getByLabel('Email').fill(employee.email);
    await page.getByLabel('Password', { exact: true }).fill(`${employee.password}-wrong`);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('sends a signed-out visitor to sign in, then back to where they were going', async ({
    page,
  }) => {
    const { employee } = e2eUsers();

    await open(page, '/history');
    await expect(page).toHaveURL(/\/login\?next=%2Fhistory/);
    await page.getByLabel('Email').fill(employee.email);
    await page.getByLabel('Password', { exact: true }).fill(employee.password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'My history' })).toBeVisible();
  });
});
