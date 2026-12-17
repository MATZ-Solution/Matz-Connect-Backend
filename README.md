# MATZ Connect

A web app where every employee at MATZ Solutions logs their daily work and learning. Team Leads and
the Admin get dashboards, reports and exports built from those logs. (Formerly MATZ Daily Log.)

**Deploying it?** Read **[DEPLOYMENT.md](DEPLOYMENT.md)**: one step-by-step guide, from accounts to
the first Admin.

**Live:** https://matz-daily-log.vercel.app (to move to `https://connect.matzsolutions.com`, see
[DEPLOYMENT.md](DEPLOYMENT.md#5-your-own-address-optional))

## What it does

| Role          | Can do                                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Employee**  | Log work, learning and meetings by time, and leave in whole days; see their own history and profile.                                                                                                                                       |
| **Team Lead** | Everything an employee can, plus their team's members, dashboard and exports.                                                                                                                                                              |
| **Admin**     | Everything, across all teams: people, teams, projects, skills, reports and the audit log. Adds people with their employee ID (EMP01…), CNIC, contact number, addresses and date of birth, and can send a reset link or set a new password. |

It also installs on a phone or computer (with an Android file to download), shows new logs to
Admins and Team Leads as pop-ups and in a bell, and keeps an audit log of every correction.

## Built with

MERN, in TypeScript: **React 19** + MUI (web app), **Node 22** + **Express 5** (API),
**MongoDB** with Mongoose (database; Atlas in production). Tests use Vitest and Playwright.

```
frontend/   the React web app (Vite)
backend/    the REST API, under /api/v1
shared/     rules both sides use: roles, permissions, validation, API types
e2e/        browser tests (Playwright)
docs/       guides and decision records
api/        the one-line entry Vercel uses to run the API
android/    settings for rebuilding the Android app file
```

## Run it on your computer

You need **Node.js 22** and a **MongoDB replica set** (a free [Atlas](https://www.mongodb.com/cloud/atlas)
cluster is the easiest; for a local one see the [developer guide](docs/developer-guide.md#a-local-mongodb)).

```bash
npm install
cp backend/.env.example backend/.env     # then fill in the two settings below
npm run setup:admin                      # creates the first Admin (set FIRST_ADMIN_NAME/EMAIL first)
npm run dev                              # API on :4000, web app on :5173
```

In `backend/.env`, set `MONGODB_URI` (your database) and `JWT_ACCESS_SECRET` (a long random value;
make one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`).
Every setting is explained in [`backend/.env.example`](backend/.env.example), and the API refuses to
start, listing every problem, if one is missing or unsafe.

`setup:admin` prints the Admin's invitation link in the terminal (email is off by default).
Open it, choose a password, sign in, then add teams, projects and people in the app.

### Or try the sample company, with nothing to install

```bash
npm run demo:local
```

This starts a throwaway database filled with a made-up company and serves the app at
http://localhost:4100. First create `backend/.env.demo` from `.env.example` with `PORT=4100`,
`APP_ORIGIN=http://localhost:4100`, `WEB_DIST_DIR=../frontend/dist`, a new `JWT_ACCESS_SECRET` and a
`DEMO_PASSWORD` (8 or more characters, with a letter, a number and a symbol). Sign in with that
password as `talha.sheikh@matzsolutions.com` (Admin), `ahmed.raza@matzsolutions.com` (Team Lead)
or `ayesha.khan@matzsolutions.com` (Employee).

## Everyday commands

| Command         | What it does                                          |
| --------------- | ----------------------------------------------------- |
| `npm run dev`   | Run the API and web app together, reloading on edits  |
| `npm test`      | All tests (takes a few minutes)                       |
| `npm run check` | Everything CI runs: format, lint, types, tests, build |
| `npm run build` | Production build                                      |
| `npm start`     | Run the built API (it also serves the web app)        |
| `npm run e2e`   | Build, then run the browser tests                     |

## Deploying

The app runs as **one address**: static web files plus the API, with MongoDB behind it. The full
step-by-step guide is **[DEPLOYMENT.md](DEPLOYMENT.md)**.

- **On Vercel** (what is live now): follow [docs/deploy-vercel.md](docs/deploy-vercel.md).
- **For real company use**, with paid hosting and backups: follow the
  [production deployment plan](docs/production-deployment-plan.md), then tick through the
  [go-live checklist](docs/go-live-checklist.md).
- **On an always-on server** (Render, Railway, a VPS): see the
  [developer guide](docs/developer-guide.md#deployment-on-an-always-on-server-render-or-railway--mongodb-atlas-d24).

Whichever host you use:

| Setting                     | What it is                                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`               | The database connection string                                                                                   |
| `APP_ORIGIN`                | The app's public address, `https://...` (Vercel fills this in itself)                                            |
| `JWT_ACCESS_SECRET`         | A long random secret, at least 32 characters                                                                     |
| `COMPANY_NAME`              | Shown on the sign-in screen, in the menu and in emails                                                           |
| `MAIL_TRANSPORT` + `SMTP_*` | Email for invitations and resets, see [Email through Gmail](docs/developer-guide.md#email-through-gmail-dec-017) |
| `FIRST_ADMIN_NAME/EMAIL`    | Who `npm run setup:admin` creates as the first Admin                                                             |

Health check address: `/api/v1/health`. After the first deploy, run `npm run setup:admin` once.

## Guides

- **Admins:** [Admin guide](docs/admin-guide.md)
- **Installing the app on a phone or computer:** [Install the app](docs/install-the-app.md)
- **Developers and operators:** [Developer guide](docs/developer-guide.md) (local database, testing,
  load testing, security, email, backups)
- **Why things are the way they are:** [Decision records](docs/decisions.md) and the
  [security review](docs/security-review.md)
- **Requirements:** [`MATZ Daily Log — App Concept.docx`](./MATZ%20Daily%20Log%20—%20App%20Concept.docx)
  (IDs such as `EMP01` or `D07` in the code refer to it), the
  [acceptance traceability](docs/acceptance-traceability.md) and the
  [latest test report](docs/test-report-2026-11-25.md)

## Contributing

Work on a branch and open a pull request. CI must pass and a colleague reviews it before merging.
Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`,
`fix:`, `docs:`).
