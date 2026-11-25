import mongoose from 'mongoose';

export async function connectDatabase(
  uri: string,
  options: { dbName?: string; maxPoolSize?: number | undefined } = {},
): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    ...(options.dbName ? { dbName: options.dbName } : {}),
    ...(options.maxPoolSize ? { maxPoolSize: options.maxPoolSize } : {}),
    serverSelectionTimeoutMS: 10_000,
  });
  await retireLegacyIndexes();
}

const NAMESPACE_NOT_FOUND = 26;

/**
 * DEC-032: skill names used to be unique across the company, by an index on `name` alone. They are
 * now unique per owner, so that old index has to go or two employees could never share a name.
 * Creating indexes never removes one, so it is dropped here; once gone this only reads the list.
 */
async function retireLegacyIndexes(): Promise<void> {
  const skills = mongoose.connection.db?.collection('skills');
  if (!skills) return;
  try {
    const keys = Object.entries((await skills.indexes()).filter((index) => index.unique));
    const legacy = keys.find(([, index]) => JSON.stringify(index.key) === '{"name":1}');
    if (legacy?.[1].name) await skills.dropIndex(legacy[1].name);
  } catch (error) {
    // A fresh database has no skills collection yet, and so nothing to retire.
    if ((error as { code?: number }).code === NAMESPACE_NOT_FOUND) return;
    // Anything else must not stop the app starting; only sharing a skill name would be affected.
    console.warn('Could not retire the old skill-name index:', error);
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

/** Creates every registered model's collection and indexes (unique rules depend on them). */
export async function ensureIndexes(): Promise<void> {
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
}

export async function isDatabaseReachable(): Promise<boolean> {
  try {
    const db = mongoose.connection.db;
    if (!db) return false;
    await db.admin().ping();
    return true;
  } catch {
    return false;
  }
}
