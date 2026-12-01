# Developer and operations guide

The details behind the [README](../README.md): running a local database, testing, load testing,
security design, hosting on an always-on server, email, one installation per company, and
backups. For hosting on Vercel, see [deploy-vercel.md](deploy-vercel.md).

- [A local MongoDB](#a-local-mongodb)
- [Older CPUs](#older-cpus-before-2013)
- [Testing](#testing)
- [Load testing](#load-testing-nfr01-nfr03)
- [Security design](#security-design-section-8-d06d08)
- [Deployment on an always-on server](#deployment-on-an-always-on-server-render-or-railway--mongodb-atlas-d24)
- [Email through Gmail](#email-through-gmail-dec-017)
- [Setting it up for another company](#setting-it-up-for-another-company-dec-018)
- [Backups and restore](#backups-and-restore-nfr05)
- [Phone alerts for the Admin](#phone-alerts-for-the-admin-dec-081)
- [More commands](#more-commands)

## A local MongoDB

The app needs MongoDB 8.0 running as a replica set (transactions need one). MongoDB Atlas is the
easy way. To run one on your own computer instead:

**A local install on Windows:**

1. Install MongoDB Community Server **8.0.x**
   (`winget install --id MongoDB.Server -e --version 8.0.23`). Newer 8.x releases may need a newer
   Windows than Windows 10.
2. In PowerShell **as Administrator**, run `scripts\windows\enable-mongodb-replica-set.ps1`.
3. Then run `npm run db:init-replica-set -w @matz/api` (not as Administrator).

On a computer older than 2013, see [Older CPUs](#older-cpus-before-2013) below: MongoDB 5.0 and
newer do not run on it.

## Older CPUs (before 2013)

MongoDB 5.0 and newer need an Intel Haswell (2013), AMD Bulldozer or newer CPU. On an older one,
such as the Sandy Bridge Core i5-2400 this project was started on, `mongod` stops with error
`0xC000001D` (illegal instruction) on ordinary writes of moderate size and when it recovers
after an unclean stop, and then fails on every start. The cause is one instruction in the
program itself (BMI2 `BZHI`), so no setting avoids it. Production is not affected: Atlas runs
on current hardware.

MongoDB 4.4 predates the requirement and is the oldest server the app's driver supports (the app
uses nothing newer), so use it for local development. It is out of support: never for real data.

1. Create `backend/.env.test` (a per-computer file that Git ignores). The second line keeps the
   download inside this repository; write its full path:

   ```
   MONGOMS_VERSION=4.4.29
   MONGOMS_DOWNLOAD_DIR=C:/path/to/this/repository/node_modules/.cache/mongodb-memory-server
   ```

   The first test or database run downloads `mongod` (about 280 MB, once). `npm test` and
   `npm run demo:local` then use it, with nothing to install.

2. For a development database that lasts between runs, no installer or Administrator needed:

   ```bash
   npm run db:dev -w @matz/api                # leave it running; Ctrl+C stops it
   npm run db:init-replica-set -w @matz/api   # once, from a second terminal
   npm run setup:admin
   ```

   Its files are in `backend/.data/` (ignored by Git). `MONGODB_URI` needs no change.

## Testing

```bash
npm test
```

- **Shared:** permission matrix (Section 2) and validation rules.
- **API:** integration tests against a real MongoDB for every story. They include
  the access matrix, which calls every route as a signed-out user and as each role (VA03,
  NFR07). They also cover lockout, token rotation and reuse detection, the D21 safety rules
  (including two Admins acting at once), the audit trail, report figures (D01, D02, D17) and
  exports (formula escaping, scope limited to what the caller may see).
- **Web:** API client (token refresh, offline errors, downloads), navigation by role,
  redirects, tables, the sign-in and entry forms, dashboards with their tables (UI08), exports,
  the Team area, Admin corrections and the Audit Log.
- **End to end (VA04):** Playwright drives the built app in a real browser: signing in, logging
  an entry on a phone-sized screen, and the Team and Company dashboards. It also checks NFR02:
  on an emulated phone over slow 4G with a 4x slower CPU and an empty cache, New Log Entry must
  reach Largest Contentful Paint within 2.5 s. It seeds its own database and starts the
  production build of the API on port 4180. `npm run e2e` builds and runs it; CI runs it on
  every pull request.
  - Browsers (D23, NFR15): the desktop tests run in Chromium, Firefox and WebKit (Safari's
    engine), and the phone test on a Pixel 7 and an iPhone 13 profile. CI runs them all. Locally,
    `npm run e2e:install -w @matz/e2e` downloads the three browsers into `node_modules`; or set
    `E2E_BROWSER_CHANNEL=msedge` and run only the Chromium projects in the installed Microsoft
    Edge: `npm run e2e -w @matz/e2e -- --project=chromium --project=mobile-chrome`.
  - Database: a throwaway in-memory MongoDB, or set `E2E_MONGODB_URI` to a replica-set database
    whose name ends in `e2e`, for example `mongodb://127.0.0.1:27017/matz_e2e?replicaSet=rs0`.
- **Accessibility (NFR14):** axe checks every screen, as the role that uses it and with data on
  screen, and fails on any serious or critical issue. jsdom cannot measure colour contrast, so
  that is checked with Lighthouse on staging.

The API tests use `TEST_MONGODB_URI` from `backend/.env.test` when it is set (for example
`mongodb://127.0.0.1:27017/?replicaSet=rs0`), creating and dropping a database per test file.
Without it, they start a throwaway in-memory MongoDB, as CI does.

## Load testing (NFR01, NFR03)

NFR01 asks that 95% of API requests finish within 500 ms and 99% within 1 s with 100 users;
NFR03 asks that this still holds with five years of entries (about 625,000). VA07 requires the
test on staging before go-live, because only the real hosting shows real performance.

1. Point `LOAD_TEST_MONGODB_URI` at a **separate** database whose name ends in `load_test` (for
   example the staging cluster's `matz_load_test`), and set `LOAD_TEST_PASSWORD` to a random
   password of 12 or more characters. Both can go in `backend/.env.load-test`, which git
   ignores.
2. `npm run load:seed -w @matz/api` creates 100 synthetic users on `load-test.matz.invalid` and
   five years of entries. It refuses any other database, a database that already has data
   (unless you add `-- --reset`) and `NODE_ENV=production`.
3. Run the API against that database with `AUTH_RATE_LIMIT_MAX=1000`, because every simulated
   user signs in from the same address.
4. `npm run load:run -w @matz/api` signs each user in, spread over a 20-second ramp-up, then for
   two minutes repeats what their role does in the app: Today, New entry, My history, the
   dashboards, members, the audit log and exports. It prints latency per request type and
   exits with an error if the NFR01 targets are missed. `LOAD_TEST_BASE_URL`,
   `LOAD_TEST_DURATION_SECONDS`, `LOAD_TEST_RAMP_UP_SECONDS` and `LOAD_TEST_THINK_TIME_MS`
   change the defaults.

Drop the load-test database afterwards. Do not run the seed on a machine below MongoDB's CPU
minimum: the heavy writes make the crash described under "Older CPUs" almost certain.

## Security design (Section 8, D06–D08)

- Passwords are bcrypt-hashed (cost 12). Admins never set or see a password: new employees
  and resets get a single-use emailed link (72 h and 1 h), stored only as a hash.
- Access tokens last 15 minutes and live only in memory. Refresh tokens last 7 days, sit in an
  HttpOnly, SameSite=Strict cookie, and are replaced on every use. Replaying an old refresh
  token ends the session.
- Account status and role are re-read on every request, so deactivation and role changes apply
  at once.
- Every route declares its access rule in one table. Requests are validated with the shared Zod
  schemas, so MongoDB operators such as `{"$gt": ""}` never reach a query.
- Sign-in locks for 15 minutes after 5 failures, and answers the same whether or not the email
  is registered. The sign-in and password routes are also rate-limited per address.
- Helmet security headers, a CORS allowlist containing only the app's address, HTTPS redirect and
  HSTS in production, and request logs that never contain tokens or passwords.

## Deployment on an always-on server (Render or Railway + MongoDB Atlas, D24)

The API serves the built web app from the same address, so the refresh cookie can stay
`SameSite=Strict` and no cross-origin access is needed.

- **Build command:** `npm ci --include=dev && npm run build` (with `NODE_ENV=production` set,
  plain `npm ci` would skip the build tools).
- **Start command:** `npm start`
- **Health check path:** `/api/v1/health`
- **Environment:** `NODE_ENV=production`, `COMPANY_NAME`, `MONGODB_URI` (Atlas),
  `APP_ORIGIN=https://<your address>`, `JWT_ACCESS_SECRET`, `TRUST_PROXY=1`,
  `WEB_DIST_DIR=../frontend/dist`, `MONGOMS_DISABLE_POSTINSTALL=1`, and the email settings below. The
  platform sets `PORT`. On Render, `APP_ORIGIN` defaults to the service's own address.
- **Plan:** a paid instance. Free instances sleep (NFR04), and Render's free plan blocks email.
- After the first deploy, run `npm run setup:admin` once in the service shell, with
  `FIRST_ADMIN_NAME` and `FIRST_ADMIN_EMAIL` set.

Production start-up refuses a missing `COMPANY_NAME`, a bcrypt cost below 12, a non-HTTPS
`APP_ORIGIN`, and console email.

## Email through Gmail (DEC-017)

Invitations and password resets go through Google's SMTP server.

1. Use a mailbox for the app, such as `dailylog@<company domain>` on Google Workspace or a new
   Gmail address, rather than a person's own inbox.
2. Turn on 2-Step Verification for that account, then create an app password at
   [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), named
   "MATZ Daily Log". Google shows the 16 characters once. On Google Workspace, an administrator
   may need to allow app passwords first.
3. Set:

   ```bash
   MAIL_TRANSPORT=smtp
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=<the mailbox address>
   SMTP_PASS=<the app password, without spaces>
   MAIL_FROM=MATZ Daily Log <the mailbox address>
   ```

Gmail sends as the signed-in address, so `MAIL_FROM` must use it, or an alias added under
Gmail's "Send mail as". A Gmail account can send about 500 emails a day and a Workspace account
2,000, far more than invitations and resets need. The host must allow outgoing SMTP: Render's
paid plans do, its free plan does not. If the server cannot be reached, the app stops trying
after 10 seconds and tells the Admin the email was not sent (ERR11).

## Setting it up for another company (DEC-018)

Each company gets its own installation: its own server and its own database. No company can
ever see another's data, and each one can be updated, backed up or removed on its own. Follow
Deployment, with:

- `COMPANY_NAME`: the company's name, shown on the sign-in screen, in the menu and in emails.
- `COMPANY_TIMEZONE`: its timezone (default `Asia/Karachi`).
- `APP_ORIGIN`: its own address, for example `https://dailylog.<company domain>`.
- `MAIL_FROM` and the SMTP settings: its own mailbox (see Email through Gmail).
- `FIRST_ADMIN_NAME` and `FIRST_ADMIN_EMAIL`: its first Admin, who then adds its teams,
  projects and people in the app (employees add their own skills).

The product name, MATZ Daily Log, and its look stay the same for every company.

## Backups and restore (NFR05)

Use an Atlas tier with automated backups, kept for at least 7 days (RPO 24 h, RTO 4 h).
To restore: in Atlas, open **Backup → Snapshots**, restore the chosen snapshot to a new
cluster, then point `MONGODB_URI` at it and restart the app. Before go-live, do this once on
staging and record how long it took (VA07).

For a manual copy, use `mongodump --uri "<MONGODB_URI>" --archive=matz-backup.gz --gzip`, and
restore it with `mongorestore --uri "<MONGODB_URI>" --archive=matz-backup.gz --gzip`.

## Phone alerts for the Admin (DEC-081)

The Android app can notify the Admin about unseen logs while the app is closed. It uses standard
web push, so it needs no Firebase account and no extra cost.

- **Switch it on:** make a key pair with `npx web-push generate-vapid-keys` and set
  `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (both, or neither). Without them the feature is off and
  nothing else changes. The private key is a secret: on Vercel, mark it Sensitive.
- **How it works:** the Admin switches it on in the bell, inside the installed Android app. The
  phone's push address is saved against that Admin (`push_subscriptions`). When an employee or Team
  Lead saves a log, the server counts the logs that phone has not seen and sends one message. It
  sends at most one per phone every 15 minutes, and a newer message replaces the older.
- **Who can receive it:**
  - Only an Admin can register a phone (`phone-alerts:manage`), and the Admin role is checked again
    each time a message is sent, so a phone of a Team Lead or an employee never receives one.
  - The phone is removed when the Admin signs out on it or switches it off, and a phone that holds an
    Admin's alerts is released if someone else signs in on it.
  - The server only sends to the known push services (Google, Mozilla, Apple, Microsoft), whatever
    address it is given.
  - The message holds a count and nothing else: no names and no work.
- **Limits:** a log that arrives within 15 minutes of the last alert is counted in the next one,
  which comes with the next log after that. A phone that has not opened the app for a long time is
  still alerted until it reports it is gone.

## More commands

| Command                                    | What it does                                           |
| ------------------------------------------ | ------------------------------------------------------ |
| `npm run lint` / `npm run format`          | ESLint / Prettier                                      |
| `npm run typecheck`                        | TypeScript across all workspaces                       |
| `npm run demo`                             | Build, seed the demo database once, and serve the demo |
| `npm run demo:seed -w @matz/api`           | Seed a demo database (add `-- --reset` to refresh it)  |
| `npm run db:dev -w @matz/api`              | Run a local development database that lasts            |
| `npm run db:init-replica-set -w @matz/api` | Initiate a local single-node replica set               |
| `npm run load:seed -w @matz/api`           | Seed a load-test database (see Load testing)           |
| `npm run load:run -w @matz/api`            | Run the NFR01 load test against a running API          |

The demo only writes to a database whose name ends in `demo`, so it cannot touch real data. To keep
the demo in a real database instead of the throwaway one, set `MONGODB_URI` in `backend/.env.demo` to
one whose name ends in `demo`, and run `npm run demo`.

On Windows, `scripts\windows\start-local.ps1` (right-click, Run with PowerShell) starts a local
database that lasts between runs and the app, and opens it for you. It rebuilds the app whenever the
code has changed and reads its settings from `backend/.env.demo`. It does **not** fill the database:
add `-SeedDemo` to try the sample company (this clears the local database first).
