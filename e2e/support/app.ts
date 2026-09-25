import { expect, type Page } from '@playwright/test';
import type { E2eUser } from './environment.js';

/** Signs in through the real sign-in page and waits for Home / Today (EMP01, EMP05). */
export async function signIn(page: Page, user: E2eUser): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

/** Opens a screen from the main menu, which sits behind a menu button on phones (UI01). */
export async function openFromMenu(page: Page, label: string): Promise<void> {
  const menuButton = page.getByRole('button', { name: 'Open menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label }).click();
}

/** Chooses an option in an MUI dropdown, whose name is its label followed by its value. */
export async function choose(page: Page, label: string, option: string): Promise<void> {
  await page.getByRole('combobox', { name: new RegExp(`^${label}`) }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
