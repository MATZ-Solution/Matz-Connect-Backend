/**
 * One-time setup (ADM15, D22): creates the first Admin from FIRST_ADMIN_NAME and
 * FIRST_ADMIN_EMAIL, then emails them an invitation to set their password.
 *   npm run setup:admin
 */
import { ConfigError, loadConfig } from '../config/env.js';
import { createContainer } from '../container.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { createLogger } from '../utils/logger.js';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const logger = createLogger(config);
  const name = process.env.FIRST_ADMIN_NAME;
  const email = process.env.FIRST_ADMIN_EMAIL;
  if (!name || !email) {
    throw new ConfigError(['FIRST_ADMIN_NAME and FIRST_ADMIN_EMAIL must both be set']);
  }

  await connectDatabase(config.database.uri);
  try {
    const { firstAdmin } = createContainer({ config, logger }).services;
    const result = await firstAdmin.ensure({ name, email });

    const messages = {
      created: `Created the first Admin account for ${email}.`,
      invitation_resent: `The first Admin (${email}) has not set a password yet; the invitation was sent again.`,
      already_exists: 'An Admin account already exists, so nothing was changed.',
    } as const;
    logger.info(messages[result.outcome]);

    if (result.emailSent === false) {
      logger.error(
        'The invitation email could not be sent. Check the SMTP settings and run this again.',
      );
      process.exitCode = 1;
    }
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof ConfigError ? error.message : error);
  process.exitCode = 1;
});
