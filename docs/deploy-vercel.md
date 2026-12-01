# Deploying to Vercel (free demo)

How to put MATZ Daily Log online on Vercel's free plan, with a MongoDB Atlas free cluster and the
demo company in it (DEC-026). It is for showing and testing the app. Read "Limits" before using it
for anything else.

## How it fits together

One Vercel project serves everything from one address:

- **The web app** is built to static files and served by Vercel's CDN.
- **The API** runs as a single Vercel Function. `vercel.json` sends every `/api/*` request to it,
  so the browser sees one address and the sign-in cookie keeps `SameSite=Strict`.
- **The database** is MongoDB Atlas. The API opens its connections on the first request an
  instance receives and reuses them while the instance stays warm.

The build is `npm run vercel-build` (`scripts/vercel-build.mjs`). It builds the shared package,
the API and the web app, and removes source maps (SR-03) and precompressed copies from the static
files.

## One-time set-up

### 1. MongoDB Atlas (free M0)

1. Create an account at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas/register) and
   a free **M0** cluster, in the region nearest your users.
2. **Database Access:** add a user with a generated password and the role "Read and write to any
   database".
3. **Network Access:** allow `0.0.0.0/0`. Vercel has no fixed addresses on the free plan, so the
   user's password is what protects the database; use a long generated one.
4. **Connect → Drivers:** copy the connection string, put the password in, and add the database
   name before the `?`: `mongodb+srv://<user>:<password>@<cluster>/matz_demo?retryWrites=true&w=majority`.
   The name must end in `demo` (the seed refuses anything else).
5. Paste it into `MONGODB_URI` in `backend/.env.vercel` (git-ignored).

### 2. Fill the database with the demo company

```bash
npm run build
npm run demo:seed:atlas -w @matz/api
```

It prints the three sign-in addresses; the password is `DEMO_PASSWORD` in `backend/.env.vercel`.
Run it again with `-- --reset` to start over with fresh dates.

### 3. Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub, choose **Add New → Project**, and import
   this repository. Leave the root directory, framework ("Other") and commands as they are:
   `vercel.json` sets them.
2. Before the first deploy, add the environment variables below (**Settings → Environment
   Variables**, all environments).
3. **Settings → Functions → Function Region:** choose the region nearest your Atlas cluster, so
   each database call is short.
4. Deploy. Every later push to `main` deploys again by itself.

| Variable                                 | Value                                                                                                    |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                            | The Atlas connection string from step 1 (mark it Sensitive)                                              |
| `JWT_ACCESS_SECRET`                      | At least 32 random characters (mark it Sensitive)                                                        |
| `COMPANY_NAME`                           | `MATZ Solutions`. Read at build time too, so changing it needs a redeploy                                |
| `MONGODB_MAX_POOL_SIZE`                  | `5`, so many instances cannot exhaust Atlas's connection limit                                           |
| `TRUST_PROXY`                            | `1`                                                                                                      |
| `MAIL_TRANSPORT`                         | `smtp` (production refuses console email)                                                                |
| `SMTP_HOST` / `SMTP_PORT`                | `smtp.gmail.com` / `465`                                                                                 |
| `SMTP_SECURE`                            | `true`                                                                                                   |
| `SMTP_USER` / `SMTP_PASS`                | The mailbox and its Google app password (mark `SMTP_PASS` Sensitive)                                     |
| `MAIL_FROM`                              | `MATZ Daily Log <the same mailbox address>`                                                              |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Optional: switches on the Admin's phone alerts (see the developer guide). Mark the private key Sensitive |

`APP_ORIGIN` is not needed: the API uses Vercel's own production address. Set it only when a
custom domain is added. Do not set `NODE_ENV`; Vercel sets it.

Generate the secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Check it

```bash
curl https://<your-project>.vercel.app/api/v1/health
```

It should answer `{"status":"ok","database":"up"}`. Then sign in as one of the demo accounts. If
Vercel asks you to sign in to Vercel first, turn off **Settings → Deployment Protection → Vercel
Authentication** for production.

If the health check answers 503, open the deployment's **Logs**: the first line says what is
missing or wrong ("MATZ Daily Log could not start: …").

## Updating and rolling back

- **Update:** merge to `main`; Vercel builds and deploys it.
- **Roll back:** **Deployments**, open the last good one, **⋯ → Instant Rollback**. Nothing is
  rebuilt, and the database is untouched.

## Limits

- **The free Hobby plan is for personal, non-commercial use** (Vercel's terms). It suits this test
  and demo. Real use by MATZ belongs on a Pro plan, or on the always-on hosting in the developer guide.
- **Atlas M0 has no backups** (NFR05 needs them) and a small connection limit. Use a paid tier
  before it holds real data.
- **The sign-in rate limiter counts per instance.** The per-account lockout (D08) is kept in the
  database and is exact; the per-address limit is best-effort when several instances run.
- **The first request after a quiet spell is slower** while the instance starts and connects.
- **Email depends on Vercel allowing outgoing SMTP.** Send one invitation and one password reset
  after the first deploy to confirm it.
