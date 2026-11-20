# Production deployment plan

How to move MATZ Daily Log from the free demo to a real, company-owned cloud set-up: what to buy,
where, and the steps in order. It follows [go-live-checklist.md](go-live-checklist.md), which says what
must be true before real people use the app, and replaces the demo advice in
[deploy-vercel.md](deploy-vercel.md).

Prices are approximate (late 2026) and change. Check each one at checkout before paying.

## 1. What the app needs

| Need                       | Why                                                                                                                                  | Free demo today               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| **Hosting**                | Serves the web app and the API from one address                                                                                      | Vercel Hobby                  |
| **Database**               | MongoDB as a replica set (the app uses transactions). 100 users for five years is about 625,000 entries, roughly 0.5 GB with indexes | Atlas M0 (512 MB, no backups) |
| **Email sender**           | Invitations and password-reset links (the app never works without it)                                                                | A personal Gmail              |
| **A web address**          | `https://dailylog.<company domain>`; email links and the sign-in cookie depend on it                                                 | `matz-daily-log.vercel.app`   |
| **Company-owned accounts** | So the project does not depend on one person's logins                                                                                | Personal accounts             |

Nothing else is needed: no separate cache, queue or file storage.

## 2. Why the demo set-up cannot simply stay

| Limit                                                            | What goes wrong                                                        |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Vercel Hobby is for **personal, non-commercial use**             | A company using it breaks the terms; the project can be suspended      |
| Atlas M0 has **no backups** and 512 MB                           | One mistake loses everything; the data outgrows it within about a year |
| A personal Gmail sends about 500 emails a day and can be blocked | Invitations stop arriving without warning                              |
| Accounts owned by one person                                     | If they leave or lose access, nobody can deploy, restore or recover    |

## 3. Recommended set-up (Option A: stay on Vercel)

The least change, and the exact build already proven live and in the end-to-end test.

| Item              | Choose                                                                                                                                     | About, per month |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Hosting           | **Vercel Pro**, one paid seat (viewers are free)                                                                                           | $20              |
| Database          | **MongoDB Atlas M10**, AWS Mumbai (`ap-south-1`), Cloud Backup on                                                                          | $57–60           |
| Email             | Your company's **Google Workspace** mailbox (about $7 per user if you do not have one), or **Resend** or **Amazon SES** (free to about $1) | $0–7             |
| Domain            | A subdomain of the company's domain (free). A new domain is about $10–15 a year                                                            | $0–2             |
| Source code       | **GitHub Organization** (free plan)                                                                                                        | $0               |
| Uptime monitoring | **UptimeRobot** (free)                                                                                                                     | $0               |
| **Total**         |                                                                                                                                            | **about $80–90** |

Why M10 and not a cheaper tier: the requirements ask for daily backups kept 7 days (NFR05) and room
for five years of entries (NFR03). M10 includes both. Cheaper shared tiers either lack backups or
cap storage.

### Option B: an always-on server (Render, Railway or a small VPS)

The app was designed as a normal server and runs well as one. About $85 a month all in (a $20–25
server plus Atlas M10). The benefits are no cold starts and a rate limiter that is exact, because
there is one process. The costs are more set-up and watching more things yourself. Some hosts
block SMTP, so check before choosing. **Pick this only if the company already prefers it.**

## 4. Order of work

### Step 1: Create company-owned accounts (about 1 hour; you or the CTO)

Use a company email (for example `it@<company domain>`), not a personal one, and turn on two-factor
sign-in on **every** account below.

1. **GitHub Organization** (free): github.com, **New organization**. Then move the repository:
   repository **Settings, Transfer**. Add the reviewer as a member.
2. **Vercel team**: vercel.com, **Create team**, connect the GitHub organization, upgrade to **Pro**.
   Import the repository the same way as the demo (preset **Other**, root `./`). `vercel.json` already
   holds the build settings. Set **Functions region** to **Mumbai (bom1)**.
3. **MongoDB Atlas**: a new organization and project, then **Create cluster**, choose **M10**, AWS,
   **Mumbai**, and keep **Cloud Backup** on. Under Backup, set a daily snapshot with 7-day retention.
4. **Domain / DNS**: in Vercel, project **Settings, Domains**, add `dailylog.<company domain>`.
   Vercel shows one DNS record (a CNAME). Add it where the domain is managed. The HTTPS certificate
   is automatic.
5. **Email**: choose one.
   - _Google Workspace_: create a mailbox such as `dailylog@<company domain>`, turn on 2-Step
     Verification, create an **App password** (`myaccount.google.com/apppasswords`). Host
     `smtp.gmail.com`, port `465`, secure `true`.
   - _Resend or Amazon SES_: add the company domain, then add the SPF and DKIM DNS records they show,
     and create SMTP credentials. Their SMTP host, port and credentials go in the same variables.
     Better delivery, and no daily cap that matters.

### Step 2: Prepare the new database (about 20 minutes)

In Atlas for the new cluster:

1. **Database Access**: create a user `matz_app` with a long generated password, role
   **Read and write** on one database only, `matz_daily_log`. Not "any database".
2. **Network Access**: allow `0.0.0.0/0`. Vercel has no fixed addresses on Pro, so the strong
   password plus TLS is the protection. Turn on Atlas alerts for failed logins and high usage.
3. Copy the connection string and add the database name: `.../matz_daily_log?retryWrites=true&w=majority`.
   **Do not reuse the demo database.** The name must not end in `demo` (the demo tools refuse such
   a name, which is the protection against wiping real data).

### Step 3: Set the Vercel settings (about 10 minutes)

Project **Settings, Environment Variables**, for Production, mark the secrets **Sensitive**:

