import { DEFAULT_COMPANY_NAME, FIELD_LIMITS, PRODUCT_NAME } from '@matz/shared';
import { z } from 'zod';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export type RuntimeEnvironment = 'development' | 'test' | 'production';
export type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';

export interface AppConfig {
  readonly env: RuntimeEnvironment;
  readonly server: {
    readonly port: number;
    /** Number of reverse proxies in front of the app (Render and Railway use one). */
    readonly trustProxy: number;
    readonly enforceHttps: boolean;
    /** Built web app to serve from the same address as the API; unset in development. */
    readonly webDistDir: string | undefined;
  };
  readonly database: {
    readonly uri: string;
    /** Most connections one app instance may hold; unset keeps the driver's default of 100. */
    readonly maxPoolSize: number | undefined;
  };
  readonly app: {
    /** Public address of the web app: the only allowed CORS origin and the base of emailed links. */
    readonly origin: string;
    /** The company running this installation, shown in the app and in its emails (DEC-018). */
    readonly companyName: string;
    readonly companyTimezone: string;
  };
  readonly auth: {
    readonly accessTokenSecret: string;
    readonly accessTokenTtlMs: number;
    readonly refreshTokenTtlMs: number;
    /** How long an already-rotated refresh token is still accepted, for tabs refreshing at once. */
    readonly refreshReuseGraceMs: number;
    readonly inviteLinkTtlMs: number;
    readonly resetLinkTtlMs: number;
    readonly bcryptCost: number;
    readonly cookieSecure: boolean;
    readonly lockout: {
      readonly maxFailedAttempts: number;
      readonly windowMs: number;
      readonly lockoutMs: number;
    };
    readonly rateLimit: { readonly max: number; readonly windowMs: number };
  };
  /** The server's own key for phone alerts (DEC-081); null leaves the feature off. */
  readonly push: {
    readonly publicKey: string;
    readonly privateKey: string;
    readonly subject: string;
  } | null;
  readonly mail: {
    readonly transport: 'smtp' | 'console';
    readonly from: string;
    readonly smtp:
      | {
          readonly host: string;
          readonly port: number;
          readonly secure: boolean;
          readonly user: string | undefined;
          readonly pass: string | undefined;
        }
      | undefined;
  };
  readonly log: { readonly level: LogLevel };
}

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(`Invalid configuration:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

const booleanText = z.enum(['true', 'false']).transform((value) => value === 'true');
const positiveInt = z.coerce.number().int().positive();

function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

// Defaults are the values decided in the SRS (D05–D08, NFR06); each can be overridden.
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    ENFORCE_HTTPS: booleanText.optional(),
    WEB_DIST_DIR: z.string().optional(),
    // Serverless platforms run many instances at once, and a small database allows few connections
    // in all (Atlas M0: 500), so each instance should hold only a handful.
    MONGODB_MAX_POOL_SIZE: positiveInt.optional(),
    MONGODB_URI: z
      .string({ error: 'Required' })
      .regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// connection string'),
    APP_ORIGIN: z.url({ error: 'Must be a full address such as https://dailylog.example.com' }),
    COMPANY_NAME: z.string().trim().min(1).max(FIELD_LIMITS.nameMaxLength).optional(),
    COMPANY_TIMEZONE: z
      .string()
      .default('Asia/Karachi')
      .refine(isValidTimeZone, 'Must be an IANA timezone such as Asia/Karachi'),
    JWT_ACCESS_SECRET: z.string({ error: 'Required' }).min(32, 'Use at least 32 random characters'),
    ACCESS_TOKEN_TTL_MINUTES: positiveInt.default(15),
    REFRESH_TOKEN_TTL_DAYS: positiveInt.default(7),
    REFRESH_REUSE_GRACE_SECONDS: z.coerce.number().int().min(0).default(20),
    INVITE_LINK_TTL_HOURS: positiveInt.default(72),
    RESET_LINK_TTL_MINUTES: positiveInt.default(60),
    LOGIN_MAX_FAILED_ATTEMPTS: positiveInt.default(5),
    LOGIN_ATTEMPT_WINDOW_MINUTES: positiveInt.default(15),
    LOGIN_LOCKOUT_MINUTES: positiveInt.default(15),
    AUTH_RATE_LIMIT_MAX: positiveInt.default(100),
    AUTH_RATE_LIMIT_WINDOW_MINUTES: positiveInt.default(15),
    BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
    COOKIE_SECURE: booleanText.optional(),
    MAIL_TRANSPORT: z.enum(['smtp', 'console']).default('console'),
    MAIL_FROM: z.string().min(3).default(`${PRODUCT_NAME} <no-reply@localhost>`),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(587),
    SMTP_SECURE: booleanText.default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    // Phone alerts (DEC-081): make a pair with `npx web-push generate-vapid-keys`. Both or neither.
    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
    VAPID_SUBJECT: z.string().optional(),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .superRefine((env, ctx) => {
    const problem = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (Boolean(env.VAPID_PUBLIC_KEY) !== Boolean(env.VAPID_PRIVATE_KEY)) {
      problem(
        'VAPID_PRIVATE_KEY',
        'Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY together, or neither',
      );
    }
    if (env.MAIL_TRANSPORT === 'smtp' && !env.SMTP_HOST) {
      problem('SMTP_HOST', 'Required when MAIL_TRANSPORT is smtp');
    }
    if (env.NODE_ENV === 'production') {
      if (!env.COMPANY_NAME) {
        problem('COMPANY_NAME', 'Required in production: the name of the company using the app');
      }
      if (env.BCRYPT_COST < 12) problem('BCRYPT_COST', 'Must be at least 12 in production (NFR06)');
      if (!env.APP_ORIGIN.startsWith('https://')) {
        problem('APP_ORIGIN', 'Must use https:// in production (CI01)');
      }
      if (env.MAIL_TRANSPORT !== 'smtp') {
        problem(
          'MAIL_TRANSPORT',
          'Must be smtp in production; console email would log account links',
        );
      }
    }
  });

/** Vercel gives its addresses without a scheme: the stable production one, else this deployment's. */
function vercelOrigin(env: Readonly<Record<string, string | undefined>>): string | undefined {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL ?? env.VERCEL_URL;
  return host ? `https://${host}` : undefined;
}

