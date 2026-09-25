import { todayIn, type Role } from '@matz/shared';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import {
  connectDatabase,
  disconnectDatabase,
  ensureIndexes,
} from '../apps/api/src/core/db/connection.js';
import { PasswordHasher } from '../apps/api/src/core/security/password-hasher.js';
import { EmployeeModel } from '../apps/api/src/modules/employees/employee.model.js';
import { LogEntryModel } from '../apps/api/src/modules/entries/log-entry.model.js';
import { ProjectModel } from '../apps/api/src/modules/projects/project.model.js';
import { SkillModel } from '../apps/api/src/modules/skills/skill.model.js';
import { TeamModel } from '../apps/api/src/modules/teams/team.model.js';
import {
  E2E_BASE_URL,
  E2E_DATABASE_SUFFIX,
  E2E_PORT,
  SEEDED,
  publishUsers,
  type E2eUsers,
} from './support/environment.js';

const COMPANY_TIMEZONE = 'Asia/Karachi';
const DATABASE_NAME = 'matz_e2e';
const SERVER_ENTRY = fileURLToPath(new URL('../apps/api/dist/server.js', import.meta.url));
const WEB_DIST = fileURLToPath(new URL('../apps/web/dist', import.meta.url));
const SERVER_START_TIMEOUT_MS = 60_000;
/** Fast hashing: these throwaway accounts only need to verify, not to resist attack. */
const TEST_BCRYPT_COST = 4;

const randomSecret = (bytes: number) => randomBytes(bytes).toString('base64url');

function e2eUsers(): E2eUsers {
  const user = (role: string, name: string) => ({
    name,
    email: `${role}@e2e.matz.invalid`,
    password: randomSecret(12),
  });
  return {
    admin: user('admin', 'Eve Admin'),
    lead: user('lead', 'Lena Lead'),
    employee: user('employee', 'Emil Employee'),
  };
}

/** A small, known organisation: one team, its lead and an employee with today's work logged. */
async function seed(users: E2eUsers): Promise<void> {
  const database = mongoose.connection.db;
  if (!database?.databaseName.endsWith(E2E_DATABASE_SUFFIX)) {
    throw new Error(`The E2E database name must end in "${E2E_DATABASE_SUFFIX}".`);
  }
  // Clearing documents, not dropping the database, keeps the collections and their indexes.
  const collections = await database.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
  await ensureIndexes();

  const hasher = new PasswordHasher(TEST_BCRYPT_COST);
  const today = todayIn(COMPANY_TIMEZONE);
  const team = await TeamModel.create({ name: SEEDED.team, status: 'active' });
  const secondProject = await ProjectModel.create({
    name: SEEDED.secondProject,
    teamId: team._id,
    status: 'active',
  });
  const project = await ProjectModel.create({
    name: SEEDED.project,
    teamId: team._id,
    status: 'active',
  });
  const skill = await SkillModel.create({
    name: SEEDED.skill,
    category: 'MERN / Dev',
    status: 'active',
  });

  const account = async (
    user: E2eUsers['admin'],
    role: Role,
    teamId: mongoose.Types.ObjectId | null,
  ) =>
    EmployeeModel.create({
      name: user.name,
      email: user.email,
      passwordHash: await hasher.hash(user.password),
      role,
      teamId,
      status: 'active',
      joinedAt: today,
    });
  await account(users.admin, 'admin', null);
  await account(users.lead, 'team_lead', team._id);
  const employee = await account(users.employee, 'employee', team._id);

  const entry = { employeeId: employee._id, teamId: team._id, date: today, notes: null };
  await LogEntryModel.create([
    {
      ...entry,
      entryType: 'project_work',
      projectId: project._id,
      skillId: null,
      description: 'Built the sign-in page',
      startTime: '09:00',
      endTime: '12:00',
      minutes: 180,
      status: 'completed',
    },
    {
      ...entry,
      entryType: 'project_work',
      projectId: secondProject._id,
      skillId: null,
      description: 'Reviewed the app screens',
      startTime: '12:00',
      endTime: '13:00',
      minutes: 60,
      status: 'in_progress',
    },
    {
      ...entry,
      entryType: 'learning',
      projectId: null,
      skillId: skill._id,
      description: 'React course, hooks module',
      startTime: '13:00',
      endTime: '14:00',
      minutes: 60,
      status: 'completed',
    },
  ]);
}

async function waitUntilHealthy(server: ChildProcess): Promise<void> {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`The API exited with code ${server.exitCode}.`);
    try {
      if ((await fetch(`${E2E_BASE_URL}/api/v1/health`)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The API did not become healthy within ${SERVER_START_TIMEOUT_MS / 1000} s.`);
}

/**
 * Seeds the E2E database and starts the built API, which serves the built web app. Locally, set
 * E2E_MONGODB_URI to a replica-set MongoDB whose database name ends in "e2e"; otherwise, as in CI,
 * a throwaway in-memory replica set is started.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  if (!existsSync(SERVER_ENTRY) || !existsSync(WEB_DIST)) {
    throw new Error('Build the app first: npm run build (or use npm run e2e, which builds it).');
  }

  const replSet = process.env.E2E_MONGODB_URI
    ? null
    : await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: 'wiredTiger' },
        instanceOpts: [{ launchTimeout: 60_000 }],
      });
  const mongoUri = process.env.E2E_MONGODB_URI ?? replSet?.getUri(DATABASE_NAME) ?? '';

  const users = e2eUsers();
  await connectDatabase(mongoUri);
  try {
    await seed(users);
  } finally {
    await disconnectDatabase();
  }
  publishUsers(users);

  const server = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(E2E_PORT),
      MONGODB_URI: mongoUri,
      APP_ORIGIN: E2E_BASE_URL,
      WEB_DIST_DIR: WEB_DIST,
      JWT_ACCESS_SECRET: randomSecret(48),
      MAIL_TRANSPORT: 'console',
      // Every browser project signs in from the same address, many times per run.
      AUTH_RATE_LIMIT_MAX: '1000',
      // Expected refusals (a signed-out page load, a wrong password) would drown the test output.
      LOG_LEVEL: 'error',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  try {
    await waitUntilHealthy(server);
  } catch (error) {
    server.kill();
    await replSet?.stop();
    throw error;
  }

  return async () => {
    server.kill();
    await replSet?.stop();
  };
}
