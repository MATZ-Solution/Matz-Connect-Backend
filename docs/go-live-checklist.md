# Go-live checklist

Everything the SRS asks for before MATZ Daily Log goes live, with where each requirement stands
and how it is verified. All three build phases (Section 10) are complete. What remains needs the
hosting (OI03, D24), people on staging (VA06) or checks that only make sense against the real
servers (VA07).

Status legend: **Done** means verified, with the evidence named. **Staging** means the work is
ready and the check must run on staging. **Owner** means a decision or action for the project
owner.

## Final status, 29 November 2026

Where the project stands now, in plain terms. **Done** is finished and checked; **To do** is for
the project owner. The sections below hold the detailed checks behind it.

| Check                                                                                                                    | Status |
| ------------------------------------------------------------------------------------------------------------------------ | ------ |
| Final tests passed: 129 shared, 232 frontend and 309 backend tests, the build and the browser tests (Edge)               | Done   |
| No known security vulnerabilities in the code libraries (27 were fixed)                                                  | Done   |
| Online data zeroed out: entries, projects, skills, categories, teams and audit records; 5 accounts kept                  | Done   |
| Team suggestions built: Admin entry types, personal skills, installable app                                              | Done   |
| Get the app works: browser install popup, Android file to download, iPhone steps                                         | Done   |
| Unused code removed and pushed to GitHub; Vercel deploys each push                                                       | Done   |
| Documents written: Admin guide, install guide, test report, decision log, this overview                                  | Done   |
| Change the temporary Admin password                                                                                      | To do  |
| Change the database and Gmail passwords                                                                                  | To do  |
| Give the live database a name that does not end in "demo", so the demo reset can never empty it                          | To do  |
| Send a test invite to yourself, to check that email works                                                                | To do  |
| Create the teams, invite the 17 employees, give each person a team                                                       | To do  |
| Open the Android app on one phone and check it                                                                           | To do  |
| Turn on two-step sign-in for GitHub, Vercel, the database host and email                                                 | To do  |
| Choose the paid hosting, arrange backups, re-check speed with all users, and rebuild the Android app for the new address | To do  |

## Non-functional requirements (Section 16)

| ID    | Requirement                                               | Status  | Evidence or next step                                                                                                                                                          |
| ----- | --------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR01 | 95% of requests within 500 ms, 99% within 1 s, 100 users  | Staging | Load-test kit ready (`npm run load:seed`, `npm run load:run`, developer guide "Load testing"). Run on staging.                                                                 |
| NFR02 | New Log Entry ready within 2.5 s on a phone over 4G       | Done    | E2E check on every PR: Pixel 7, slow 4G, 4x slower CPU, empty cache. Measured 2.2 s (was 5.1 s before compression, DEC-015). Confirm with Lighthouse (mobile) on staging.      |
| NFR03 | 100 users and five years of entries                       | Staging | Streaming exports (DEC-016) and a date index for company-wide reports. The load-test seed creates the five-year volume; run it on staging.                                     |
| NFR04 | 99.5% availability                                        | Staging | Needs a paid instance that does not sleep (D24) and the uptime monitor below.                                                                                                  |
| NFR05 | Daily backups for 7 days; RPO 24 h, RTO 4 h               | Owner   | Needs an Atlas tier with backups (the free tier has none, D24). Restore drill below before go-live.                                                                            |
| NFR06 | bcrypt cost 12+, sessions and lockout (D07, D08)          | Done    | API tests for lockout, token rotation and reuse detection. Production start-up refuses a bcrypt cost below 12.                                                                 |
| NFR07 | Every route enforces role and data scope                  | Done    | Access matrix test calls every route as a signed-out user and as each role; data-scope tests for teams and exports.                                                            |
| NFR08 | HTTPS with HSTS; secrets only in the environment          | Staging | HTTPS redirect and HSTS in production; `.env` files are git-ignored. Check the certificate and headers on staging.                                                             |
| NFR09 | Input validation, export escaping, OWASP Top 10, ZAP      | Staging | Code review against the OWASP Top 10 done: [security-review.md](security-review.md), no high-risk issues. Run the ZAP baseline scan below; it must show no high-risk findings. |
| NFR10 | Minimal personal data, shared with no third party         | Done    | Data model holds name, email, team, role and entries only (inspection).                                                                                                        |
| NFR11 | Audit records cannot be changed or deleted                | Done    | No write routes for the audit log; audit tests for every recorded change (D11).                                                                                                |
| NFR12 | Nothing deleted automatically                             | Done    | No expiry or clean-up jobs on entries, audit records or deactivated records (inspection).                                                                                      |
| NFR13 | A typical entry in under 60 s on a phone                  | Staging | Timed walkthrough with three employees on staging.                                                                                                                             |
| NFR14 | WCAG 2.1 AA basics: axe clean, keyboard-only use          | Done    | axe on all 18 screens (no serious or critical issues); E2E test signs in and logs an entry with the keyboard alone. Colour contrast: confirm with Lighthouse on staging.       |
| NFR15 | Chrome, Edge, Firefox, Safari (incl. iPhone), 360–1920 px | Done    | E2E tests in Chromium, Firefox and WebKit, on Pixel 7 and iPhone 13 profiles, and every screen at 360 px. Also try a real iPhone on staging.                                   |
| NFR16 | Linted, formatted, tested on every PR                     | Done    | CI runs format, lint, typecheck, unit, integration, E2E and the build on every pull request. Turn on branch protection (below).                                                |
| NFR17 | Request logs, reference IDs, outage alert in 5 minutes    | Staging | Every request is logged with time, user, route, status and duration; errors show a reference ID (ERR12). Set up the uptime monitor below.                                      |
| NFR18 | English, Asia/Karachi, "25 Sep 2026", 24-hour times       | Done    | Company timezone in configuration (D05); date formatting tests.                                                                                                                |
| NFR19 | All configuration through environment variables           | Done    | Developer guide "Deployment" and `.env.example` list every variable; nothing environment-specific is in the code.                                                              |

