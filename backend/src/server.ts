import { createApp } from './app.js';
import { ConfigError, loadConfig } from './config/env.js';
import { createContainer } from './container.js';
import { connectDatabase, disconnectDatabase } from './database/connection.js';
import { createLogger } from './utils/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const logger = createLogger(config);

  await connectDatabase(config.database.uri, { maxPoolSize: config.database.maxPoolSize });
  const app = createApp(createContainer({ config, logger }));
  const server = app.listen(config.server.port, () => {
    logger.info({ port: config.server.port, env: config.env }, 'MATZ Daily Log API listening');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0));
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error: unknown) => {
  console.error(error instanceof ConfigError ? error.message : error);
  process.exit(1);
});