| Variable                                  | Value                                                                                                                                         |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                             | The new connection string (Sensitive)                                                                                                         |
| `JWT_ACCESS_SECRET`                       | A new random 48+ character secret (Sensitive); make one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `APP_ORIGIN`                              | `https://dailylog.<company domain>` (**required with a custom domain**: email links, CORS and cookies use it)                                 |
| `COMPANY_NAME`                            | The company's name                                                                                                                            |
| `COMPANY_TIMEZONE`                        | `Asia/Karachi` (or the company's zone)                                                                                                        |
| `TRUST_PROXY`                             | `1`                                                                                                                                           |
| `MONGODB_MAX_POOL_SIZE`                   | `5`                                                                                                                                           |
| `MAIL_TRANSPORT`                          | `smtp`                                                                                                                                        |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | From the email provider in step 1                                                                                                             |
| `SMTP_USER` / `SMTP_PASS`                 | The mailbox and its app password (`SMTP_PASS` Sensitive)                                                                                      |
| `MAIL_FROM`                               | `MATZ Daily Log <dailylog@<company domain>>` (the sending address)                                                                            |

Do **not** set any `DEMO_*` variable. Then **Deployments, Redeploy**.

### Step 4: Create the first Admin (about 10 minutes)

On your computer, in the project folder. Create `backend/.env.production` (git-ignored; put the same
values as above, plus the two names below):

```
FIRST_ADMIN_NAME=Talha Sheikh
FIRST_ADMIN_EMAIL=<the CTO's real work email>
```

```bash
npm ci
npm run build
cd backend
node --env-file=.env.production dist/scripts/create-first-admin.js
```

The CTO receives an email with a link to set a password (valid 72 hours, single use). If no email
arrives, run the last command again to resend it. Then delete `.env.production`.

### Step 5: Prove it works on the real address (about 30 minutes)

1. `https://dailylog.<company domain>/api/v1/health` shows `{"status":"ok","database":"up"}`.
2. The CTO signs in, then creates the teams, projects and skills, then adds one test employee **using a
   real mailbox**. Check the invitation arrives (also the spam folder) and the link opens.
3. As that test employee, log one entry of each type. As the Admin, open the Company dashboard and
   download an Excel export.
4. **Backup drill**: in Atlas, **Backup, Restore** a snapshot to a scratch cluster and confirm the
   data is there. Do this once before real data goes in, then every quarter.
5. **Speed check** (NFR01): run the load test against a separate Atlas database named `matz_load_test`
   (README, Load testing), never the real one. Share the result with the CTO.
6. Add the address to **UptimeRobot** (5-minute checks, email alerts).
7. Delete the test employee (deactivate them, then leave them or remove from the roster).

### Step 6: Roll out (a week)

Invite the Team Leads first, then everyone else from **Admin, Employees, Add**. Each person sets
their own password from their own email link. Share [admin-guide.md](admin-guide.md) with the CTO.

### Step 7: After go-live (keep up)

| When      | What                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------- |
| Monthly   | Run `npm audit`; apply updates in a branch; the tests and CI must pass before merging                                 |
| Quarterly | Restore a backup to a scratch cluster; review the Admin list and the audit log                                        |
| Yearly    | Rotate `JWT_ACCESS_SECRET` (this signs everyone out once), the database password and the email password               |
| Always    | Anyone who leaves the company: deactivate them in the app, and remove them from GitHub, Vercel and Atlas the same day |

## 5. Security to-do before real data

- [ ] Change the temporary Admin password set during testing (it is easy to guess). On the real set-up the
      Admin sets their own password from the emailed link, so no password is ever shared.
- [ ] Replace the Atlas password and the Gmail app password that were shared in chat; the plan above
      creates new ones, so simply never reuse the old ones, and delete the old database user and app
      password.
- [ ] Two-factor sign-in on GitHub, Vercel, Atlas, the email account and the domain registrar.
- [ ] Remove the demo database and the old personal accounts' access after the move.
- [ ] Limit who can deploy: only the Vercel team owners; only the GitHub organization's owners can
      change settings.

## 6. Known limits to accept or plan for

| Limit                                                               | Effect and what to do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The per-address rate limit counts in memory on each Vercel instance | Weaker on Vercel than on one server. The **per-account lockout is in the database** and holds everywhere. Acceptable at this size                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Atlas network access is open to all addresses                       | Protected by password and TLS. A fixed-address option (Vercel static IPs or Atlas private links) costs more; add only if required                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Passwords need only 8 characters                                    | A longer or stronger rule can be added later (small change)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| No two-step sign-in for app users                                   | Plan it for a later phase if the company needs it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| First request after a quiet period is slower                        | About 1 to 2 seconds (the app starts and connects). Warm requests are quick                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Speed under 100 users **not yet proven on real servers**            | A local run (a 2011 computer running the database, the API and 100 simulated users together, with five years of data, about 623,000 entries) had no errors but was slower than the target: 95% of requests finished in 1.5 s against a 500 ms target. The slowest were the Company dashboard and the exports. Real servers are far faster, but this is unproven. **Re-run `npm run load:run` against the real set-up (see README, Load testing) during step 5; if it is still over target, the dashboard queries are the first thing to optimise** |
| No staging copy                                                     | Test risky changes on a Vercel preview with a separate Atlas database named `..._staging`                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## 7. Rolling back

- **A bad release**: Vercel, **Deployments**, open the last good one, **Instant Rollback**. Takes seconds.
- **Bad data**: Atlas, **Backup, Restore** to a point in the last 7 days into a new cluster, then switch
  `MONGODB_URI` to it (or copy the affected data back).
- **A leaked secret**: replace it in the provider (database user, app password), update it in Vercel
  settings, **Redeploy**. For `JWT_ACCESS_SECRET`, replacing it signs every user out.
