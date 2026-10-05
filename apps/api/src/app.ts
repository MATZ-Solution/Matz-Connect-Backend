import { API_BASE_PATH } from '@matz/shared';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import type { Container } from './container.js';
import { Errors } from './core/errors.js';
import { createErrorHandler } from './core/http/error-handler.js';
import { createRequestLogger } from './core/http/request-logger.js';
import { mountRoutes } from './core/http/route.js';
import { corsPolicy, neverCache, redirectToHttps, securityHeaders } from './core/http/security.js';
import { serveWebApp } from './core/http/web-app.js';

const JSON_BODY_LIMIT = '100kb';

/** Builds the Express app. Middleware order matters: each layer relies on the ones before it. */
export function createApp(container: Container): Express {
  const { config } = container;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.server.trustProxy);

  app.use(createRequestLogger(container.logger));
  if (config.server.enforceHttps) {
    app.use(redirectToHttps(config.app.origin, [`${API_BASE_PATH}/health`]));
  }
  app.use(securityHeaders({ enforceHttps: config.server.enforceHttps }));
  app.use(API_BASE_PATH, neverCache());
  app.use(API_BASE_PATH, corsPolicy(config.app.origin));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  const api = express.Router();
  mountRoutes(api, container.routes, container.guards);
  api.use(() => {
    throw Errors.notFound('No API route matches this request.');
  });
  app.use(API_BASE_PATH, api);

  if (config.server.webDistDir) app.use(serveWebApp(config.server.webDistDir));

  app.use(createErrorHandler());
  return app;
}
