/**
 * A small, made-up company for previews and sales demos: four teams, fourteen people, their
 * projects and skills, and a few weeks of believable entries. Pure data, so it can be tested
 * without a database; seed-demo.ts writes it.
 */
import {
  addDays,
  durationMinutes,
  type CalendarDate,
  type ClockTime,
  type EmployeeStatus,
  type EntryStatus,
  type EntryType,
  type ProjectStatus,
  type Role,
} from '@matz/shared';

/** The accounts to hand out. example.com is reserved for examples, so no real inbox is reached. */
export const DEMO_SIGN_INS = {
  admin: 'admin@example.com',
  teamLead: 'lead@example.com',
  employee: 'employee@example.com',
} as const;

/** How far back the entries go, so this month and last month both have figures. */
export const DEMO_WEEKS = 6;

export interface DemoSkill {
  name: string;
  category: string;
  active: boolean;
}

export const DEMO_SKILLS: readonly DemoSkill[] = [
  { name: 'React', category: 'MERN / Dev', active: true },
  { name: 'Node.js', category: 'MERN / Dev', active: true },
  { name: 'TypeScript', category: 'MERN / Dev', active: true },
  { name: 'MongoDB', category: 'MERN / Dev', active: true },
  { name: 'jQuery', category: 'MERN / Dev', active: false },
  { name: 'Prompt engineering', category: 'AI / ML', active: true },
  { name: 'Python for data', category: 'AI / ML', active: true },
  { name: 'Machine learning basics', category: 'AI / ML', active: true },
  { name: 'SEO', category: 'Marketing', active: true },
  { name: 'Copywriting', category: 'Marketing', active: true },
  { name: 'Data visualisation', category: 'Research', active: true },
  { name: 'Research methods', category: 'Research', active: true },
  { name: 'Public speaking', category: 'Soft skills', active: true },
];

export interface DemoTeam {
  name: string;
  projects: readonly { name: string; status: ProjectStatus }[];
  /** What the team's project work entries say. */
  tasks: readonly string[];
  /** The skills its members learn, in order. */
  skills: readonly string[];
}

export const DEMO_TEAMS: readonly DemoTeam[] = [
  {
    name: 'MERN Stack',
    projects: [
      { name: 'Daily Log app', status: 'active' },
      { name: 'Client portal', status: 'active' },
      { name: 'E-commerce revamp', status: 'completed' },
    ],
    tasks: [
      'Built the entry form',
      'Fixed review comments',
      'Wrote API tests',
      'Paired on a login bug',
      'Reviewed pull requests',
    ],
    skills: ['TypeScript', 'React', 'Node.js', 'MongoDB'],
  },
  {
    name: 'AI & Innovation',
    projects: [
      { name: 'Support chatbot', status: 'active' },
      { name: 'Sales forecasting', status: 'starting' },
      { name: 'Invoice OCR', status: 'dormant' },
    ],
    tasks: [
      'Tuned the chatbot prompts',
      'Labelled training data',
      'Evaluated the model',
      'Built the data pipeline',
    ],
    skills: ['Prompt engineering', 'Python for data', 'Machine learning basics'],
  },
  {
    name: 'Marketing',
    projects: [
      { name: 'Website refresh', status: 'active' },
      { name: 'Social media campaign', status: 'active' },
    ],
    tasks: [
      'Wrote the landing page copy',
      'Scheduled social posts',
      'Reviewed campaign results',
      'Designed the banners',
    ],
    skills: ['SEO', 'Copywriting', 'Data visualisation'],
  },
  {
    name: 'Research',
    projects: [
      { name: 'Market study 2026', status: 'active' },
      { name: 'User interviews', status: 'reviving' },
    ],
    tasks: [
      'Interviewed a customer',
      'Summarised the findings',
      'Analysed the survey data',
      'Drafted the report',
    ],
    skills: ['Research methods', 'Data visualisation', 'Public speaking'],
  },
];

