/**
 * Runs the demo with a throwaway MongoDB, so a laptop needs no MongoDB install. The database
 * lives only while this runs, and starts from fresh demo data each time.
 *
 *   npm run demo:local            (settings and DEMO_PASSWORD come from apps/api/.env.demo)
 *
 * On a CPU older than 2013, MongoDB 5.0 and newer cannot run. Pin MongoDB 4.4 with
 * MONGOMS_VERSION in apps/api/.env.test, which this script reads (README, "Older CPUs").
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const DATABASE = 'matz_demo';
/**
 * Checkpoints as rarely as MongoDB allows (hourly): nothing here needs durability, so this saves
 * disk writes. It does not protect a CPU older than 2013, where MongoDB 5.0+ still stops on
 * larger writes (README, "Older CPUs").
 */
const CHECKPOINT_SECONDS = '3600';

function run(script: string, env: NodeJS.ProcessEnv): ChildProcess {
  return spawn(process.execPath, ['--env-file-if-exists=.env.demo', script], {
    env,
    stdio: 'inherit',
  });
}

const finished = (child: ChildProcess) =>
  new Promise<number>((resolve) => child.once('exit', (code) => resolve(code ?? 1)));

const database = await MongoMemoryReplSet.create({
  replSet: { count: 1, storageEngine: 'wiredTiger' },
  instanceOpts: [{ args: ['--syncdelay', CHECKPOINT_SECONDS] }],
});
// A variable set here wins over the same one in .env.demo.
const env = { ...process.env, MONGODB_URI: database.getUri(DATABASE) };

let stopping = false;
async function stop(exitCode: number): Promise<void> {
  if (stopping) return;
  stopping = true;
  await database.stop();
  process.exit(exitCode);
}

const seedExit = await finished(run('dist/scripts/seed-demo.js', env));
if (seedExit !== 0) await stop(seedExit);

const server = run('dist/server.js', env);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.kill();
  });
}
await stop(await finished(server));
