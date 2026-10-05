import { OPEN_PROJECT_STATUSES, addDays, durationMinutes, type ProjectStatus } from '@matz/shared';
import { describe, expect, it } from 'vitest';
import {
  DEMO_PEOPLE,
  DEMO_SIGN_INS,
  DEMO_SKILLS,
  DEMO_TEAMS,
  DEMO_WEEKS,
  buildDemoEntries,
  type DemoEntry,
} from '../../src/scripts/demo/demo-company.js';

const TODAY = '2026-09-24';
const entries = buildDemoEntries(TODAY);
const MAX_DAY_MINUTES = 12 * 60;

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

const personOf = (entry: DemoEntry) => {
  const member = DEMO_PEOPLE[entry.person];
  if (!member) throw new Error(`No demo person ${entry.person}`);
  return member;
};

describe('the demo company', () => {
  it('offers an Admin, a Team Lead and an Employee to sign in as, the last two in one team', () => {
    const account = (email: string) => DEMO_PEOPLE.find((member) => member.email === email);

    expect(account(DEMO_SIGN_INS.admin)).toMatchObject({ role: 'admin', status: 'active' });
    expect(account(DEMO_SIGN_INS.teamLead)).toMatchObject({ role: 'team_lead', status: 'active' });
    expect(account(DEMO_SIGN_INS.employee)).toMatchObject({ role: 'employee', status: 'active' });
    expect(account(DEMO_SIGN_INS.employee)?.team).toBe(account(DEMO_SIGN_INS.teamLead)?.team);
  });

  it('uses unique emails, and every team has a lead', () => {
    expect(new Set(DEMO_PEOPLE.map((member) => member.email)).size).toBe(DEMO_PEOPLE.length);
    DEMO_TEAMS.forEach((_team, index) => {
      expect(DEMO_PEOPLE.some((m) => m.team === index && m.role === 'team_lead')).toBe(true);
    });
  });
});

describe('the demo entries look like entries logged through the app', () => {
  it(`cover the last ${DEMO_WEEKS} weeks up to today and nothing later`, () => {
    const dates = entries.map((entry) => entry.date).sort();

    expect(dates[0]! >= addDays(TODAY, -7 * DEMO_WEEKS)).toBe(true);
    expect(dates.at(-1)).toBe(TODAY);
  });

  it('have hours matching their times, with the end after the start (EMP09, EMP17)', () => {
    for (const entry of entries) {
      expect(entry.endTime > entry.startTime).toBe(true);
      expect(entry.minutes).toBe(durationMinutes(entry.startTime, entry.endTime));
    }
  });

  it('never overlap, and no day passes 12 hours (EMP17)', () => {
    for (const day of groupBy(entries, (entry) => `${entry.person}|${entry.date}`).values()) {
      const sorted = [...day].sort((a, b) => a.startTime.localeCompare(b.startTime));
      sorted.slice(1).forEach((entry, index) => {
        expect(entry.startTime >= sorted[index]!.endTime).toBe(true);
      });
      expect(day.reduce((total, entry) => total + entry.minutes, 0)).toBeLessThanOrEqual(
        MAX_DAY_MINUTES,
      );
    }
  });

  it("log project work only against open projects of the person's own team (EMP07)", () => {
    const open = new Set<ProjectStatus>(OPEN_PROJECT_STATUSES);
    for (const entry of entries.filter((e) => e.entryType === 'project_work')) {
      const team = DEMO_TEAMS[personOf(entry).team ?? -1];
      const project = team?.projects.find((p) => p.name === entry.projectName);
      expect(project && open.has(project.status)).toBe(true);
    }
  });

  it('log learning only against active skills, and complete some of them (EMP08, D02)', () => {
    const active = new Set(DEMO_SKILLS.filter((s) => s.active).map((s) => s.name));
    const learning = entries.filter((entry) => entry.entryType === 'learning');

    expect(learning.every((entry) => entry.skillName && active.has(entry.skillName))).toBe(true);
    expect(learning.filter((entry) => entry.status === 'completed').length).toBeGreaterThan(5);
    expect(entries.filter((e) => e.entryType !== 'learning').every((e) => !e.skillName)).toBe(true);
  });

  it('include leave, bench time and a blocked task, so every category has figures', () => {
    const types = new Set(entries.map((entry) => entry.entryType));

    expect([...types].sort()).toEqual(
      ['admin_documentation', 'bench', 'learning', 'leave_off', 'meeting', 'project_work'].sort(),
    );
    expect(entries.filter((e) => e.entryType === 'bench').every((e) => personOf(e).onBench)).toBe(
      true,
    );
    expect(entries.some((entry) => entry.status === 'blocked' && entry.notes)).toBe(true);
  });

  it('stop for the person who left two weeks ago, keeping their earlier history (ADM07)', () => {
    const leaver = DEMO_PEOPLE.findIndex((member) => member.status === 'deactivated');
    const theirs = entries.filter((entry) => entry.person === leaver);

    expect(theirs.length).toBeGreaterThan(0);
    expect(theirs.every((entry) => entry.date < addDays(TODAY, -14))).toBe(true);
  });

  it('give the Employee a morning today that they can still edit (EMP05, EMP15)', () => {
    const employee = DEMO_PEOPLE.findIndex((member) => member.email === DEMO_SIGN_INS.employee);
    const today = entries.filter((entry) => entry.person === employee && entry.date === TODAY);

    expect(today.length).toBeGreaterThan(0);
    expect(today.every((entry) => entry.loggedToday && entry.endTime <= '13:00')).toBe(true);
    expect(entries.filter((entry) => entry.date !== TODAY).some((e) => e.loggedToday)).toBe(false);
  });
});
