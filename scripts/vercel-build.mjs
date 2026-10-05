/**
 * Vercel's build (DEC-026): builds the shared package, the API (a Vercel Function imports it from
 * apps/api/dist) and the web app (served as static files from apps/web/dist), then removes from
 * the static files what must not be published there.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const isWindows = process.platform === 'win32';

function npm(...args) {
  execFileSync(isWindows ? 'npm.cmd' : 'npm', args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
  });
}

npm('run', 'build:shared');
npm('run', 'build', '-w', '@matz/api');
npm('run', 'build', '-w', '@matz/web');

// Source maps would publish the app's original source (SR-03, which the API enforces when it
// serves the app itself). The Brotli and gzip copies are for that server too; Vercel's CDN
// compresses by itself, and they would only sit there as extra downloadable files.
const staticRoot = path.join(root, 'apps', 'web', 'dist');
const unwanted = /\.(map|br|gz)$/;
let removed = 0;
for (const entry of readdirSync(staticRoot, { recursive: true, withFileTypes: true })) {
  if (entry.isFile() && unwanted.test(entry.name)) {
    rmSync(path.join(entry.parentPath, entry.name));
    removed += 1;
  }
}
console.log(`Removed ${removed} source map and precompressed files from the static output.`);

for (const expected of ['apps/web/dist/index.html', 'apps/api/dist/vercel.js']) {
  if (!existsSync(path.join(root, expected))) {
    throw new Error(`The build did not produce ${expected}.`);
  }
}
