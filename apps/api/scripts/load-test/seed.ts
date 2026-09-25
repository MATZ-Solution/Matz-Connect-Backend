/**
 * Seeds a load-test database with the NFR03 volume: 100 users and five years of entries (about
 * 625,000). Data is synthetic and deterministic, so every run produces the same database.
 *
 *   LOAD_TEST_MONGODB_URI=mongodb://127.0.0.1:27017/matz_load_test?replicaSet=rs0
 *   LOAD_TEST_PASSWORD=<at least 12 characters>
 *   npm run load:seed -w @matz/api            (add -- --reset to start again)
 *
 * Safety: it only writes to a database whose name ends in "load_test", refuses to run when
 * NODE_ENV is production, and refuses a database that already has data unless --reset is given.
 */
import {
  addDays,
  durationMinutes,
  startOfDayInZone,
  todayIn,
  type CalendarDate,
  type EntryStatus,
  type EntryType,
} from '@matz/shared';
import mongoose, { type Types } from 'mongoose';
import { PasswordHasher } from '../../src/core/security/password-hasher.js';
import { AuditLogModel } from '../../src/modules/audit/audit-log.model.js';
import { EmployeeModel } from '../../src/modules/employees/employee.model.js';
import { LogEntryModel } from '../../src/modules/entries/log-entry.model.js';
import { ProjectModel } from '../../src/modules/projects/project.model.js';
import { SkillModel } from '../../src/modules/skills/skill.model.js';
import { TeamModel } from '../../src/modules/teams/team.model.js';
import {
  LOAD_PROFILE,
  loadTestPassword,
  loadUsers,
  seededRandom,
  type LoadUser,
} from './profile.js';

const DATABASE_SUFFIX = 'load_test';
const COMPANY_TIMEZONE = process.env.COMPANY_TIMEZONE ?? 'Asia/Karachi';
const BCRYPT_COST = Number(process.env.BCRYPT_COST ?? 12);
const INSERT_BATCH = 10_000;

const DAY_START = 9 * 60;
const DAY_MINUTES = 8 * 60;
const SLOT = 15;
/** Share of working days taken as leave, logged as one Leave/Off entry. */
const LEAVE_DAY_SHARE = 0.03;
/** Most days have five entries, some four: about 625,000 entries in total. */
const FIVE_ENTRY_DAY_SHARE = 0.9;

const TYPE_WEIGHTS: readonly [EntryType, number][] = [
  ['project_work', 0.55],
  ['learning', 0.15],
  ['meeting', 0.17],
  ['admin_documentation', 0.09],
  ['bench', 0.04],
];
const STATUS_WEIGHTS: readonly [EntryStatus, number][] = [
  ['completed', 0.7],
  ['in_progress', 0.2],
  ['ongoing', 0.05],
  ['blocked', 0.03],
  ['not_started', 0.02],
];
const DESCRIPTIONS: Readonly<Record<EntryType, readonly string[]>> = {
  project_work: ['Built the feature', 'Fixed review comments', 'Wrote tests', 'Paired on a bug'],
  learning: ['Course module', 'Read the documentation', 'Practice exercises'],
  meeting: ['Stand-up', 'Sprint planning', 'Client call', 'Retrospective'],
  admin_documentation: ['Updated the documentation', 'Timesheets and email'],
  leave_off: ['Annual leave'],
  bench: ['Self-study between projects'],
};
const SKILL_CATEGORIES = ['MERN / Dev', 'AI / ML', 'Cloud', 'Design', 'Soft skills'];

function pick<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('pick() needs at least one item');
  return item;
}

