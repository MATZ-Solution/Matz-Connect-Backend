/**
 * Development helper: runs a persistent single-node MongoDB replica set on 127.0.0.1:27017 as an
 * ordinary program in this terminal. No installer, no Windows service and no Administrator are
 * needed, and the data (apps/api/.data/mongodb) survives restarts. Stop it with Ctrl+C.
 *
 *   npm run db:dev                  (leave it running)
 *   npm run db:init-replica-set     (once, from a second terminal)
 *
 * The mongod program comes from mongodb-memory-server, so MONGOMS_VERSION and
 * MONGOMS_DOWNLOAD_DIR in apps/api/.env.test choose which one runs. A computer with a CPU older
 * than 2013 needs MongoDB 4.4 (see "Older CPUs" in the README).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { MongoBinary } from 'mongodb-memory-server';

const PORT = 27017;
const REPLICA_SET = 'rs0';

const dataDir = path.resolve('.data', 'mongodb');
const logPath = path.resolve('.data', 'mongod.log');
mkdirSync(dataDir, { recursive: true });

/**
 * mongod catches the CPU fault itself and exits with its own code (14), so the Windows error
 * (0xC000001D, "illegal instruction") is only in its log. Look at this run's part of the log.
 */
function stoppedOnMissingCpuInstruction(): boolean {
  try {
    const log = readFileSync(logPath, 'utf8');
    const thisRun = Math.max(log.lastIndexOf('"msg":"MongoDB starting"'), 0);
    return log.includes('"exceptionString":"0xC000001D"', thisRun);
  } catch {
    return false;
  }
}

const mongod = await MongoBinary.getPath();
console.log(`MongoDB: ${mongod}`);
console.log(`Data:    ${dataDir}`);
console.log(`Log:     ${logPath}`);
console.log(`Address: 127.0.0.1:${PORT}, replica set "${REPLICA_SET}". Press Ctrl+C to stop.`);

const child = spawn(
  mongod,
  [
    ...['--dbpath', dataDir, '--port', String(PORT), '--bind_ip', '127.0.0.1'],
    ...['--replSet', REPLICA_SET, '--logpath', logPath, '--logappend'],
  ],
  { stdio: 'inherit' },
);

// Ctrl+C reaches mongod too, and it then shuts down cleanly. Wait for that instead of exiting first,
// but stop it by force if it has not finished after 15 seconds, so this never hangs.
process.on('SIGINT', () => {
  setTimeout(() => child.kill(), 15_000);
});

child.once('error', (error) => {
  console.error(`Could not start MongoDB: ${error.message}`);
  process.exit(1);
});
child.once('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(
      stoppedOnMissingCpuInstruction()
        ? 'MongoDB stopped because this computer’s CPU lacks an instruction it needs (0xC000001D).\n' +
            'MongoDB 5.0 and newer need a 2013-or-newer CPU. Set MONGOMS_VERSION=4.4.29 in apps/api/.env.test\n' +
            '(README, "Older CPUs"), or use MongoDB Atlas.'
        : `MongoDB stopped with exit code ${code}. See ${logPath}.`,
    );
  }
  process.exit(code ?? 1);
});
