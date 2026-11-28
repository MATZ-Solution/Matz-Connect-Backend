import { readdirSync } from 'node:fs';
import path from 'node:path';
import express, { type Response, type Router } from 'express';
import { Errors } from '../utils/errors.js';

/** The copies the web build writes beside each text file (NFR02), best first. */
const ENCODINGS = [
  { name: 'br', suffix: '.br' },
  { name: 'gzip', suffix: '.gz' },
] as const;

/** Vite fingerprints files in /assets, so they can be cached for good. */
function setCacheHeaders(res: Response, relativePath: string): void {
  if (relativePath.startsWith('assets/')) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
}

/** Every file in the build, as "assets/index-abc.js" paths, read once at start-up. */
function buildFiles(root: string): ReadonlySet<string> {
  return new Set(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'),
      ),
  );
}

/**
 * Serves the built web app from the API's own address, so the refresh cookie can stay
 * SameSite=Strict and no cross-origin access is needed in production.
 *
 * Browsers that accept Brotli or gzip get the copy compressed at build time: about a quarter of
 * the bytes, which is what lets New Log Entry open within 2.5 s on a phone over 4G (NFR02).
 * Only files found in the build at start-up are ever served this way, so a crafted path cannot
 * reach anything else. Unknown paths return index.html, letting the web app's router handle them.
 */
export function serveWebApp(distDir: string): Router {
  const root = path.resolve(distDir);
  const files = buildFiles(root);
  const router = express.Router();

  // SR-03: source maps stay on the server. They would publish the app's original source.
  router.use((req, _res, next) => {
    next(req.path.endsWith('.map') ? Errors.notFound() : undefined);
  });

  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const relativePath = req.path.slice(1);
    const available = ENCODINGS.filter(({ suffix }) => files.has(relativePath + suffix));
    if (available.length === 0) return next();

    // The response depends on Accept-Encoding, whichever copy is sent.
    res.vary('Accept-Encoding');
    // Our preference decides between encodings the browser accepts equally: Brotli is smaller.
    const encoding = available.find(({ name }) => req.acceptsEncodings(name) === name);
    if (!encoding) return next();

    res.setHeader('Content-Encoding', encoding.name);
    res.type(path.extname(relativePath));
    setCacheHeaders(res, relativePath);
    res.sendFile(path.join(root, relativePath + encoding.suffix), (error) => {
      if (error) next(error);
    });
  });

  router.use(
    express.static(root, {
      index: false,
      // The Android app proves it belongs to this site with /.well-known/assetlinks.json (DEC-034).
      dotfiles: 'allow',
      setHeaders: (res, filePath) => {
        setCacheHeaders(res, path.relative(root, filePath).split(path.sep).join('/'));
      },
    }),
  );

  router.get('/{*path}', (req, res, next) => {
    // A missing script is "not found", never the page, so an old tab knows to reload (DEC-044).
    if (req.path.startsWith('/assets/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(root, 'index.html'));
  });

  return router;
}
