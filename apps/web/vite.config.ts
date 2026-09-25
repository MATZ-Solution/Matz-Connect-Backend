import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET lets the dev server reach an API on another port or machine.
  const env = loadEnv(mode, import.meta.dirname, '');
  const apiTarget = env.API_PROXY_TARGET ?? 'http://localhost:4000';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      // Same-origin requests in development, as in production where the API serves the app.
      proxy: { '/api': { target: apiTarget, changeOrigin: false } },
    },
    build: { sourcemap: true },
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
