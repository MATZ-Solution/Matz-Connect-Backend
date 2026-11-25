import type { DashboardDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeModel } from '../../src/models/employee.model.js';
import {
  createEmployee,
  createEntry,
  createProject,
  createSkill,
  createTeam,
} from '../support/factories.js';
import { api, signIn, bearer, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

// Thursday 24 Sep 2026, 10:00 in Karachi: this week is 21–27 Sep and this month is September.
const NOW = new Date('2026-09-24T05:00:00Z');

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;

beforeEach(async () => {
  t = buildTestApp();
  t.clock.set(NOW);
  const adminEmployee = await createEmployee({ role: 'admin' });
  const session = await signIn(t, adminEmployee.email);
  admin = { ...session, employee: adminEmployee, headers: bearer(session.accessToken) };
});

async function dashboard(
  path: string,
  query: Record<string, string> = {},
  who: SignedInEmployee = admin,
): Promise<DashboardDto> {
  const response = await request(t.app).get(api(path)).query(query).set(who.headers);
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return (response.body as { data: DashboardDto }).data;
}

async function signedIn(employee: Awaited<ReturnType<typeof createEmployee>>) {
  const session = await signIn(t, employee.email);
  return { ...session, employee, headers: bearer(session.accessToken) };
}

describe('Company Dashboard (ADM01)', () => {
  it('leads with this week, this month, active projects and entries this week (D05, D14, D17)', async () => {
    const team = await createTeam();
    const ali = await createEmployee({ team });
    await createEntry(ali, { date: '2026-09-22', startTime: '09:00', endTime: '12:00' });
    await createEntry(ali, {
      date: '2026-09-23',
      entryType: 'leave_off',
      startTime: '09:00',
      endTime: '17:00',
    });
    await createEntry(ali, { date: '2026-09-02', startTime: '09:00', endTime: '11:00' });
    await createEntry(ali, { date: '2026-08-31', startTime: '09:00', endTime: '10:00' });
    await createProject(team, { status: 'active' });
    await createProject(team, { status: 'reviving' });
    await createProject(team, { status: 'dormant' });

    const data = await dashboard('/reports/company-dashboard');

    expect(data.tiles).toEqual({
      hoursThisWeek: 3,
      hoursThisMonth: 5,
      activeProjects: 2,
      entriesThisWeek: 2,
      week: { from: '2026-09-21', to: '2026-09-27' },
      month: { from: '2026-09-01', to: '2026-09-30' },
    });
    expect(data.range).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(data.team).toBeNull();
  });

  it('totals exactly the range asked for, for the Today and single-date views (D17)', async () => {
    const ali = await createEmployee({ name: 'Ali' });
    const sana = await createEmployee({ name: 'Sana' });
    await createEntry(ali, { date: '2026-09-24', startTime: '09:00', endTime: '11:00' });
    await createEntry(ali, { date: '2026-09-24', startTime: '11:00', endTime: '12:30' });
    await createEntry(sana, { date: '2026-09-24', startTime: '09:00', endTime: '10:00' });
    await createEntry(sana, {
      date: '2026-09-24',
      entryType: 'leave_off',
      startTime: '10:00',
      endTime: '17:00',
    });
    await createEntry(ali, { date: '2026-09-23', startTime: '09:00', endTime: '17:00' });

    const day = await dashboard('/reports/company-dashboard', {
      from: '2026-09-24',
      to: '2026-09-24',
    });
    const empty = await dashboard('/reports/company-dashboard', {
      from: '2026-09-20',
      to: '2026-09-20',
    });

    // 2 h + 1.5 h + 1 h worked; Leave/Off is an entry and a person, but not worked time.
    expect(day.selected).toEqual({ hours: 4.5, entries: 4, people: 2 });
    expect(day.range).toEqual({ from: '2026-09-24', to: '2026-09-24' });
    expect(empty.selected).toEqual({ hours: 0, entries: 0, people: 0 });
  });

  it('shows Leave/Off and Bench as their own categories, counting only Bench as worked (D17)', async () => {
    const ali = await createEmployee({ name: 'Ali' });
    const skill = await createSkill();
    await createEntry(ali, {
      date: '2026-09-01',
      entryType: 'meeting',
      startTime: '09:00',
      endTime: '13:00',
    });
    await createEntry(ali, {
      date: '2026-09-01',
      entryType: 'learning',
      skillId: skill._id,
      startTime: '13:00',
      endTime: '15:00',
      status: 'in_progress',
    });
    await createEntry(ali, {
      date: '2026-09-01',
      entryType: 'bench',
      startTime: '15:00',
      endTime: '17:00',
    });
    await createEntry(ali, {
      date: '2026-09-02',
      entryType: 'leave_off',
      startTime: '09:00',
      endTime: '17:00',
    });

    const [row] = (await dashboard('/reports/company-dashboard')).employeeHours;

    expect(row).toEqual({
      employee: { id: ali.id, name: 'Ali' },
      workedHours: 8,
      hoursByType: {
        project_work: 0,
        learning: 2,
        meeting: 4,
        admin_documentation: 0,
        leave_off: 8,
        bench: 2,
        team_talk: 0,
        other: 0,
      },
      learningShare: 0.25,
    });
  });

  it('totals hours and entries per project', async () => {
    const team = await createTeam({ name: 'MERN' });
    const website = await createProject(team, { name: 'Website' });
    const ali = await createEmployee({ team });
    const sara = await createEmployee({ team });
    await createEntry(ali, {
      date: '2026-09-03',
      entryType: 'project_work',
      projectId: website._id,
      startTime: '09:00',
      endTime: '12:30',
    });
    await createEntry(sara, {
      date: '2026-09-04',
      entryType: 'project_work',
      projectId: website._id,
      startTime: '09:00',
      endTime: '10:00',
    });

    const data = await dashboard('/reports/company-dashboard');

    expect(data.projectHours).toEqual([
      {
        project: { id: website.id, name: 'Website' },
        team: { id: team.id, name: 'MERN' },
        hours: 4.5,
        entries: 2,
      },
    ]);
  });

  it('filters by date range and by team', async () => {
    const mern = await createTeam();
    const research = await createTeam();
    const ali = await createEmployee({ team: mern });
    const sara = await createEmployee({ team: research });
    await createEntry(ali, { date: '2026-09-10' });
    await createEntry(ali, { date: '2026-08-10' });
    await createEntry(sara, { date: '2026-09-10' });

    const august = await dashboard('/reports/company-dashboard', {
      from: '2026-08-01',
      to: '2026-08-31',
    });
    const mernOnly = await dashboard('/reports/company-dashboard', { teamId: mern.id });

    expect(august.employeeHours.map((row) => row.employee.id)).toEqual([ali.id]);
    expect(mernOnly.employeeHours.map((row) => row.employee.id)).toEqual([ali.id]);
    expect(mernOnly.team).toEqual({ id: mern.id, name: mern.name });
  });
});

describe('learning efficiency (Section 7, D02)', () => {
  it("adds up each person's own skill of the same name as one company skill (DEC-032)", async () => {
    const ali = await createEmployee({ name: 'Ali' });
    const sara = await createEmployee({ name: 'Sara' });
    const aliReact = await createSkill({ name: 'React', category: 'MERN / Dev', owner: ali });
    const saraReact = await createSkill({ name: 'react', category: 'MERN / Dev', owner: sara });
    const learn = (skill: { _id: unknown }, hours: number) => ({
      date: '2026-09-10',
      entryType: 'learning' as const,
      skillId: skill._id as never,
      startTime: '09:00',
      endTime: `${String(9 + hours).padStart(2, '0')}:00`,
      status: 'completed' as const,
    });
    await createEntry(ali, learn(aliReact, 2));
    await createEntry(sara, learn(saraReact, 4));

    const data = await dashboard('/reports/company-dashboard');

    expect(data.skills).toHaveLength(1);
    expect(data.skills[0]).toMatchObject({
      learningHours: 6,
      sessions: 2,
      completions: 2,
      averageHoursPerCompletedSkill: 3,
    });
    expect(data.skills[0]?.skill.name.toLowerCase()).toBe('react');
  });

  it('closes a skill at its first Completed entry and averages the hours it took', async () => {
    const react = await createSkill({ name: 'React', category: 'MERN / Dev' });
    const ali = await createEmployee({ name: 'Ali' });
    const sara = await createEmployee({ name: 'Sara' });
    const learn = (
      date: string,
      startTime: string,
      endTime: string,
      status: 'completed' | 'in_progress',
    ) => ({ date, entryType: 'learning' as const, skillId: react._id, startTime, endTime, status });
    await createEntry(ali, learn('2026-09-10', '09:00', '11:00', 'in_progress'));
    await createEntry(ali, learn('2026-09-12', '09:00', '12:00', 'completed')); // closes React: 5 hours
    await createEntry(ali, learn('2026-09-15', '09:00', '10:00', 'completed')); // after closing: ignored
    await createEntry(sara, learn('2026-09-11', '09:00', '10:00', 'completed')); // 1 hour

    const data = await dashboard('/reports/company-dashboard');

    expect(data.learning).toEqual([
      {
        employee: { id: ali.id, name: 'Ali' },
        learningHours: 6,
        sessions: 3,
        completedSkills: 1,
        averageHoursPerCompletedSkill: 5,
      },
      {
        employee: { id: sara.id, name: 'Sara' },
        learningHours: 1,
        sessions: 1,
        completedSkills: 1,
        averageHoursPerCompletedSkill: 1,
      },
    ]);
    expect(data.skills).toEqual([
      {
        skill: { id: react.id, name: 'React' },
        category: 'MERN / Dev',
        learningHours: 7,
        sessions: 4,
        completions: 2,
        averageHoursPerCompletedSkill: 3,
      },
    ]);
  });

  it('counts a completion in the range it happened in, with all the hours before it', async () => {
    const node = await createSkill({ name: 'Node' });
    const ali = await createEmployee({ name: 'Ali' });
    await createEntry(ali, {
      date: '2026-08-20',
      entryType: 'learning',
      skillId: node._id,
      startTime: '09:00',
      endTime: '12:00',
      status: 'in_progress',
    });
    await createEntry(ali, {
      date: '2026-09-05',
      entryType: 'learning',
      skillId: node._id,
      startTime: '09:00',
      endTime: '10:00',
      status: 'completed',
    });

    const september = await dashboard('/reports/company-dashboard');
    const august = await dashboard('/reports/company-dashboard', {
      from: '2026-08-01',
      to: '2026-08-31',
    });

    expect(september.learning[0]).toMatchObject({
      learningHours: 1,
      completedSkills: 1,
      averageHoursPerCompletedSkill: 4,
    });
    expect(august.learning[0]).toMatchObject({
      learningHours: 3,
      completedSkills: 0,
      averageHoursPerCompletedSkill: null,
    });
  });
});

describe('Team Dashboard (TL01, TL02, D01, D20)', () => {
  it("shows a Team Lead their own team's figures", async () => {
    const mern = await createTeam({ name: 'MERN' });
    const lead = await signedIn(await createEmployee({ role: 'team_lead', team: mern }));
    const ali = await createEmployee({ team: mern });
    const outsider = await createEmployee();
    await createEntry(ali, { date: '2026-09-22' });
    await createEntry(outsider, { date: '2026-09-22' });

    const data = await dashboard('/reports/team-dashboard', {}, lead);

    expect(data.team).toEqual({ id: mern.id, name: 'MERN' });
    expect(data.employeeHours.map((row) => row.employee.id)).toEqual([ali.id]);
  });

  it("refuses a Team Lead another team's dashboard (TL01)", async () => {
    const lead = await signedIn(await createEmployee({ role: 'team_lead' }));
    const other = await createTeam();

    const response = await request(t.app)
      .get(api('/reports/team-dashboard'))
      .query({ teamId: other.id })
      .set(lead.headers);

    expect(response.status).toBe(403);
  });

  it('asks an Admin which team to show (D20)', async () => {
    const response = await request(t.app).get(api('/reports/team-dashboard')).set(admin.headers);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([{ field: 'teamId', message: 'Choose a team' }]);
  });

  it('keeps entries with the team they were logged in after the person moves (D01)', async () => {
    const mern = await createTeam();
    const research = await createTeam();
    const ali = await createEmployee({ team: mern });
    await createEntry(ali, { date: '2026-09-15', startTime: '09:00', endTime: '11:00' });
    await EmployeeModel.updateOne({ _id: ali._id }, { teamId: research._id });

    const oldTeam = await dashboard('/reports/team-dashboard', { teamId: mern.id });
    const newTeam = await dashboard('/reports/team-dashboard', { teamId: research.id });

    expect(oldTeam.employeeHours[0]?.workedHours).toBe(2);
    expect(newTeam.employeeHours).toEqual([]);
  });
});
