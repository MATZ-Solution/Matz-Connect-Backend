import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const brotli = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

/** Text files worth compressing; images and fonts are compressed already. */
const COMPRESSIBLE = /\.(?:js|css|html|svg|json)$/;
/** Below this size the saving is smaller than the cost of an extra file. */
const MIN_COMPRESS_BYTES = 1024;

/**
 * NFR02: writes a Brotli (.br) and a gzip (.gz) copy beside each text file of the build, at the
 * strongest settings, once. The API sends them to browsers that accept them, so a first visit
 * transfers about a quarter of the bytes and the server spends no CPU compressing.
 */
function precompress(): Plugin {
  return {
    name: 'matz:precompress',
    apply: 'build',
    async writeBundle(options, bundle) {
      const outDir = options.dir ?? 'dist';
      const files = Object.keys(bundle).filter((fileName) => COMPRESSIBLE.test(fileName));
      await Promise.all(
        files.map(async (fileName) => {
          const filePath = path.join(outDir, fileName);
          const content = await readFile(filePath);
          if (content.length < MIN_COMPRESS_BYTES) return;
          const [br, gz] = await Promise.all([
            brotli(content, {
              params: {
                [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
                [constants.BROTLI_PARAM_SIZE_HINT]: content.length,
              },
            }),
            gzipAsync(content, { level: constants.Z_BEST_COMPRESSION }),
          ]);
          await Promise.all([writeFile(`${filePath}.br`, br), writeFile(`${filePath}.gz`, gz)]);
        }),
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET lets the dev server reach an API on another port or machine.
  const env = loadEnv(mode, import.meta.dirname, '');
  const apiTarget = env.API_PROXY_TARGET ?? 'http://localhost:4000';

  return {
    plugins: [react(), precompress()],
    // DEC-018: one COMPANY_NAME setting names the company in both the API and the web app.
    define: { 'import.meta.env.VITE_COMPANY_NAME': JSON.stringify(env.COMPANY_NAME ?? '') },
    server: {
      port: 5173,
      strictPort: true,
      // Same-origin requests in development, as in production where the API serves the app.
      proxy: { '/api': { target: apiTarget, changeOrigin: false } },
    },
    // SR-03: maps are built for reading production stack traces, but the published files do not
    // point to them, and the API does not serve them.
    build: { sourcemap: 'hidden' },
    test: {
      environment: 'jsdom',
      setupFiles: ['src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      // Page tests render the whole app and fill in forms; allow for parallel runs on slow machines.
      testTimeout: 15_000,
    },
  };
});