export interface DemoPerson {
  name: string;
  email: string;
  role: Role;
  /** Index into DEMO_TEAMS; null for the Admin. */
  team: number | null;
  status: EmployeeStatus;
  /** Between projects, so their work is logged as Bench. */
  onBench?: boolean;
}

const person = (
  name: string,
  team: number,
  extra: Partial<Omit<DemoPerson, 'name' | 'team'>> = {},
): DemoPerson => ({
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
  role: 'employee',
  team,
  status: 'active',
  ...extra,
});

export const DEMO_PEOPLE: readonly DemoPerson[] = [
  {
    name: 'Sana Malik',
    email: DEMO_SIGN_INS.admin,
    role: 'admin',
    team: null,
    status: 'active',
  },
  person('Ahmed Raza', 0, { email: DEMO_SIGN_INS.teamLead, role: 'team_lead' }),
  person('Ayesha Khan', 0, { email: DEMO_SIGN_INS.employee }),
  person('Bilal Ahmed', 0),
  person('Hira Siddiqui', 0),
  // Left two weeks ago: their history stays in the reports (ADM07).
  person('Kamran Yousaf', 0, { status: 'deactivated' }),
  person('Usman Tariq', 1, { role: 'team_lead' }),
  person('Fatima Noor', 1),
  person('Hamza Ali', 1),
  person('Zainab Hussain', 2, { role: 'team_lead' }),
  person('Omar Farooq', 2),
  person('Maryam Iqbal', 3, { role: 'team_lead' }),
  person('Danish Shah', 3, { onBench: true }),
  person('Iqra Javed', 3),
];

export interface DemoEntry {
  /** Index into DEMO_PEOPLE. */
  person: number;
  date: CalendarDate;
  entryType: EntryType;
  projectName: string | null;
  skillName: string | null;
  description: string;
  startTime: ClockTime;
  endTime: ClockTime;
  minutes: number;
  status: EntryStatus;
  notes: string | null;
  /** Logged today, so its owner can still edit it (EMP15). */
  loggedToday: boolean;
}

type Slot = 'standup' | 'work' | 'afternoon' | 'wrap_up' | 'late_work';

const FULL_DAY: readonly [Slot, ClockTime, ClockTime][] = [
  ['standup', '09:00', '09:15'],
  ['work', '09:15', '13:00'],
  ['afternoon', '14:00', '15:30'],
  ['wrap_up', '15:30', '16:00'],
  ['late_work', '16:00', '17:30'],
];
/** Today has only the morning so far, leaving the afternoon free to try logging an entry. */
const TODAY: readonly [Slot, ClockTime, ClockTime][] = [
  ['standup', '09:00', '09:15'],
  ['work', '09:15', '11:00'],
];

const MEETINGS = ['Client call', 'Design review', 'Sprint planning', 'One-to-one'];
const ADMIN_TASKS = ['Timesheets and email', 'Updated the documentation'];
const BENCH_TASKS = ['Self-study between projects', 'Helped another team with testing'];
/** Days a person has been gone, for the deactivated one. */
const DAYS_SINCE_LEAVING = 14;

