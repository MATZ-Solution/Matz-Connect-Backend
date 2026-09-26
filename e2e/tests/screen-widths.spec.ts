import { expect, test, type Page } from '@playwright/test';
import { open, signIn } from '../support/app.js';
import { e2eUsers } from '../support/environment.js';

/** NFR15: every screen works from 360 px wide; the page itself never scrolls sideways (UI02). */
const NARROWEST = { width: 360, height: 740 };

/** Every signed-in screen an Admin can open, with the heading that shows it has rendered. */
const SCREENS: readonly [path: string, heading: string][] = [
  ['/', 'Today'],
  ['/entries/new', 'New log entry'],
  ['/history', 'My history'],
  ['/profile', 'My profile'],
  ['/team/members', 'Team members'],
  ['/admin/dashboard', 'Company dashboard'],
  ['/admin/reports', 'Reports & export'],
  ['/admin/employees', 'Employees'],
  ['/admin/teams', 'Teams'],
  ['/admin/projects', 'Projects'],
  ['/admin/skills', 'Skills'],
  ['/admin/audit-log', 'Audit log'],
];

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.use({ viewport: NARROWEST });

test('fits every screen on a 360-pixel-wide phone without sideways scrolling (NFR15)', async ({
  page,
}) => {
  await signIn(page, e2eUsers().admin);

  for (const [path, heading] of SCREENS) {
    await open(page, path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole('status', { name: /^Loading/ })).toHaveCount(0);
    expect(await horizontalOverflow(page), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});
