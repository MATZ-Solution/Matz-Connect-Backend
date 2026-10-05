/**
 * Weeks of believable entries for the demo company. Nothing is random between runs: each person's
 * day is drawn from a generator seeded by who and when, so the demo looks the same every time it
 * is seeded. A day is built the way people spend one, in blocks around a stand-up, lunch or the
 * Friday prayer break, and the end of the day, with the person's own habits (a late starter, an
 * onboarding hire who learns most of the day, someone who forgets to log now and then).
 */
import {
  OPEN_PROJECT_STATUSES,
  addDays,
  durationMinutes,
  type CalendarDate,
  type ClockTime,
  type EntryStatus,
  type EntryType,
  type ProjectStatus,
} from '@matz/shared';
import {
  DEMO_PEOPLE,
  DEMO_SKILLS,
  DEMO_TEAMS,
  DEMO_WEEKS,
  type DemoPerson,
  type DemoTeam,
} from './demo-catalog.js';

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

const MINUTES_PER_HOUR = 60;
const LUNCH_START = 13 * MINUTES_PER_HOUR;
/** Friday prayers and lunch start earlier and run longer. */
const FRIDAY_LUNCH_START = 12 * MINUTES_PER_HOUR + 30;
const AFTERNOON_START = 14 * MINUTES_PER_HOUR;
const MIN_BLOCK = 30;
/** Days a person has been gone, for the deactivated one. */
const DAYS_SINCE_LEAVING = 14;
const FRIDAY = 5;
/** Pakistan's public holidays that fall on the same date every year; Eid and Muharram move. */
const HOLIDAYS: ReadonlySet<string> = new Set(['02-05', '03-23', '05-01', '08-14', '12-25']);
const OPEN_STATUSES: ReadonlySet<ProjectStatus> = new Set(OPEN_PROJECT_STATUSES);

const ADMIN_TASKS = [
  'Timesheets and email',
  'Updated the project documentation',
  'Wrote release notes',
  'Expense report and reimbursements',
  'Updated the team wiki',
];
const BENCH_TASKS = [
  'Self-study between projects',
  'Helped another team with testing',
  "Reviewed the team's open pull requests",
];
const COMPANY_MEETINGS = [
  'Leadership sync',
  'Client call: contract review',
  'Hiring interview',
  'Budget review',
  'One-to-one with a team lead',
];
const LEAVE_REASONS = [
  'Annual leave',
  'Annual leave',
  'Sick leave',
  'Family event',
  'Personal day',
];
const BLOCKED_NOTES = [
  "Waiting for the client's feedback",
  'Staging database is down; raised a ticket with ops',
  'Blocked on API keys from the vendor',
  'Waiting for design assets',
  'Needs a decision from the team lead',
];
const LEARNING_ACTIVITIES = [
  'course module and practice',
  'worked examples',
  'reading the docs and taking notes',
  'workshop recording and exercises',
  'practice project',
  'review with a mentor',
];
/** The skills the Admin picks up, since they belong to no team. */
const ADMIN_SKILLS = ['Public speaking', 'Technical writing'];
const BLOCK_LENGTHS = {
  project: [60, 90, 120, 150],
  meeting: [30, 45, 60],
  learning: [60, 75, 90, 120],
  admin: [30, 45, 60],
} as const;

type Kind = keyof typeof BLOCK_LENGTHS;

/** A small seeded random source (mulberry32), so the same person and day always come out alike. */
class Rng {
  private state: number;

  constructor(seed: string) {
    let hash = 2_166_136_261;
    for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16_777_619);
    this.state = hash >>> 0;
  }

  float(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  }

  chance(probability: number): boolean {
    return this.float() < probability;
  }

  /** A whole number from min to max, both included. */
  int(min: number, max: number): number {
    return min + Math.floor(this.float() * (max - min + 1));
  }

  pick<T>(items: readonly T[]): T {
    const item = items[Math.floor(this.float() * items.length)];
    if (item === undefined) throw new Error('pick() needs at least one item');
    return item;
  }
}

const clock = (minutes: number): ClockTime =>
  `${String(Math.floor(minutes / MINUTES_PER_HOUR)).padStart(2, '0')}:${String(minutes % MINUTES_PER_HOUR).padStart(2, '0')}`;
const roundTo5 = (minutes: number) => Math.round(minutes / 5) * 5;

