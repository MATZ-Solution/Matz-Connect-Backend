import type {
  AuditRecordDto,
  DashboardDto,
  EmployeeDto,
  EntityRef,
  LogEntryDto,
  ProfileDto,
  ProjectDto,
  SkillDto,
  TeamDto,
  TeamMemberDto,
} from '@matz/shared';

/** Realistic records for page tests. Ids are valid ObjectIds, as the forms check them. */

const CREATED = { createdAt: '2026-09-01T05:00:00.000Z', updatedAt: '2026-09-01T05:00:00.000Z' };

export const MERN: EntityRef = { id: '64b7f0c2a1b2c3d4e5f60901', name: 'MERN Stack' };
export const ALI: EntityRef = { id: '64b7f0c2a1b2c3d4e5f60902', name: 'Ali Raza' };
export const WEBSITE: EntityRef = { id: '64b7f0c2a1b2c3d4e5f60903', name: 'Website' };
export const REACT: EntityRef = { id: '64b7f0c2a1b2c3d4e5f60904', name: 'React' };

export function dashboardFixture(team: EntityRef | null): DashboardDto {
  return {
    team,
    range: { from: '2026-09-01', to: '2026-09-30' },
    selected: { hours: 6, entries: 4, people: 2 },
    tiles: {
      hoursThisWeek: 12.5,
      hoursThisMonth: 40,
      activeProjects: 3,
      entriesThisWeek: 9,
      week: { from: '2026-09-21', to: '2026-09-27' },
      month: { from: '2026-09-01', to: '2026-09-30' },
    },
    employeeHours: [
      {
        employee: ALI,
        workedHours: 8,
        hoursByType: {
          project_work: 4,
          learning: 2,
          meeting: 1,
          admin_documentation: 0,
          leave_off: 8,
          bench: 1,
          team_talk: 0,
          other: 0,
        },
        learningShare: 0.25,
      },
    ],
    projectHours: [{ project: WEBSITE, team: MERN, hours: 4, entries: 2 }],
    learning: [
      {
        employee: ALI,
        learningHours: 2,
        sessions: 1,
        completedSkills: 1,
        averageHoursPerCompletedSkill: 2,
      },
    ],
    skills: [
      {
        skill: REACT,
        category: 'MERN / Dev',
        learningHours: 2,
        sessions: 1,
        completions: 1,
        averageHoursPerCompletedSkill: 2,
      },
    ],
  };
}

export const entryFixture: LogEntryDto = {
  id: '64b7f0c2a1b2c3d4e5f60921',
  date: '2026-09-20',
  entryType: 'project_work',
  project: WEBSITE,
  skill: null,
  withTeam: null,
  category: null,
  description: 'Built the dashboard',
  startTime: '09:00',
  endTime: '10:30',
  minutes: 90,
  hours: 1.5,
  status: 'in_progress',
  notes: null,
  editable: true,
  ...CREATED,
};

export const employeeFixture: EmployeeDto = {
  id: ALI.id,
  name: ALI.name,
  email: 'ali@matz.test',
  role: 'employee',
  status: 'active',
  team: MERN,
  joinedAt: '2026-01-05',
  invitationPending: false,
  ...CREATED,
};

export const teamMemberFixture: TeamMemberDto = {
  id: ALI.id,
  name: ALI.name,
  role: 'employee',
  status: 'active',
};

export const teamFixture: TeamDto = { ...MERN, status: 'active', memberCount: 4, ...CREATED };

export const projectFixture: ProjectDto = {
  ...WEBSITE,
  status: 'active',
  team: MERN,
  ...CREATED,
};

export const skillFixture: SkillDto = {
  ...REACT,
  category: 'MERN / Dev',
  status: 'active',
  owner: ALI,
  ...CREATED,
};

export const auditRecordFixture: AuditRecordDto = {
  id: '64b7f0c2a1b2c3d4e5f60941',
  action: 'entry.corrected',
  actor: { id: '64b7f0c2a1b2c3d4e5f60718', name: 'The CTO' },
  target: { type: 'entry', id: entryFixture.id, label: 'Ali Raza · 2026-09-20 09:00–10:30' },
  before: { endTime: '10:00', hours: 1 },
  after: { endTime: '10:30', hours: 1.5 },
  createdAt: '2026-09-24T09:05:00.000Z',
};

/** A person's overview: a month so far, with leave, two projects and one skill closed, one open. */
export function profileFixture(overrides: Partial<ProfileDto> = {}): ProfileDto {
  return {
    employee: {
      id: ALI.id,
      name: 'Ali Raza',
      email: 'ali.raza@example.com',
      role: 'employee',
      status: 'active',
      team: MERN,
      joinedAt: '2025-01-06',
    },
    range: { from: '2026-09-01', to: '2026-09-30' },
    asOf: '2026-09-24',
    previousRange: { from: '2026-08-08', to: '2026-08-31' },
    teamScope: null,
    summary: {
      workedHours: 96.5,
      previousWorkedHours: 80,
      learningHours: 12,
      previousLearningHours: 8,
      learningShare: 0.1244,
      entries: 40,
      daysLogged: 17,
      weekdays: 18,
      averageHoursPerWorkedDay: 7.6,
      hoursByType: {
        project_work: 70,
        learning: 12,
        meeting: 9,
        admin_documentation: 5.5,
        leave_off: 8,
        bench: 0,
        team_talk: 0,
        other: 0,
      },
      completedSkills: 1,
      averageHoursPerCompletedSkill: 5,
    },
    weeks: ['2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21'].map((weekStart) => ({
      weekStart,
      hoursByType: {
        project_work: 17.5,
        learning: 3,
        meeting: 2.25,
        admin_documentation: 1.5,
        leave_off: 0,
        bench: 0,
        team_talk: 0,
        other: 0,
      },
    })),
    days: [
      { date: '2026-09-22', workedHours: 7.5, leaveHours: 0 },
      { date: '2026-09-23', workedHours: 0, leaveHours: 8 },
    ],
    projects: [
      { project: WEBSITE, team: MERN, hours: 52, entries: 20, lastWorked: '2026-09-24' },
      {
        project: { id: '64b7f0c2a1b2c3d4e5f60905', name: 'Client Portal' },
        team: MERN,
        hours: 18,
        entries: 9,
        lastWorked: '2026-09-18',
      },
    ],
    skills: [
      {
        skill: REACT,
        category: 'MERN / Dev',
        hours: 6,
        sessions: 3,
        firstLogged: '2026-09-15',
        lastLogged: '2026-09-23',
        completedOn: '2026-09-22',
        hoursToComplete: 5,
        completedInPeriod: true,
      },
      {
        skill: { id: '64b7f0c2a1b2c3d4e5f60906', name: 'MongoDB' },
        category: 'MERN / Dev',
        hours: 2,
        sessions: 1,
        firstLogged: '2026-09-16',
        lastLogged: '2026-09-16',
        completedOn: null,
        hoursToComplete: null,
        completedInPeriod: false,
      },
    ],
    ...overrides,
  };
}
