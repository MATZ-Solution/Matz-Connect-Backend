import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Local test settings such as TEST_MONGODB_URI (see .env.example). CI runs without this file.
if (existsSync('.env.test')) process.loadEnvFile('.env.test');

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/setup/global-setup.ts'],
    // Without TEST_MONGODB_URI, the first run downloads a MongoDB binary for the test database.
    hookTimeout: 120_000,
    testTimeout: 20_000,
  },
});
