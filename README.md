# MATZ Connect — Backend

The REST API of MATZ Connect, where every employee at MATZ Solutions logs their daily work and
learning. The website is in [Matz-Connect-Frontend](https://github.com/MATZ-Solution/Matz-Connect-Frontend).

**Deploying it?** Read **[DEPLOYMENT.md](DEPLOYMENT.md)**, then fill in
[`deploy/production.env.example`](deploy/production.env.example).

## What it does

| Role          | Can do                                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Employee**  | Log work, learning and meetings by time, and leave in whole days; see their own history and profile.                                                                                                                                       |
| **Team Lead** | Everything an employee can, plus their team's members, dashboard and exports.                                                                                                                                                              |
| **Admin**     | Everything, across all teams: people, teams, projects, skills, reports and the audit log. Adds people with their employee ID (EMP01…), CNIC, contact number, addresses and date of birth, and can send a reset link or set a new password. |

It also installs on a phone or computer (with an Android file to download), shows new logs to
Admins and Team Leads as pop-ups and in a bell, and keeps an audit log of every correction.

## Built with

TypeScript, **Node 22**, **Express 5**, **MongoDB** with Mongoose (an ODM), Zod, JWT sign-in, Vitest.

```
backend/   the REST API, under /api/v1
shared/    rules both sides use: roles, permissions, validation, API types
deploy/    production settings template and cloud-server setup files
docs/      guides and decision records
```

`shared/` is also in the Frontend repository. **Change it in both**, or the two will disagree.

## Run it on your computer

You need Node.js 22 and a MongoDB replica set ([developer guide](docs/developer-guide.md#a-local-mongodb)).

```bash
npm install
cp backend/.env.example backend/.env     # set MONGODB_URI, JWT_ACCESS_SECRET, FIRST_ADMIN_NAME/EMAIL
npm run setup:admin                      # prints the first Admin's invitation link
npm run dev                              # API on http://localhost:4000
```

Then run `npm run dev` in the Frontend repository and open http://localhost:5173.

## Commands

| Command         | What it does                           |
| --------------- | -------------------------------------- |
| `npm run dev`   | Run the API, reloading on edits        |
| `npm test`      | All tests (takes a few minutes)        |
| `npm run check` | Format, lint, types and tests          |
| `npm run build` | Production build                       |
| `npm start`     | Run the built API (and serve the site) |

Health check address: `/api/v1/health`.

## Guides

- [Deployment](DEPLOYMENT.md) and the [go-live checklist](docs/go-live-checklist.md)
- [Developer and operations guide](docs/developer-guide.md)
- [Admin guide](docs/admin-guide.md)
- [Decision records](docs/decisions.md) and the [security review](docs/security-review.md), written
  while both halves were one repository
- [Requirements](docs/MATZ%20Daily%20Log%20—%20App%20Concept.docx) (IDs such as `EMP01` or `D07` in the code refer to it)
