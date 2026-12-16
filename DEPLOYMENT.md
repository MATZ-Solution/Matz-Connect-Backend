# Deploying MATZ Connect

For the person putting MATZ Connect online. Follow it top to bottom; each step says what to do and
how to check it worked. It takes about an hour the first time.

**What you are deploying:** one web address that serves the app and its API, on **Vercel**, with
the data in **MongoDB Atlas** and email sent through a **Gmail or Google Workspace** mailbox.

> Work from the GitHub repository (`git clone`), never from a copied project folder. A copied
> folder can contain private files (database passwords, the Android signing key) that must not be
> uploaded anywhere.

## 1. What you need first

| Account                                                           | Why                                                                    | Who owns it |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------- |
| GitHub access to this repository                                  | Vercel builds from it                                                  | The company |
| [Vercel](https://vercel.com), **Pro plan**                        | Hosting. The free Hobby plan forbids commercial use                    | The company |
| [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)              | The database. Use a paid tier with backups (Flex or M10) for real data | The company |
| A Google mailbox for the app, such as `connect@matzsolutions.com` | Sends invitations and password resets                                  | The company |

Install **Node.js 22** on your computer to run the one-time Admin set-up (step 6).

## 2. Create the database (Atlas)

1. Create a cluster in the region nearest the office (for Pakistan: AWS Mumbai, `ap-south-1`).
2. **Database Access → Add user:** a generated password, role "Read and write to any database".
3. **Network Access:** add `0.0.0.0/0`. Vercel has no fixed addresses, so the long generated
   password is what protects the database.
4. **Connect → Drivers:** copy the connection string, put the password in, and add a database
   name before the `?`:

   ```
   mongodb+srv://<user>:<password>@<cluster>/matz_connect?retryWrites=true&w=majority
   ```

   Keep it private. It goes into Vercel as `MONGODB_URI`.

## 3. Create the email password (Google)

1. Sign in to the app's mailbox and turn on **2-Step Verification**.
2. Open [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), create an
   app password named "MATZ Connect", and copy the 16 characters (shown once). On Google
   Workspace an administrator may have to allow app passwords first.

## 4. Create the Vercel project

1. In Vercel: **Add New → Project**, import this GitHub repository. Leave the framework,
   root directory and commands as they are: `vercel.json` sets them.
2. **Settings → Functions → Function Region:** the same region as the database (Mumbai, `bom1`).
3. **Settings → Environment Variables**, for all environments:

| Variable                                  | Value                                                                                        |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                             | The connection string from step 2. Mark it **Sensitive**                                     |
| `JWT_ACCESS_SECRET`                       | A new random secret, see below. Mark it **Sensitive**                                        |
| `COMPANY_NAME`                            | `MATZ Solutions`                                                                             |
| `COMPANY_TIMEZONE`                        | `Asia/Karachi`                                                                               |
| `MONGODB_MAX_POOL_SIZE`                   | `5`                                                                                          |
| `TRUST_PROXY`                             | `1`                                                                                          |
| `MAIL_TRANSPORT`                          | `smtp`                                                                                       |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `smtp.gmail.com` / `465` / `true`                                                            |
| `SMTP_USER`                               | The mailbox address                                                                          |
| `SMTP_PASS`                               | The app password from step 3, without spaces. Mark it **Sensitive**                          |
| `MAIL_FROM`                               | `MATZ Connect <the same mailbox address>`                                                    |
| `APP_ORIGIN`                              | Only if you add your own domain: `https://connect.matzsolutions.com`. Otherwise leave it out |

Make the secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Do not set `NODE_ENV`; Vercel sets it. Every setting is explained in `backend/.env.example`.

4. **Deploy.** From then on, every push to `main` deploys by itself.

**Check:** open `https://<your-project>.vercel.app/api/v1/health`. It must answer
`{"status":"ok","database":"up"}`. If it answers 503, open the deployment's **Logs**: the first line
says which setting is missing or wrong ("MATZ Connect could not start: …"). If Vercel asks you to
sign in to Vercel, turn off **Settings → Deployment Protection → Vercel Authentication** for
production.

## 5. Your own address (optional)

**Settings → Domains → Add**, for example `connect.matzsolutions.com`, and add the DNS record Vercel
shows at your domain registrar. Then set `APP_ORIGIN` to that address and redeploy, so emailed links
use it. If the Android app is used, its settings must point to the new address too (see
`android/README.md`) and it must be rebuilt.

## 6. Create the first Admin

On your computer, in the cloned repository:

```bash
npm ci
npm run build
```

Create `backend/.env` with the same `MONGODB_URI`, `JWT_ACCESS_SECRET` and email settings as
Vercel, plus `APP_ORIGIN` (the live address), `NODE_ENV=production`, `COMPANY_NAME`,
`FIRST_ADMIN_NAME` and `FIRST_ADMIN_EMAIL`. Then:

```bash
npm run setup:admin
```

The Admin gets an email with a link to choose their password. Running it again never creates a
second Admin. Delete `backend/.env` from your computer afterwards.

**Check:** the Admin signs in, adds a team, then adds an employee (name, email, CNIC, contact
number, both addresses). The employee receives an invitation email.

## 7. Before real people use it

- Atlas: backups on, kept at least 7 days. Do one test restore to a new cluster and note how long
  it took.
- Atlas and Vercel: two people in the company have owner access, with two-step sign-in.
- Keep the secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `SMTP_PASS`) only in Vercel and a
  password manager.
- Go through [docs/go-live-checklist.md](docs/go-live-checklist.md).

## Updating and rolling back

- **Update:** push or merge to `main`. Vercel builds and deploys it in about two minutes.
- **Roll back:** Vercel → **Deployments** → the last good one → **⋯ → Instant Rollback**. Nothing is
  rebuilt and the database is untouched.

## If something goes wrong

| What you see                   | What to do                                                                          |
| ------------------------------ | ----------------------------------------------------------------------------------- |
| Health check answers 503       | Read the first line of the deployment's Logs; fix that setting and redeploy         |
| `"database":"down"`            | Check `MONGODB_URI` and Atlas Network Access (`0.0.0.0/0`)                          |
| Invitation emails never arrive | Check `SMTP_USER`, `SMTP_PASS` and that `MAIL_FROM` uses the same address           |
| A person cannot sign in        | The Admin uses **Employees → ⋯ → Send password reset link** or **Set new password** |

More detail: [docs/developer-guide.md](docs/developer-guide.md) (security, backups, load testing)
and [docs/production-deployment-plan.md](docs/production-deployment-plan.md) (costs and options).
