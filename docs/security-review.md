# Security review before go-live

**Date:** 26 Sep 2026. **Scope:** the source code and dependencies in this repository (API, web
app, shared package, scripts). This was a static review: nothing was tested against a live
system. **Method:** dependency audit, a scan of the source and git history for secrets, then
manual review against the OWASP Top 10 (R05) and the SRS security requirements (Section 8, D06–D08,
D19, D23, NFR06–NFR11). It complements the ZAP baseline scan that NFR09 requires on staging.

## Summary

No critical, high or medium issues were found. All three findings are fixed, with tests: one
dependency advisory (not reachable from this app), one low-severity hardening point, and public
source maps.

| Severity | Found | Fixed |
| -------- | ----- | ----- |
| Critical | 0     | —     |
| High     | 0     | —     |
| Medium   | 0     | —     |
| Low      | 1     | 1     |
| Info     | 2     | 2     |

## Findings

### SR-01: uuid advisory through exceljs (Info, fixed)

- **Where:** `exceljs@4.4.0` depends on `uuid@8.3.2`, which is affected by GHSA-w5hq-g745-h8pq
  (a missing buffer bounds check in v3, v5 and v6 when a buffer is passed in).
- **Impact:** none here. exceljs only calls `uuid.v4()` without a buffer, and only for
  conditional formatting, which the exports do not use.
- **Fix:** an npm `overrides` entry gives exceljs `uuid@11.1.1`. `npm audit` now reports 0
  vulnerabilities, and the Excel export tests pass.

### SR-02: Control characters in the sign-in return path (Low, fixed)

- **Where:** `frontend/src/core/navigation/safe-redirect.ts`.
- **Issue:** `?next=` was checked for `//` and `/\` at the start. Browsers remove tabs and line
  breaks from URLs, so `/<tab>/evil.example` would become `//evil.example`, another site.
  React Router's history API refuses to change origin, so this was not exploitable in practice.
  The check should not depend on that.
- **Fix:** paths containing any ASCII control character fall back to the home page, with tests
  (CWE-601).

### SR-03: Public source maps (Info, fixed)

- **Where:** `frontend/vite.config.ts` built source maps, and the API served them with the app.
- **Impact:** anyone could read the web app's original source. It contains no secrets (the
  browser never holds any), but a ZAP scan would list it.
- **Fix:** at the owner's request, maps are now built as `hidden`: the published files no longer
  point to them, and the API answers 404 for any `.map` file. They stay on the server for
  reading production stack traces. Tested.

## What was verified

| Area                     | Result                                                                                                                                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secrets                  | No credentials in the source or git history; only `.env.example`, with placeholders, is tracked. Production start-up refuses a weak token secret, console email and a bcrypt cost below 12.                                             |
| Authentication           | JWT algorithm pinned (HS256), issuer and audience checked. The session and the employee's status and role are re-read on every request, so sign-out, deactivation and role changes apply at once.                                       |
| Sessions                 | Refresh token in an HttpOnly, SameSite=Strict cookie scoped to `/auth`, Secure in production; rotated on every use with reuse detection. The access token lives only in memory.                                                         |
| Passwords                | bcrypt cost 12; a dummy comparison for unknown emails, so timing does not reveal accounts; 72-byte bcrypt limit enforced. Resetting a password ends all sessions; changing it ends all others.                                          |
| One-time links           | 256-bit random tokens stored as SHA-256 hashes, single use (atomic), expiring, sent in the URL fragment so they never reach server logs.                                                                                                |
| Brute force              | Lockout after 5 failures (D08) and per-address rate limits on sign-in, refresh and every password route.                                                                                                                                |
| Authorization (A01)      | Every route declares its access, and a test calls every route as each role and signed out. Entry queries always filter by owner (no IDOR); owner and team come from the session, never the request.                                     |
| Injection (A03)          | Every request validated with Zod: object values such as `{"$gt": ""}` are rejected, IDs must be ObjectIds, sort fields come from an allowlist, and search text is regex-escaped and length-limited. Exports escape formula cells (D19). |
| XSS                      | React escapes all output; no raw HTML anywhere in the web app. CSP allows scripts only from the app's own address.                                                                                                                      |
| Headers and CORS (A05)   | Helmet: CSP, HSTS, no framing, no MIME sniffing, no `X-Powered-By`. CORS allows only the app's own address. JSON bodies capped at 100 KB.                                                                                               |
| Redirects                | The HTTPS redirect is built from the configured address, not the `Host` header; `?next=` accepts only in-app paths (SR-02).                                                                                                             |
| Files                    | Static files, including pre-compressed copies, are served only from the build; export file names are built from validated values.                                                                                                       |
| Errors and logging (A09) | Unexpected errors return a reference ID and no internals. Logs hold method, URL, status, duration and user ID, never headers, cookies, bodies or passwords. Refused requests are logged.                                                |
| Audit trail (NFR11)      | Records are written in the same transaction as the change and have no update or delete routes.                                                                                                                                          |
| Dependencies (A06)       | `npm audit`: 0 vulnerabilities after SR-01. CI keeps the lockfile reproducible.                                                                                                                                                         |

## Recommendations

1. Run the ZAP baseline scan on staging, as the go-live checklist describes (NFR09).
2. Dependabot security alerts were switched on after this review, so new advisories in
   dependencies are reported. Branch protection for `main` (CI must pass before merging) needs
   GitHub Pro for a private repository; until the owner decides, every change goes through a pull
   request that is merged only when CI passes.
3. Repeat `npm audit` before each release.
