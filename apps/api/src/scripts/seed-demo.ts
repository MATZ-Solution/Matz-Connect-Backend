/**
 * Fills a demo database with the made-up company in demo/demo-company.ts, for previews and
 * sales demos. Every account shares DEMO_PASSWORD.
 *
 *   MONGODB_URI=…/matz_demo   DEMO_PASSWORD=<at least 8 characters>   (plus the usual settings)
 *   npm run demo:seed -w @matz/api            (add -- --reset to start again with fresh dates)
 *
 * Safety: it only writes to a database whose name ends in "demo", so real data is never
 * touched, and it leaves a database that already has people in it alone unless --reset is given.
 */
import { passwordSchema } from '@matz/shared';
import mongoose from 'mongoose';
import { ConfigError, loadConfig } from '../config/env.js';
import { connectDatabase, disconnectDatabase, ensureIndexes } from '../core/db/connection.js';
import { createLogger } from '../core/logger.js';
import { PasswordHasher } from '../core/security/password-hasher.js';
import { EmployeeModel } from '../modules/employees/employee.model.js';
import { DEMO_SIGN_INS } from './demo/demo-company.js';
import { seedDemoCompany } from './demo/seed-demo-company.js';

const DATABASE_SUFFIX = 'demo';

/** Empties every collection, keeping the indexes. Needs only read and write access. */
async function clearDatabase(): Promise<void> {
  const database = mongoose.connection.db;
  if (!database) throw new Error('Not connected to a database');
  const collections = await database.listCollections({}, { nameOnly: true }).toArray();
  await Promise.all(
    collections
      .filter((collection) => !collection.name.startsWith('system.'))
      .map((collection) => database.collection(collection.name).deleteMany({})),
  );
}

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const logger = createLogger(config);
  const password = passwordSchema.safeParse(process.env.DEMO_PASSWORD ?? '');
  if (!password.success) {
    throw new ConfigError([
      `DEMO_PASSWORD: ${password.error.issues[0]?.message ?? 'Set a password for the demo accounts'}`,
    ]);
  }

  await connectDatabase(config.database.uri);
  try {
    const name = mongoose.connection.db?.databaseName ?? '';
    if (!name.endsWith(DATABASE_SUFFIX)) {
      throw new ConfigError([
        `MONGODB_URI: the database name must end in "${DATABASE_SUFFIX}" (it is "${name}"), so real data is never touched`,
      ]);
    }
    if (process.argv.includes('--reset')) {
      await clearDatabase();
    } else if ((await EmployeeModel.estimatedDocumentCount()) > 0) {
      logger.info(
        `${name} already has demo data, so nothing was changed. Use --reset to refresh it.`,
      );
      return;
    }

    await ensureIndexes();
    const passwordHash = await new PasswordHasher(config.auth.bcryptCost).hash(password.data);
    const result = await seedDemoCompany({
      passwordHash,
      timeZone: config.app.companyTimezone,
      now: new Date(),
    });
    logger.info(
      `Seeded ${name} with ${result.people} people and ${result.entries} entries. Sign in as ` +
        `${Object.values(DEMO_SIGN_INS).join(', ')} with DEMO_PASSWORD.`,
    );
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof ConfigError ? error.message : error);
  process.exitCode = 1;
});
