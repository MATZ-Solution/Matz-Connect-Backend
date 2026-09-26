import type { TestInfo } from '@playwright/test';

/**
 * Every browser project shares one seeded database, so tests that log entries use a different
 * hour in each project; otherwise the second browser's entry would overlap the first (D03).
 */
const PROJECT_SLOT: Readonly<Record<string, number>> = {
  chromium: 0,
  firefox: 1,
  webkit: 2,
  'mobile-chrome': 3,
  'mobile-safari': 4,
};

/** The hour (0–23) this project should log at, counting on from `firstHour`. */
export function hourFor(testInfo: TestInfo, firstHour: number): number {
  const slot = PROJECT_SLOT[testInfo.project.name];
  if (slot === undefined) throw new Error(`No time slot for project "${testInfo.project.name}"`);
  return firstHour + slot;
}

export const twoDigits = (value: number) => String(value).padStart(2, '0');
