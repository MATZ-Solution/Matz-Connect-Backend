import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUri: string;
  }
}

/**
 * Tests need a replica set, because transactions (used by the audit log and the D21 safety
 * rules) require one. Locally, set TEST_MONGODB_URI (in apps/api/.env.test) to a replica-set
 * MongoDB; otherwise, as in CI, a throwaway in-memory replica set is started.
 * Each test file then works in its own database on that server.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const externalUri = process.env.TEST_MONGODB_URI;
  if (externalUri) {
    project.provide('mongoUri', externalUri);
    return () => Promise.resolve();
  }

  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    // The first launch can be slow while antivirus software scans the new binary.
    instanceOpts: [{ launchTimeout: 60_000 }],
  });
  project.provide('mongoUri', replSet.getUri());
  return async () => {
    await replSet.stop();
  };
}
