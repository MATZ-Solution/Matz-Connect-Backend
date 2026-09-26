import { expect, type Locator, type Page } from '@playwright/test';

/** More Tab presses than any screen needs; reaching it means focus is stuck or skipped the target. */
const MAX_TABS = 60;

/**
 * The key that moves focus to the next control. Safari's Tab skips links unless the user turns
 * that on; Option+Tab (Alt+Tab) is how Safari users reach them.
 */
export function nextKey(browserName: string): string {
  return browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
}

/** Presses Tab until `target` has focus, as a keyboard user would (NFR14). */
export async function tabTo(page: Page, target: Locator, key = 'Tab'): Promise<void> {
  for (let presses = 0; presses < MAX_TABS; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  await expect(target, `Tab never reached the element within ${MAX_TABS} presses`).toBeFocused();
}

/** Opens a focused MUI dropdown and chooses an option with the arrow keys and Enter. */
export async function chooseWithKeyboard(page: Page, option: string): Promise<void> {
  await page.keyboard.press('ArrowDown');
  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  const wanted = listbox.getByRole('option', { name: option, exact: true });
  for (let presses = 0; presses < 20; presses += 1) {
    if (await wanted.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press('ArrowDown');
  }
  await expect(wanted).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(listbox).toBeHidden();
}
