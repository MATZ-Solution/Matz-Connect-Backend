import path from 'node:path';
import express, { type Router } from 'express';

/**
 * Serves the built web app from the API's own address, so the refresh cookie can stay
 * SameSite=Strict and no cross-origin access is needed in production.
 * Unknown paths return index.html, letting the web app's router handle them.
 */
export function serveWebApp(distDir: string): Router {
  const root = path.resolve(distDir);
  const router = express.Router();

  router.use(
    express.static(root, {
      index: false,
      setHeaders: (res, filePath) => {
        // Vite fingerprints files in /assets, so they can be cached for good.
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );

  router.get('/{*path}', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(root, 'index.html'));
  });

  return router;
}