function weekdayOf(date: CalendarDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

const isWeekday = (date: CalendarDate) => ![0, 6].includes(weekdayOf(date));
const isHoliday = (date: CalendarDate) => HOLIDAYS.has(date.slice(5));

/**
 * One person's learning, one skill at a time in the order of their path: each takes a few
 * sessions, the last marked Completed (D02). When the path is done they stop, so a skill is never
 * completed twice.
 */
class LearningTrack {
  private index = 0;
  private sessionsDone = 0;
  private target: number;

  constructor(
    private readonly path: readonly string[],
    private readonly rng: Rng,
  ) {
    this.target = this.sessionsNeeded();
  }

  private sessionsNeeded(): number {
    const skill = DEMO_SKILLS.find((candidate) => candidate.name === this.path[this.index]);
    return Math.max(2, (skill?.sessions ?? 5) + this.rng.int(-1, 1));
  }

  nextSession(): { skillName: string; status: EntryStatus } | null {
    const skillName = this.path[this.index];
    if (skillName === undefined) return null;
    this.sessionsDone += 1;
    if (this.sessionsDone < this.target) return { skillName, status: 'in_progress' };
    this.index += 1;
    this.sessionsDone = 0;
    this.target = this.sessionsNeeded();
    return { skillName, status: 'completed' };
  }
}

interface Block {
  type: EntryType;
  start: number;
  end: number;
  projectName: string | null;
  skillName: string | null;
  description: string;
  status: EntryStatus;
  notes: string | null;
}

interface DayContext {
  rng: Rng;
  member: DemoPerson;
  team: DemoTeam | null;
  track: LearningTrack;
  /** Open projects with something to do, the one they are mainly on first. */
  projects: readonly { name: string; tasks: readonly string[] }[];
}

/** Which kind of block comes next, by the person's own mix of work. */
function pickKind(ctx: DayContext): Kind {
  const { persona } = ctx.member;
  const roll = ctx.rng.float();
  if (roll < persona.meetings) return 'meeting';
  if (roll < persona.meetings + persona.learning) return 'learning';
  if (roll < persona.meetings + persona.learning + persona.admin) return 'admin';
  return 'project';
}

function makeBlock(kind: Kind, start: number, end: number, ctx: DayContext): Block {
  const { rng, member, team } = ctx;
  const base = { start, end, projectName: null, skillName: null, notes: null };

  if (kind === 'learning') {
    const session = ctx.track.nextSession();
    if (session) {
      return {
        ...base,
        type: 'learning',
        skillName: session.skillName,
        description: `${session.skillName}: ${rng.pick(LEARNING_ACTIVITIES)}`,
        status: session.status,
      };
    }
  }
  if (kind === 'meeting') {
    return {
      ...base,
      type: 'meeting',
      description: rng.pick(team ? team.meetings : COMPANY_MEETINGS),
      status: 'completed',
    };
  }
  if (kind === 'admin' || ctx.projects.length === 0) {
    if (member.onBench) return benchBlock(base, rng);
    return {
      ...base,
      type: 'admin_documentation',
      description: rng.pick(ADMIN_TASKS),
      status: rng.chance(0.2) ? 'ongoing' : 'completed',
    };
  }
  if (member.onBench) return benchBlock(base, rng);

  // Mostly the project they are on this fortnight; now and then another (Section 6, D18).
  const project = rng.chance(0.15) ? rng.pick(ctx.projects) : ctx.projects[0];
  if (!project) throw new Error('A person with projects needs a first project');
  const roll = rng.float();
  const blocked = roll < 0.04;
  return {
    ...base,
    type: 'project_work',
    projectName: project.name,
    description: rng.pick(project.tasks),
    status: blocked
      ? 'blocked'
      : roll < 0.12
        ? 'ongoing'
        : roll < 0.5
          ? 'completed'
          : 'in_progress',
    notes: blocked ? rng.pick(BLOCKED_NOTES) : null,
  };
}

function benchBlock(
  base: Pick<Block, 'start' | 'end' | 'projectName' | 'skillName' | 'notes'>,
  rng: Rng,
): Block {
  return {
    ...base,
    type: 'bench',
    description: rng.pick(BENCH_TASKS),
    status: rng.chance(0.25) ? 'ongoing' : 'completed',
  };
}

/** Fills the time between two moments with blocks, the way a working stretch usually breaks up. */
function fill(from: number, to: number, ctx: DayContext): Block[] {
  const blocks: Block[] = [];
  let at = from;
  while (to - at >= MIN_BLOCK) {
    const kind = pickKind(ctx);
    let length = Math.min(ctx.rng.pick(BLOCK_LENGTHS[kind]), to - at);
    if (to - (at + length) < MIN_BLOCK) length = to - at; // no scrap of time left over
    blocks.push(makeBlock(kind, at, at + length, ctx));
    at += length;
  }
  return blocks;
}

function leaveBlock(rng: Rng): Block {
  return {
    type: 'leave_off',
    start: 9 * MINUTES_PER_HOUR,
    end: 17 * MINUTES_PER_HOUR,
    projectName: null,
    skillName: null,
    description: rng.pick(LEAVE_REASONS),
    status: 'completed',
    notes: null,
  };
}

/** One person's working day: a stand-up if the team has one, a morning, lunch, an afternoon. */
function workingDay(ctx: DayContext, date: CalendarDate, isToday: boolean): Block[] {
  const { rng, member, team } = ctx;
  const { persona } = member;
  const friday = weekdayOf(date) === FRIDAY;
  const start = roundTo5(9 * MINUTES_PER_HOUR + persona.startOffset + rng.int(-10, 15));
  const lunch = friday ? FRIDAY_LUNCH_START : LUNCH_START;

  const blocks: Block[] = [];
  let at = start;
  if (team?.rhythm.days.includes(weekdayOf(date))) {
    const end = at + team.rhythm.minutes;
    blocks.push({
      type: 'meeting',
      start: at,
      end,
      projectName: null,
      skillName: null,
      description: team.rhythm.title,
      status: 'completed',
      notes: null,
    });
    at = end;
  }

  if (isToday) {
    // Only the morning has happened, leaving the afternoon free to try logging an entry.
    const morningEnd = Math.min(lunch, Math.max(at + 90, 11 * MINUTES_PER_HOUR + rng.int(0, 45)));
    return [...blocks, ...fill(at, morningEnd, ctx)];
  }

  let end = roundTo5(start + persona.dayHours * MINUTES_PER_HOUR + 60 + rng.int(-30, 45));
  end = Math.min(Math.max(end, 16 * MINUTES_PER_HOUR + 30), 18 * MINUTES_PER_HOUR + 30);
  if (friday) end -= 45;
  if (rng.chance(0.04)) end += 90; // a deadline crunch
  return [...blocks, ...fill(at, lunch, ctx), ...fill(AFTERNOON_START, end, ctx)];
}

function learningPathOf(member: DemoPerson, team: DemoTeam | null, personIndex: number): string[] {
  if (!team) return ADMIN_SKILLS;
  // Teammates start in different places, so not everyone is on the same skill at once.
  const skills = [...team.skills];
  const shift = member.onBench || member.status === 'onboarding' ? 0 : personIndex % skills.length;
  return [...skills.slice(shift), ...skills.slice(0, shift)];
}

/**
 * Every entry for the last DEMO_WEEKS weeks up to today: weekdays that are not public holidays,
 * with leave now and then and a day missed here and there. Entries never overlap, never pass 12
 * hours a day, and only use open projects and active skills, so they look exactly like entries
 * logged through the app.
 */
export function buildDemoEntries(today: CalendarDate): DemoEntry[] {
  const firstDay = addDays(today, -7 * DEMO_WEEKS);
  const leftOn = addDays(today, -DAYS_SINCE_LEAVING);
  const entries: DemoEntry[] = [];

  DEMO_PEOPLE.forEach((member, personIndex) => {
    const team = member.team === null ? null : (DEMO_TEAMS[member.team] ?? null);
    if (member.team !== null && !team) throw new Error(`No demo team ${member.team}`);
    const joined = addDays(today, -member.joinedDaysAgo);
    const track = new LearningTrack(
      learningPathOf(member, team, personIndex),
      new Rng(`track|${personIndex}`),
    );
    const open = (team?.projects ?? []).filter(
      (project) => OPEN_STATUSES.has(project.status) && project.tasks.length > 0,
    );
    let dayNumber = 0;

    for (let date = firstDay; date <= today; date = addDays(date, 1)) {
      dayNumber += 1;
      const isToday = date === today;
      if (date < joined) continue;
      if (member.status === 'deactivated' && date >= leftOn) continue;
      if (!isToday && (!isWeekday(date) || isHoliday(date))) continue;

      const rng = new Rng(`${personIndex}|${date}`);
      if (!isToday && !rng.chance(member.persona.logs)) continue;

      // The project they are mainly on changes about every two weeks.
      const turn = open.length === 0 ? 0 : (personIndex + Math.floor(dayNumber / 14)) % open.length;
      const projects = [...open.slice(turn), ...open.slice(0, turn)];
      const ctx: DayContext = { rng, member, team, track, projects };

      const blocks =
        !isToday && rng.chance(0.045) ? [leaveBlock(rng)] : workingDay(ctx, date, isToday);
      for (const block of blocks) {
        entries.push({
          person: personIndex,
          date,
          entryType: block.type,
          projectName: block.projectName,
          skillName: block.skillName,
          description: block.description,
          startTime: clock(block.start),
          endTime: clock(block.end),
          minutes: durationMinutes(clock(block.start), clock(block.end)),
          status: block.status,
          notes: block.notes,
          loggedToday: isToday,
        });
      }
    }
  });
  return entries;
}
