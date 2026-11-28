import { expect, type Page } from '@playwright/test';
import type { E2eUser } from './environment.js';

/**
 * Opens a page. It waits only for the HTML to be parsed, not for the browser's `load` event:
 * Firefox under Playwright sometimes never reports `load` for a page that has fully loaded, and
 * the assertions that follow wait for what the test needs anyway.
 */
export async function open(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
}

/** Signs in through the real sign-in page and waits for Home / Today (EMP01, EMP05). */
export async function signIn(page: Page, user: E2eUser): Promise<void> {
  await open(page, '/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

/** Opens a screen from the main menu, which sits behind the More tab on phones (UI01). */
export async function openFromMenu(page: Page, label: string): Promise<void> {
  const moreTab = page.getByRole('button', { name: 'More', exact: true });
  if (await moreTab.isVisible()) await moreTab.click();
  const menu = page.getByRole('navigation', { name: 'Main' });
  const link = menu.getByRole('link', { name: label });
  // Team and Admin screens sit inside sections that open from their title (DEC-048).
  for (const section of await menu.getByRole('button', { expanded: false }).all()) {
    if (await link.isVisible()) break;
    await section.click();
  }
  await link.click();
}

/** Taps a one-tap choice (a tile or chip), which is a radio button in a named group. */
export async function pick(page: Page, group: string, option: string): Promise<void> {
  await page
    .getByRole('radiogroup', { name: group })
    .getByRole('radio', { name: option, exact: true })
    .check();
}
