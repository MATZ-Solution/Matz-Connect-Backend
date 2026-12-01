import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import mongoose from 'mongoose';
import { pino } from 'pino';
import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadConfig, type AppConfig } from '../../src/config/env.js';
import { createContainer, type Container } from '../../src/container.js';
import type { BackgroundRunner } from '../../src/utils/background.js';
import { connectDatabase, ensureIndexes } from '../../src/database/connection.js';
import type { Clock } from '../../src/utils/clock.js';
import type { MailMessage, Mailer } from '../../src/services/mail/mailer.js';
import type { PushGateway, PushMessage, PushTarget } from '../../src/services/push/push-gateway.js';

export const TEST_ENV: Readonly<Record<string, string>> = {
  NODE_ENV: 'test',
  APP_ORIGIN: 'http://localhost:5173',
  JWT_ACCESS_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
  BCRYPT_COST: '4',
  LOG_LEVEL: 'silent',
  MAIL_TRANSPORT: 'console',
  AUTH_RATE_LIMIT_MAX: '10000',
};

/** A clock the tests can move forward to exercise expiry rules. */
export class TestClock implements Clock {
  private current = new Date();

  now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }

  set(instant: Date): void {
    this.current = new Date(instant);
  }
}

/** Keeps sent emails in memory, and can simulate an SMTP failure (ERR11). */
export class RecordingMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  failNextSends = false;

  send(message: MailMessage): Promise<void> {
    if (this.failNextSends) return Promise.reject(new Error('SMTP connection refused'));
    this.sent.push(message);
    return Promise.resolve();
  }

  lastTo(email: string): MailMessage | undefined {
    return this.sent.findLast((message) => message.to === email);
  }
}

/** Waits for work that would normally carry on after the reply, so a test sees its result. */
export const awaitBackground: BackgroundRunner = (task) => task.then(() => undefined);

/** Keeps what would have been pushed to phones, and can simulate a gone phone or an outage. */
export class RecordingPushGateway implements PushGateway {
  readonly publicKey = 'test-public-key';
  readonly sent: { target: PushTarget; message: PushMessage }[] = [];
  outcome: 'sent' | 'gone' | Error = 'sent';

  send(target: PushTarget, message: PushMessage): Promise<'sent' | 'gone'> {
    if (this.outcome instanceof Error) return Promise.reject(this.outcome);
    if (this.outcome === 'sent') this.sent.push({ target, message });
    return Promise.resolve(this.outcome);
  }
}

export interface TestApp {
  app: Express;
  config: AppConfig;
  container: Container;
  clock: TestClock;
  mailer: RecordingMailer;
}

/** Builds a fresh app (fresh clock, mailer and rate-limit counters) on the test database. */
export function buildTestApp(
  envOverrides: Record<string, string> = {},
  background?: BackgroundRunner,
  pushGateway: PushGateway | null = null,
): TestApp {
  const config = loadConfig({ ...TEST_ENV, MONGODB_URI: inject('mongoUri'), ...envOverrides });
  const clock = new TestClock();
  const mailer = new RecordingMailer();
  const container = createContainer({
    config,
    logger: pino({ level: 'silent' }),
    clock,
    mailer,
    background,
    pushGateway,
  });
  return { app: createApp(container), config, container, clock, mailer };
}

/** Gives the test file its own database, emptied before every test. */
export function useTestDatabase(): void {
  beforeAll(async () => {
    await connectDatabase(inject('mongoUri'), { dbName: `test_${randomUUID().slice(0, 8)}` });
    await ensureIndexes();
  });

  beforeEach(async () => {
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}