function isWeekday(date: CalendarDate): boolean {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

function at<T>(items: readonly T[], index: number): T {
  const item = items[index % items.length];
  if (item === undefined) throw new Error('at() needs at least one item');
  return item;
}

/** One person's learning: each skill takes a few sessions, the last marked Completed (D02). */
class LearningTrack {
  private skillIndex = 0;
  private sessionsDone = 0;

  constructor(
    private readonly skills: readonly string[],
    private readonly sessionsPerSkill: number,
  ) {}

  nextSession(): { skillName: string; status: EntryStatus } {
    const skillName = at(this.skills, this.skillIndex);
    this.sessionsDone += 1;
    if (this.sessionsDone < this.sessionsPerSkill) return { skillName, status: 'in_progress' };
    this.skillIndex += 1;
    this.sessionsDone = 0;
    return { skillName, status: 'completed' };
  }
}

/**
 * Every entry for the last DEMO_WEEKS weeks up to today: weekdays only, with a day of leave now
 * and then. Entries never overlap, never pass 12 hours a day, and only use open projects and
 * active skills, so they look exactly like entries logged through the app.
 */
export function buildDemoEntries(today: CalendarDate): DemoEntry[] {
  const firstDay = addDays(today, -7 * DEMO_WEEKS);
  const pastDays: CalendarDate[] = [];
  for (let date = firstDay; date < today; date = addDays(date, 1)) {
    if (isWeekday(date)) pastDays.push(date);
  }
  const leftOn = addDays(today, -DAYS_SINCE_LEAVING);
  const entries: DemoEntry[] = [];

  DEMO_PEOPLE.forEach((member, personIndex) => {
    if (member.team === null) return;
    const team = DEMO_TEAMS[member.team];
    if (!team) throw new Error(`No demo team ${member.team}`);
    const openProjects = team.projects.filter((project) => project.status === 'active');
    const track = new LearningTrack(team.skills, 3 + (personIndex % 3));
    const days = [
      ...pastDays.map((date) => ({ date, today: false })),
      { date: today, today: true },
    ];

    days.forEach(({ date, today: isToday }, dayIndex) => {
      if (member.status === 'deactivated' && date >= leftOn) return;
      const variety = personIndex + dayIndex;
      const add = (
        entry: Omit<DemoEntry, 'person' | 'date' | 'minutes' | 'notes' | 'loggedToday'> & {
          notes?: string;
        },
      ) =>
        entries.push({
          person: personIndex,
          date,
          minutes: durationMinutes(entry.startTime, entry.endTime),
          notes: null,
          loggedToday: isToday,
          ...entry,
        });

      if (!isToday && (personIndex * 7 + dayIndex) % 19 === 3) {
        add({
          entryType: 'leave_off',
          projectName: null,
          skillName: null,
          description: 'Annual leave',
          startTime: '09:00',
          endTime: '17:00',
          status: 'completed',
        });
        return;
      }

      const project = at(openProjects, personIndex + Math.floor(dayIndex / 5));
      const work = (
        startTime: ClockTime,
        endTime: ClockTime,
        taskOffset: number,
        status: EntryStatus,
      ) =>
        member.onBench
          ? add({
              entryType: 'bench',
              projectName: null,
              skillName: null,
              description: at(BENCH_TASKS, variety + taskOffset),
              startTime,
              endTime,
              status: 'completed',
            })
          : add({
              entryType: 'project_work',
              projectName: project.name,
              skillName: null,
              description: at(team.tasks, variety + taskOffset),
              startTime,
              endTime,
              status,
              ...(status === 'blocked' ? { notes: "Waiting for the client's feedback" } : {}),
            });

      for (const [slot, startTime, endTime] of isToday ? TODAY : FULL_DAY) {
        switch (slot) {
          case 'standup':
            add({
              entryType: 'meeting',
              projectName: null,
              skillName: null,
              description: 'Daily stand-up',
              startTime,
              endTime,
              status: 'completed',
            });
            break;
          case 'work':
            work(startTime, endTime, 0, variety % 11 === 7 ? 'blocked' : 'in_progress');
            break;
          case 'afternoon':
            if (variety % 3 === 0 || (member.onBench && variety % 2 === 0)) {
              add({
                entryType: 'learning',
                projectName: null,
                description: 'Course module and practice',
                startTime,
                endTime,
                ...track.nextSession(),
              });
            } else {
              work(startTime, endTime, 1, 'in_progress');
            }
            break;
          case 'wrap_up':
            add({
              entryType: variety % 2 === 0 ? 'admin_documentation' : 'meeting',
              projectName: null,
              skillName: null,
              description: variety % 2 === 0 ? at(ADMIN_TASKS, variety) : at(MEETINGS, variety),
              startTime,
              endTime,
              status: 'completed',
            });
            break;
          case 'late_work':
            work(startTime, endTime, 2, variety % 4 === 0 ? 'completed' : 'in_progress');
            break;
        }
      }
    });
  });
  return entries;
}