function weighted<T>(random: () => number, weights: readonly [T, number][]): T {
  let roll = random();
  for (const [value, weight] of weights) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  const last = weights.at(-1);
  if (!last) throw new Error('weighted() needs at least one weight');
  return last[0];
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

function isWeekday(date: CalendarDate): boolean {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

/** Consecutive blocks covering the working day, on a 15-minute grid, at least 30 minutes each. */
function dayBlocks(random: () => number, count: number): [number, number][] {
  const bounds = [DAY_START];
  for (let index = 1; index < count; index += 1) {
    const jitter = (random() - 0.5) * 2 * SLOT;
    bounds.push(
      DAY_START + Math.round((DAY_MINUTES * index) / count / SLOT + jitter / SLOT) * SLOT,
    );
  }
  bounds.push(DAY_START + DAY_MINUTES);
  return bounds.slice(1).map((end, index) => [bounds[index] ?? DAY_START, end]);
}

/** A log entry as stored, written straight to the collection for speed. */
interface SeedEntry {
  employeeId: Types.ObjectId;
  teamId: Types.ObjectId | null;
  date: CalendarDate;
  entryType: EntryType;
  projectId: Types.ObjectId | null;
  skillId: Types.ObjectId | null;
  description: string;
  startTime: string;
  endTime: string;
  minutes: number;
  status: EntryStatus;
  notes: null;
  createdAt: Date;
  updatedAt: Date;
  __v: 0;
}

interface Roster {
  teamIds: Types.ObjectId[];
  projectsByTeam: Types.ObjectId[][];
  allProjects: Types.ObjectId[];
  skillIds: Types.ObjectId[];
}

async function seedRoster(
  passwordHash: string,
  startDate: CalendarDate,
): Promise<{
  roster: Roster;
  employeeIds: Types.ObjectId[];
}> {
  const now = new Date();
  const stamps = { createdAt: now, updatedAt: now };
  const teams = await TeamModel.insertMany(
    Array.from({ length: LOAD_PROFILE.teams }, (_, index) => ({
      name: `Load Team ${index + 1}`,
      status: 'active',
      ...stamps,
    })),
  );
  const teamIds = teams.map((team) => team._id);
  const projectsByTeam = await Promise.all(
    teamIds.map(async (teamId, teamIndex) => {
      const projects = await ProjectModel.insertMany(
        Array.from({ length: LOAD_PROFILE.projectsPerTeam }, (_, index) => ({
          name: `Load Project ${teamIndex + 1}.${index + 1}`,
          teamId,
          // The last project of each team is closed, as some always are (D14).
          status: index === LOAD_PROFILE.projectsPerTeam - 1 ? 'completed' : 'active',
          ...stamps,
        })),
      );
      return projects.map((project) => project._id);
    }),
  );
  const skills = await SkillModel.insertMany(
    Array.from({ length: LOAD_PROFILE.skills }, (_, index) => ({
      name: `Load Skill ${index + 1}`,
      category: SKILL_CATEGORIES[index % SKILL_CATEGORIES.length],
      status: 'active',
      ...stamps,
    })),
  );
  const employees = await EmployeeModel.insertMany(
    loadUsers().map((user) => ({
      name: user.name,
      email: user.email,
      passwordHash,
      role: user.role,
      teamId: user.team === null ? null : teamIds[user.team],
      status: 'active',
      joinedAt: startDate,
      ...stamps,
    })),
  );
  return {
    roster: {
      teamIds,
      projectsByTeam,
      allProjects: projectsByTeam.flat(),
      skillIds: skills.map((skill) => skill._id),
    },
    employeeIds: employees.map((employee) => employee._id),
  };
}

/** One user's five years of entries, built lazily so memory stays flat. */
function* userEntries(
  user: LoadUser,
  employeeId: Types.ObjectId,
  roster: Roster,
  dates: readonly CalendarDate[],
): Generator<SeedEntry> {
  const random = seededRandom(user.index + 1);
  const teamId = user.team === null ? null : (roster.teamIds[user.team] ?? null);
  const ownProjects =
    user.team === null ? roster.allProjects : (roster.projectsByTeam[user.team] ?? []);
  // D02: a learner works on one skill for a while, and marks the last session Completed.
  let skillId = pick(random, roster.skillIds);
  let sessionsLeft = 5 + Math.floor(random() * 20);

  for (const date of dates) {
    const createdAt = new Date(
      startOfDayInZone(date, COMPANY_TIMEZONE).getTime() + 17.5 * 3_600_000,
    );
    const blocks =
      random() < LEAVE_DAY_SHARE
        ? null
        : dayBlocks(random, random() < FIVE_ENTRY_DAY_SHARE ? 5 : 4);

    const entries: [EntryType, number, number][] = blocks
      ? blocks.map(([start, end]) => [weighted(random, TYPE_WEIGHTS), start, end])
      : [['leave_off', DAY_START, DAY_START + DAY_MINUTES]];

    for (const [entryType, start, end] of entries) {
      let status = weighted(random, STATUS_WEIGHTS);
      let entrySkill: Types.ObjectId | null = null;
      if (entryType === 'learning') {
        entrySkill = skillId;
        sessionsLeft -= 1;
        status = sessionsLeft <= 0 ? 'completed' : 'in_progress';
        if (sessionsLeft <= 0) {
          skillId = pick(random, roster.skillIds);
          sessionsLeft = 5 + Math.floor(random() * 20);
        }
      }
      const project =
        entryType === 'project_work'
          ? pick(
              random,
              random() < 0.85 && ownProjects.length > 0 ? ownProjects : roster.allProjects,
            )
          : null;
      const startTime = clock(start);
      const endTime = clock(end);
      yield {
        employeeId,
        teamId,
        date,
        entryType,
        projectId: project,
        skillId: entrySkill,
        description: pick(random, DESCRIPTIONS[entryType]),
        startTime,
        endTime,
        minutes: durationMinutes(startTime, endTime),
        status: entryType === 'leave_off' || entryType === 'bench' ? 'completed' : status,
        notes: null,
        createdAt,
        updatedAt: createdAt,
        __v: 0,
      };
    }
  }
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Never seed load-test data in production.');
  const uri = process.env.LOAD_TEST_MONGODB_URI;
  if (!uri) throw new Error('Set LOAD_TEST_MONGODB_URI to the load-test database.');
  const reset = process.argv.includes('--reset');
  const password = loadTestPassword();

  // Indexes are built after the bulk insert, which is much faster than maintaining them during it.
  mongoose.set('autoIndex', false);
  await mongoose.connect(uri);
  try {
    const database = mongoose.connection.db;
    if (!database?.databaseName.endsWith(DATABASE_SUFFIX)) {
      throw new Error(
        `The database name must end in "${DATABASE_SUFFIX}", so real data is never touched.`,
      );
    }
    if (reset) {
      await database.dropDatabase();
    } else if ((await EmployeeModel.estimatedDocumentCount()) > 0) {
      throw new Error(`${database.databaseName} already has data. Add --reset to start again.`);
    }

    const today = todayIn(COMPANY_TIMEZONE);
    const startDate = addDays(today, -365 * LOAD_PROFILE.years);
    const dates: CalendarDate[] = [];
    // Up to yesterday, so the load run can log today's entries without overlaps.
    for (let date = startDate; date < today; date = addDays(date, 1)) {
      if (isWeekday(date)) dates.push(date);
    }

    console.log(`Hashing the shared password (bcrypt cost ${BCRYPT_COST})…`);
    const passwordHash = await new PasswordHasher(BCRYPT_COST).hash(password);
    const { roster, employeeIds } = await seedRoster(passwordHash, startDate);

    const started = Date.now();
    let inserted = 0;
    let batch: SeedEntry[] = [];
    const flush = async () => {
      if (batch.length === 0) return;
      await LogEntryModel.collection.insertMany(batch, { ordered: false });
      inserted += batch.length;
      batch = [];
    };
    for (const user of loadUsers()) {
      const employeeId = employeeIds[user.index];
      if (!employeeId) throw new Error(`No employee for user ${user.index}`);
      for (const entry of userEntries(user, employeeId, roster, dates)) {
        batch.push(entry);
        if (batch.length >= INSERT_BATCH) await flush();
      }
      if ((user.index + 1) % 10 === 0)
        console.log(`  ${user.index + 1} users, ${inserted} entries`);
    }
    await flush();

    console.log('Building indexes…');
    await Promise.all(
      [TeamModel, ProjectModel, SkillModel, EmployeeModel, LogEntryModel, AuditLogModel].map(
        (model) => model.syncIndexes(),
      ),
    );
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(
      `Seeded ${employeeIds.length} users and ${inserted} entries (${dates.length} working days) in ${seconds} s.`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
