/**
 * Development helper: initiates a single-node replica set on a local MongoDB, which the app needs
 * for transactions. Start mongod with a replica set name first (on Windows, run
 * scripts/windows/enable-mongodb-replica-set.ps1 as Administrator). Safe to run repeatedly.
 *   npm run db:init-replica-set
 */
import mongoose from 'mongoose';

const DEFAULT_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0';

async function main(): Promise<void> {
  const uri = new URL(process.env.MONGODB_URI ?? DEFAULT_URI);
  const host = uri.host;
  const replicaSetName = uri.searchParams.get('replicaSet') ?? 'rs0';

  const client = new mongoose.mongo.MongoClient(`mongodb://${host}/?directConnection=true`);
  await client.connect();
  try {
    const admin = client.db('admin');
    try {
      const status = await admin.command({ replSetGetStatus: 1 });
      console.log(`Replica set "${String(status.set)}" is already initiated on ${host}.`);
    } catch (error) {
      const notInitiated =
        error instanceof mongoose.mongo.MongoServerError && error.codeName === 'NotYetInitialized';
      if (!notInitiated) throw error;
      await admin.command({
        replSetInitiate: { _id: replicaSetName, members: [{ _id: 0, host }] },
      });
      console.log(`Initiated replica set "${replicaSetName}" on ${host}.`);
    }
  } finally {
    await client.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
