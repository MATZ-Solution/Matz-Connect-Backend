import cors from 'cors';
import type { RequestHandler } from 'express';
import helmet from 'helmet';

/** Standard security headers (D23): CSP, HSTS, no sniffing, no framing by other sites. */
export function securityHeaders(options: { enforceHttps: boolean }): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:'],
        'font-src': ["'self'", 'data:'],
        // Upgrading requests only makes sense once the site is served over HTTPS.
        'upgrade-insecure-requests': options.enforceHttps ? [] : null,
      },
    },
  });
}

/**
 * Keeps every API reply out of browser and shared caches: it is per-person data (NFR08). Without
 * this, a host such as Vercel stamps replies `public`, which is wrong for anything behind sign-in.
 */
export function neverCache(): RequestHandler {
  return (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  };
}

/** Accepts cross-origin requests only from the app's own address (D23). */
export function corsPolicy(appOrigin: string): RequestHandler {
  return cors({ origin: [appOrigin], credentials: true });
}

/**
 * Redirects plain HTTP to HTTPS (CI01). The target is built from the configured app address,
 * never from the request's Host header, so the redirect cannot be pointed at another site.
 */
export function redirectToHttps(appOrigin: string, exemptPaths: readonly string[]): RequestHandler {
  const host = new URL(appOrigin).host;
  return (req, res, next) => {
    if (req.secure || exemptPaths.includes(req.path)) {
      next();
      return;
    }
    res.redirect(301, `https://${host}${req.originalUrl}`);
  };
}
