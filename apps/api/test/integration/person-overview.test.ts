import type { ProfileDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createEmployee,
  createEntry,
  createProject,
  createSkill,
  createTeam,
} from '../support/factories.js';
import { api, bearer, signIn, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

// Thursday 24 Sep 2026, 10:00 in Karachi. This month is 1–30 Sep, so far 1–24 Sep, and the stretch
// of the same length before it is 8–31 Aug.
const NOW = new Date('2026-09-24T05:00:00Z');

useTestDatabase();

let t: TestApp;

beforeEach(() => {
  t = buildTestApp();
  t.clock.set(NOW);
});

async function signedIn(employee: Awaited<ReturnType<typeof createEmployee>>) {
  const session = await signIn(t, employee.email);
  return { ...session, employee, headers: bearer(session.accessToken) };
}

async function overview(
  path: string,
  who: SignedInEmployee,
  query: Record<string, string> = {},
): Promise<ProfileDto> {
  const response = await request(t.app).get(api(path)).query(query).set(who.headers);
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return (response.body as { data: ProfileDto }).data;
}

describe('a person’s own overview (EMP18)', () => {
  it('adds up their own worked time by type, leaves out Leave/Off, and compares with their own previous period', async () => {
    const team = await createTeam();
    const project = await createProject(team);
    const skill = await createSkill();
    const sana = await createEmployee({ team });
    const other = await createEmployee({ team });
    await createEntry(sana, {
      date: '2026-09-22',
      entryType: 'project_work',
      projectId: project._id,
      startTime: '09:00',
      endTime: '12:00',
    });
    await createEntry(sana, {
      date: '2026-09-22',
      entryType: 'learning',
      skillId: skill._id,
      startTime: '13:00',
      endTime: '14:30',
    });
    await createEntry(sana, {
      date: '2026-09-23',
      entryType: 'leave_off',
      startTime: '09:00',
      endTime: '17:00',
    });
    await createEntry(sana, { date: '2026-08-20', startTime: '09:00', endTime: '11:00' });
    await createEntry(other, { date: '2026-09-22', startTime: '09:00', endTime: '14:00' });

    const profile = await overview('/me/profile', await signedIn(sana));

    expect(profile.range).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(profile.asOf).toBe('2026-09-24');
    expect(profile.previousRange).toEqual({ from: '2026-08-08', to: '2026-08-31' });
    expect(profile.summary).toMatchObject({
      workedHours: 4.5,
      previousWorkedHours: 2,
      learningHours: 1.5,
      learningShare: 0.3333,
      entries: 3,
      daysLogged: 2,
      weekdays: 18,
      averageHoursPerWorkedDay: 4.5,
    });
    expect(profile.summary.hoursByType).toMatchObject({ leave_off: 8, project_work: 3 });
    expect(profile.days).toEqual([
      { date: '2026-09-22', workedHours: 4.5, leaveHours: 0 },
      { date: '2026-09-23', workedHours: 0, leaveHours: 8 },
    ]);
    expect(profile.projects).toMatchObject([{ project: { id: project.id }, hours: 3, entries: 1 }]);
    expect(profile.teamScope).toBeNull();
    expect(profile.employee.email).toBe(sana.email);
  });

  it('follows a skill from its first session to the Completed entry that closes it, and no further (D02)', async () => {
    const team = await createTeam();
    const react = await createSkill({ name: 'React' });
    const mongo = await createSkill({ name: 'MongoDB' });
    const sana = await createEmployee({ team });
    const learn = (
      date: string,
      skillId: typeof react._id,
      end: string,
      status: 'completed' | 'in_progress',
    ) =>
      createEntry(sana, {
        date,
        entryType: 'learning',
        skillId,
        startTime: '09:00',
        endTime: end,
        status,
      });
    await learn('2026-09-15', react._id, '11:00', 'in_progress'); // 2 h
    await learn('2026-09-22', react._id, '12:00', 'completed'); // 3 h: closes React at 5 h
    await learn('2026-09-23', react._id, '10:00', 'in_progress'); // 1 h more, after it closed
    await learn('2026-09-16', mongo._id, '10:00', 'in_progress'); // 1 h, still open

    const { skills, summary } = await overview('/me/profile', await signedIn(sana));

    expect(skills.map((skill) => skill.skill.name)).toEqual(['React', 'MongoDB']); // latest first
    expect(skills[0]).toMatchObject({
      hours: 6,
      sessions: 3,
      completedOn: '2026-09-22',
      hoursToComplete: 5,
      completedInPeriod: true,
    });
    expect(skills[1]).toMatchObject({ hours: 1, completedOn: null, hoursToComplete: null });
    expect(summary).toMatchObject({ completedSkills: 1, averageHoursPerCompletedSkill: 5 });
  });

  it('has nothing to show for a period that has not begun, without failing', async () => {
    const sana = await createEmployee();

    const profile = await overview('/me/profile', await signedIn(sana), {
      from: '2026-10-01',
      to: '2026-10-31',
    });

    expect(profile.summary).toMatchObject({ workedHours: 0, entries: 0, weekdays: 0 });
    expect([profile.weeks, profile.days, profile.projects]).toEqual([[], [], []]);
  });
});

describe('someone else’s overview (TL06, ADM16)', () => {
  it('lets a Team Lead see a member of their own team, only the work logged in that team, and not their email', async () => {
    const mine = await createTeam();
    const before = await createTeam();
    const lead = await createEmployee({ team: mine, role: 'team_lead' });
    const member = await createEmployee({ team: mine });
    await createEntry(member, { date: '2026-09-22', startTime: '09:00', endTime: '12:00' });
    await createEntry(member, {
      date: '2026-09-21',
      teamId: before._id, // logged while they were in another team (D01)
      startTime: '09:00',
      endTime: '17:00',
    });

    const profile = await overview(`/team/members/${member.id}/profile`, await signedIn(lead));

    expect(profile.summary.workedHours).toBe(3);
    expect(profile.teamScope).toMatchObject({ id: mine.id });
    expect(profile.employee.email).toBeNull();
    expect(profile.employee.name).toBe(member.name);
  });

  it('refuses a Team Lead anyone outside their team, as if they were not there', async () => {
    const lead = await createEmployee({ role: 'team_lead' });
    const stranger = await createEmployee();
    const who = await signedIn(lead);

    const response = await request(t.app)
      .get(api(`/team/members/${stranger.id}/profile`))
      .set(who.headers);

    expect(response.status).toBe(404);
  });

  it('lets an Admin see anyone, across every team, with their email', async () => {
    const admin = await createEmployee({ role: 'admin' });
    const first = await createTeam();
    const second = await createTeam();
    const sana = await createEmployee({ team: second });
    await createEntry(sana, {
      date: '2026-09-22',
      teamId: first._id,
      startTime: '09:00',
      endTime: '11:00',
    });
    await createEntry(sana, { date: '2026-09-23', startTime: '09:00', endTime: '12:00' });

    const profile = await overview(`/employees/${sana.id}/profile`, await signedIn(admin));

    expect(profile.summary.workedHours).toBe(5);
    expect(profile.teamScope).toBeNull();
    expect(profile.employee).toMatchObject({ email: sana.email, team: { id: second.id } });
  });
});
