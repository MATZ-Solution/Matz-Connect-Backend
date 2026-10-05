/**
 * The API as a Vercel Function (DEC-026): Vercel calls the default export for every /api request,
 * through the one-line entry in /api/index.js. server.ts is the same app as an ordinary server.
 */
import { createApp } from './app.js';
import { ConfigError, loadConfig } from './config/env.js';
import { createContainer } from './container.js';
import { connectDatabase } from './core/db/connection.js';
import {
  createServerlessHandler,
  leaveBodyToExpress,
  vercelBackground,
} from './core/http/serverless.js';
import { createLogger } from './core/logger.js';

const handler = createServerlessHandler(
  async () => {
    const config = loadConfig(process.env);
    const logger = createLogger(config);
    await connectDatabase(config.database.uri, { maxPoolSize: config.database.maxPoolSize });
    return createApp(createContainer({ config, logger, background: vercelBackground }));
  },
  (error) => {
    // The platform's log is where a deployer looks, so the reason is spelled out there.
    console.error(
      'MATZ Daily Log could not start:',
      error instanceof ConfigError ? error.message : error,
    );
  },
);

export default leaveBodyToExpress(handler);