## Verification rules (Section 19)

| ID   | Rule                                                       | Status  | Evidence or next step                                                                                                                                           |
| ---- | ---------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VA01 | Each story's acceptance criteria pass on staging           | Staging | Walk through the Appendix B.2 stories on staging. Each criterion and its automated test are listed in [acceptance-traceability.md](acceptance-traceability.md). |
| VA02 | Each NFR verified by its method                            | —       | The table above.                                                                                                                                                |
| VA03 | Tests for hours and time checks, D02, every route and role | Done    | API integration tests on every pull request, including the access matrix.                                                                                       |
| VA04 | E2E: sign in, log an entry on a phone, view a dashboard    | Done    | Playwright suite in `e2e/`, run by CI.                                                                                                                          |
| VA05 | Tests on every PR; merge only when they pass               | Done    | CI on every PR. Branch protection makes it enforced (below).                                                                                                    |
| VA06 | Each phase's stories carried out on staging by all roles   | Owner   | One Employee, one Team Lead and one Admin run the Appendix B.2 stories; the project owner signs off.                                                            |
| VA07 | Before go-live: restore drill, security scan, load test    | Staging | The three checks below.                                                                                                                                         |
| VA08 | Definition of done: reviewed PR, tests, staging, docs      | Done    | Pull requests with CI; Admin guide (UD02) and README (UD03) up to date.                                                                                         |

## Go-live steps

1. **Approve the hosting cost (OI03, D24).** A MongoDB Atlas tier with automated backups (Flex or
   higher) and a Render or Railway instance that does not sleep.
2. **Create the Atlas cluster.** Add a database user and allow the host's addresses, then copy the
   connection string.
3. **Create the web service** (Render or Railway), using the build and start commands, health check
   and environment variables in the developer guide's "Deployment" section, with `COMPANY_NAME` set to
   the company's name (DEC-018). Generate the token secret with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

4. **Set up email through Gmail (DEC-017).** Create an app password for the app's mailbox and
   fill in the `SMTP_*` variables and `MAIL_FROM`, as in the developer guide's "Email through Gmail".
   Render's free plan blocks email, so this needs the paid instance from step 1.
5. **Deploy to staging first.** Run `npm run setup:admin` once in the service shell, then set a
   password from the invitation email.
6. **Run the VA07 checks on staging.**
   - **Security scan (NFR09).** Replace the address with staging's, then run:

     ```bash
     docker run --rm -v "$(pwd):/zap/wrk:rw" -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://staging.example.com -r zap-report.html
     ```

     Fix anything high-risk and keep the report.

   - **Load test (NFR01, NFR03).** Follow the developer guide's "Load testing" section, against a separate
     `matz_load_test` database, never the real one.
   - **Restore drill (NFR05).** In Atlas, restore last night's snapshot to a new cluster, point
     staging at it, sign in and check yesterday's entries are there. Record how long it took
     (target: 4 hours or less), then point staging back.
   - **Lighthouse (NFR02, NFR14).** In Chrome DevTools, sign in, open New Log Entry, and run
     Lighthouse for mobile (performance and accessibility).
7. **Demos and sign-off (VA06, NFR13).** An Employee, a Team Lead and an Admin carry out their
   stories on staging, including the timed phone walkthrough. The project owner signs off.
8. **Uptime monitor (NFR04, NFR17).** Use a service such as UptimeRobot or Better Stack to check
   `https://<address>/api/v1/health` every minute and alert the Admin within 5 minutes.
9. **Protect `main`.** Branch protection on a private repository needs GitHub Pro. With it, go
   to **Settings → Branches → Add rule** for `main`, and require a pull request and the `check`
   status to pass (VA05, C07). Dependabot security alerts are already on.
10. **Go live.** Deploy production the same way as staging, run `npm run setup:admin` once, and
    invite the team.
