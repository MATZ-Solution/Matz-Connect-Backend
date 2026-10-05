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

/**
 * With a radio button of a group focused, selects it, then moves through the group with the
 * arrow keys until `option` is chosen, as a keyboard user would.
 */
export async function chooseRadioWithKeyboard(page: Page, option: string): Promise<void> {
  const wanted = page.getByRole('radio', { name: option, exact: true });
  await page.keyboard.press('Space');
  for (let presses = 0; presses < 10; presses += 1) {
    if (await wanted.isChecked()) break;
    await page.keyboard.press('ArrowRight');
  }
  await expect(wanted).toBeChecked();
}