/** Parses and validates the environment once at start-up, failing fast with every problem listed. */
export function loadConfig(source: Readonly<Record<string, string | undefined>>): AppConfig {
  // Treat empty values as unset, so "PORT=" in a .env file falls back to the default.
  const present: Record<string, string | undefined> = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value !== ''),
  );
  // Render and Vercel give every deployment its public address, so it need not be repeated.
  present.APP_ORIGIN ??= present.RENDER_EXTERNAL_URL ?? vercelOrigin(present);
  const parsed = envSchema.safeParse(present);
  if (!parsed.success) {
    throw new ConfigError(
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  const env = parsed.data;
  const isProduction = env.NODE_ENV === 'production';

  return {
    env: env.NODE_ENV,
    server: {
      port: env.PORT,
      trustProxy: env.TRUST_PROXY,
      enforceHttps: env.ENFORCE_HTTPS ?? isProduction,
      webDistDir: env.WEB_DIST_DIR,
    },
    database: { uri: env.MONGODB_URI, maxPoolSize: env.MONGODB_MAX_POOL_SIZE },
    app: {
      origin: new URL(env.APP_ORIGIN).origin,
      companyName: env.COMPANY_NAME ?? DEFAULT_COMPANY_NAME,
      companyTimezone: env.COMPANY_TIMEZONE,
    },
    auth: {
      accessTokenSecret: env.JWT_ACCESS_SECRET,
      accessTokenTtlMs: env.ACCESS_TOKEN_TTL_MINUTES * MINUTE_MS,
      refreshTokenTtlMs: env.REFRESH_TOKEN_TTL_DAYS * DAY_MS,
      refreshReuseGraceMs: env.REFRESH_REUSE_GRACE_SECONDS * 1000,
      inviteLinkTtlMs: env.INVITE_LINK_TTL_HOURS * HOUR_MS,
      resetLinkTtlMs: env.RESET_LINK_TTL_MINUTES * MINUTE_MS,
      bcryptCost: env.BCRYPT_COST,
      cookieSecure: env.COOKIE_SECURE ?? isProduction,
      lockout: {
        maxFailedAttempts: env.LOGIN_MAX_FAILED_ATTEMPTS,
        windowMs: env.LOGIN_ATTEMPT_WINDOW_MINUTES * MINUTE_MS,
        lockoutMs: env.LOGIN_LOCKOUT_MINUTES * MINUTE_MS,
      },
      rateLimit: {
        max: env.AUTH_RATE_LIMIT_MAX,
        windowMs: env.AUTH_RATE_LIMIT_WINDOW_MINUTES * MINUTE_MS,
      },
    },
    push:
      env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
        ? {
            publicKey: env.VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY,
            // The push service may contact the sender here; the app's own address will do.
            subject: env.VAPID_SUBJECT ?? new URL(env.APP_ORIGIN).origin,
          }
        : null,
    mail: {
      transport: env.MAIL_TRANSPORT,
      from: env.MAIL_FROM,
      smtp: env.SMTP_HOST
        ? {
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_SECURE,
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
    },
    log: { level: env.LOG_LEVEL },
  };
}
