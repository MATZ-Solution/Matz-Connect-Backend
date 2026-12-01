import { DEFAULT_COMPANY_NAME } from '@matz/shared';
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../../src/config/env.js';

const MINIMAL_ENV = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/matz',
  APP_ORIGIN: 'http://localhost:5173',
  JWT_ACCESS_SECRET: 'a-development-secret-that-is-long-enough',
};

const PRODUCTION_ENV = {
  ...MINIMAL_ENV,
  NODE_ENV: 'production',
  APP_ORIGIN: 'https://dailylog.matz.example',
  COMPANY_NAME: 'Acme Traders',
  MAIL_TRANSPORT: 'smtp',
  SMTP_HOST: 'smtp.example.com',
};

describe('loadConfig', () => {
  it('applies the SRS defaults when optional settings are absent', () => {
    const config = loadConfig(MINIMAL_ENV);

    expect(config.app.companyTimezone).toBe('Asia/Karachi'); // D05
    expect(config.auth.accessTokenTtlMs).toBe(15 * 60_000); // D07
    expect(config.auth.refreshTokenTtlMs).toBe(7 * 24 * 60 * 60_000); // D07
    expect(config.auth.inviteLinkTtlMs).toBe(72 * 60 * 60_000); // D06
    expect(config.auth.resetLinkTtlMs).toBe(60 * 60_000); // D06
    expect(config.auth.lockout).toEqual({
      maxFailedAttempts: 5,
      windowMs: 15 * 60_000,
      lockoutMs: 15 * 60_000,
    }); // D08
    expect(config.auth.bcryptCost).toBe(12); // NFR06
  });

  it('lists every invalid setting in one error so a deployment can be fixed in one pass', () => {
    const attempt = () => loadConfig({ APP_ORIGIN: 'not a url', JWT_ACCESS_SECRET: 'short' });

    expect(attempt).toThrow(ConfigError);
    expect(attempt).toThrow(/MONGODB_URI/);
    expect(attempt).toThrow(/APP_ORIGIN/);
    expect(attempt).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('refuses an unknown timezone', () => {
    expect(() => loadConfig({ ...MINIMAL_ENV, COMPANY_TIMEZONE: 'Mars/Olympus' })).toThrow(
      /COMPANY_TIMEZONE/,
    );
  });

  it('reads "false" as false for boolean settings', () => {
    const config = loadConfig({
      ...MINIMAL_ENV,
      MAIL_TRANSPORT: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_SECURE: 'false',
    });
    expect(config.mail.smtp?.secure).toBe(false);
  });

  it('names the company from COMPANY_NAME, with a default outside production (DEC-018)', () => {
    expect(loadConfig({ ...MINIMAL_ENV, COMPANY_NAME: ' Acme Traders ' }).app.companyName).toBe(
      'Acme Traders',
    );
    expect(loadConfig(MINIMAL_ENV).app.companyName).toBe(DEFAULT_COMPANY_NAME);
  });

  it("takes the app's address from Render when APP_ORIGIN is not set", () => {
    const { APP_ORIGIN: _unset, ...withoutOrigin } = PRODUCTION_ENV;
    const onRender = { ...withoutOrigin, RENDER_EXTERNAL_URL: 'https://matz-demo.onrender.com' };

    expect(loadConfig(onRender).app.origin).toBe('https://matz-demo.onrender.com');
    expect(
      loadConfig({ ...onRender, APP_ORIGIN: 'https://dailylog.matz.example' }).app.origin,
    ).toBe('https://dailylog.matz.example');
  });

  it("takes the app's address from Vercel when APP_ORIGIN is not set, preferring the production one", () => {
    const { APP_ORIGIN: _unset, ...withoutOrigin } = PRODUCTION_ENV;

    expect(loadConfig({ ...withoutOrigin, VERCEL_URL: 'matz-abc123.vercel.app' }).app.origin).toBe(
      'https://matz-abc123.vercel.app',
    );
    expect(
      loadConfig({
        ...withoutOrigin,
        VERCEL_URL: 'matz-abc123.vercel.app',
        VERCEL_PROJECT_PRODUCTION_URL: 'matz-daily-log.vercel.app',
      }).app.origin,
    ).toBe('https://matz-daily-log.vercel.app');
  });

  it('limits the database connections an instance holds only when asked to', () => {
    expect(loadConfig(MINIMAL_ENV).database.maxPoolSize).toBeUndefined();
    expect(loadConfig({ ...MINIMAL_ENV, MONGODB_MAX_POOL_SIZE: '5' }).database.maxPoolSize).toBe(5);
    expect(() => loadConfig({ ...MINIMAL_ENV, MONGODB_MAX_POOL_SIZE: '0' })).toThrow(
      /MONGODB_MAX_POOL_SIZE/,
    );
  });

  it('accepts a complete production configuration with secure defaults', () => {
    const config = loadConfig(PRODUCTION_ENV);
    expect(config.auth.cookieSecure).toBe(true);
    expect(config.server.enforceHttps).toBe(true);
  });

  it.each([
    ['a bcrypt cost below 12 (NFR06)', { BCRYPT_COST: '10' }, /BCRYPT_COST/],
    ['an http address (CI01)', { APP_ORIGIN: 'http://dailylog.matz.example' }, /APP_ORIGIN/],
    ['console email, which would log account links', { MAIL_TRANSPORT: 'console' }, /MAIL/],
    ['no company name (DEC-018)', { COMPANY_NAME: '' }, /COMPANY_NAME/],
  ])('refuses %s in production', (_label, override, message) => {
    expect(() => loadConfig({ ...PRODUCTION_ENV, ...override })).toThrow(message);
  });
});

describe('phone alert keys (DEC-081)', () => {
  it('leaves the feature off when there are none', () => {
    expect(loadConfig(MINIMAL_ENV).push).toBeNull();
  });

  it('takes a pair, naming the app as the sender unless told otherwise', () => {
    const config = loadConfig({
      ...MINIMAL_ENV,
      VAPID_PUBLIC_KEY: 'public',
      VAPID_PRIVATE_KEY: 'private',
    });

    expect(config.push).toEqual({
      publicKey: 'public',
      privateKey: 'private',
      subject: 'http://localhost:5173',
    });
  });

  it.each([{ VAPID_PUBLIC_KEY: 'public' }, { VAPID_PRIVATE_KEY: 'private' }])(
    'refuses half a pair: %j',
    (half) => {
      expect(() => loadConfig({ ...MINIMAL_ENV, ...half })).toThrow(/VAPID/);
    },
  );
});
