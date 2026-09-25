// Runs the Playwright CLI with everything it downloads kept inside the project: browsers in
// node_modules, not the user profile, and downloads staged in node_modules/.cache, not the system
// temp folder. Usage: node run-playwright.mjs <playwright arguments>
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const env = {
  ...process.env,
  PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH ?? '0',
};

if (process.argv[2] === 'install') {
  const staging = fileURLToPath(
    new URL('../node_modules/.cache/playwright-download', import.meta.url),
  );
  mkdirSync(staging, { recursive: true });
  env.TEMP = env.TMP = env.TMPDIR = staging;
  // The browser download can be slow to start on some connections.
  env.PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT ??= '180000';
}

const cli = require.resolve('@playwright/test/cli');
const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit', env });
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
