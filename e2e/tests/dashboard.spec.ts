import { expect, test } from '@playwright/test';
import { openFromMenu, signIn } from '../support/app.js';
import { SEEDED, e2eUsers } from '../support/environment.js';

// Charts draw at once, so screenshots show final bar lengths; this also covers reduced motion.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.describe('dashboards (VA04, TL01, TL02, ADM01)', () => {
  test("shows a Team Lead their team's figures, with charts and the tables behind them", async ({
    page,
  }, testInfo) => {
    const { lead, employee } = e2eUsers();
    await signIn(page, lead);

    await openFromMenu(page, 'Team dashboard');

    await expect(page.getByRole('heading', { level: 1, name: 'Team dashboard' })).toBeVisible();
    await expect(page.getByText(`How ${SEEDED.team} spends its time.`)).toBeVisible();
    await expect(page.getByRole('list', { name: 'Summary' })).toContainText('Hours this month');

    const projects = page.getByRole('table', { name: 'Hours per project' });
    await expect(projects.getByRole('row', { name: new RegExp(SEEDED.project) })).toContainText(
      '3.00',
    );
    const members = page.getByRole('table', { name: 'Hours per member' });
    await expect(members.getByRole('row', { name: new RegExp(employee.name) })).toBeVisible();

    // In a real browser the charts are drawn: one bar per project, stacked bars per member.
    const projectChart = page.getByRole('figure', {
      name: `Hours per project logged by ${SEEDED.team}`,
    });
    await expect(projectChart.locator('.recharts-bar-rectangle')).toHaveCount(2);
    await expect(
      page.getByRole('figure', { name: new RegExp(`^Worked hours per member of ${SEEDED.team}`) }),
    ).toBeVisible();

    await page.screenshot({ path: testInfo.outputPath('team-dashboard.png'), fullPage: true });
  });

  test('shows an Admin the Company Dashboard across every team', async ({ page }, testInfo) => {
    const { admin } = e2eUsers();
    await signIn(page, admin);

    await openFromMenu(page, 'Company dashboard');

    await expect(page.getByRole('heading', { level: 1, name: 'Company dashboard' })).toBeVisible();
    await expect(page.getByText(/Figures for every team/)).toBeVisible();
    await expect(page.getByRole('table', { name: 'Skills' })).toContainText(SEEDED.skill);

    await page.screenshot({ path: testInfo.outputPath('company-dashboard.png'), fullPage: true });
  });
});
