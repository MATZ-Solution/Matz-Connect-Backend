import type {
  AuditRecordDto,
  DashboardDto,
  EmployeeDto,
  EntityRef,
  LogEntryDto,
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
