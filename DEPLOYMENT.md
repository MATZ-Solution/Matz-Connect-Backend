# Deploying MATZ Connect

For the team putting MATZ Connect online. Follow it top to bottom; each step says what to do and how
to check it worked. Plan about two hours the first time.

**What you are deploying:** one Node.js app that serves both the website and its API from one
address (for example `https://connect.matzsolutions.com`), a MongoDB database, and email sent
through a Gmail or Google Workspace mailbox.

**Two ways to host it. Choose one:**

|                    | **A. Own cloud server (recommended)**             | **B. Vercel + MongoDB Atlas**                         |
| ------------------ | ------------------------------------------------- | ----------------------------------------------------- |
| What runs where    | App, MongoDB and web server on one Linux server   | App on Vercel, database on Atlas                      |
| Monthly cost       | Only the server (about $6–12)                     | Vercel Pro + an Atlas tier with backups               |
| Who looks after it | Your team: updates and backups (scripts included) | Mostly the providers                                  |
| Today              | Not set up yet                                    | The demo at `matz-daily-log.vercel.app` runs this way |

The app is the same code either way; only `MONGODB_URI` and a few settings differ.

> Work from the GitHub repository (`git clone`), never from a copied project folder. A copied folder
> can contain private files (database passwords, the Android signing key) that must not go anywhere.

## Files for the deployment team

| File                                  | What it is                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `DEPLOYMENT.md` (this file)           | The steps, in order                                                                                         |
| `deploy/production.env.example`       | Every app setting, each marked REQUIRED or OPTIONAL and explained. Fill it in; never commit the filled copy |
| `deploy/mongod.conf.example`          | MongoDB settings for option A: reachable only from the server, passwords on, replica set                    |
| `deploy/backup-mongodb.sh.example`    | Nightly database backup for option A, keeping 14 days                                                       |
| `deploy/matz-connect.service.example` | Keeps the app running and restarts it after a crash or reboot (option A)                                    |
| `deploy/nginx.conf.example`           | Web server with free HTTPS in front of the app (option A)                                                   |
| `docs/go-live-checklist.md`           | What must be true before real people use it                                                                 |
| `docs/developer-guide.md`             | Background: security design, email, load testing                                                            |

## Before either option

1. **A Google mailbox for the app**, such as `connect@matzsolutions.com`. Turn on **2-Step
   Verification**, then make an **app password** named "MATZ Connect" at
   [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) and keep its 16
   letters (shown once). On Google Workspace an administrator may have to allow app passwords.
2. **A secret for sign-ins.** On any computer with Node.js:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

3. **The address**, for example `connect.matzsolutions.com`, and someone who can change the DNS of
   `matzsolutions.com`.

Keep the app password, the secret and (later) the database passwords in a password manager only.

---

## Option A: own cloud server

A Linux server with **Ubuntu 22.04 or 24.04**, at least **1 CPU, 2 GB memory and 25 GB disk**, from
any provider (DigitalOcean, AWS Lightsail, Hetzner, a local data centre…). Run the commands on the
server over SSH as a user with `sudo`.

### A1. Prepare the server

```bash
sudo apt-get update && sudo apt-get -y upgrade
sudo apt-get install -y git nginx certbot python3-certbot-nginx curl gnupg openssl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo useradd --system --create-home --home-dir /opt/matz-connect matz

# Firewall: only SSH and the website. The database port is never opened.
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw --force enable
```

**Check:** `node --version` shows `v22…`.

### A2. Get the code

```bash
sudo -u matz git clone https://github.com/hasanwebpro/matz-connect.git /opt/matz-connect/app
cd /opt/matz-connect/app
```

All later commands run from this folder.

### A3. Install MongoDB 8.0

For Ubuntu 22.04 keep `jammy` below; for 24.04 write `noble` instead.

```bash
curl -fsSL https://www.mongodb.org/static/pgp/server-8.0.asc \
  | sudo gpg -o /usr/share/keyrings/mongodb-server-8.0.gpg --dearmor
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/8.0 multiverse" \
  | sudo tee /etc/apt/sources.list.d/mongodb-org-8.0.list
sudo apt-get update && sudo apt-get install -y mongodb-org
```

### A4. Set MongoDB up for the app

The app saves related changes together (transactions), which MongoDB allows only on a **replica
set**. A single server on its own is a valid replica set. MongoDB will also require a password.

1. **The key file** that a password-protected replica set needs, and the settings:

   ```bash
   sudo sh -c 'openssl rand -base64 756 > /etc/mongod.key'
   sudo chown mongodb:mongodb /etc/mongod.key && sudo chmod 400 /etc/mongod.key
   sudo cp deploy/mongod.conf.example /etc/mongod.conf
   sudo systemctl enable --now mongod
   ```

2. **Start the replica set and create two users.** Open the MongoDB shell with `mongosh` and run
   these one line at a time. Each `passwordPrompt()` asks you to type a password: use long ones
   made of **letters and digits only**, and keep them in the password manager.

   ```js
   rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })
   use admin
   db.createUser({ user: 'admin', pwd: passwordPrompt(), roles: ['root'] })
   db.auth('admin', passwordPrompt())
   db.createUser({ user: 'matz', pwd: passwordPrompt(), roles: [{ role: 'readWrite', db: 'matz_connect' }] })
   exit
   ```

   Wait about 5 seconds after `rs.initiate` before the next line. `admin` is for your team only;
   the app uses `matz`, which can reach nothing but its own database.

**Check** (prints `1`):

```bash
mongosh "mongodb://matz:<matz password>@127.0.0.1:27017/matz_connect?replicaSet=rs0&authSource=admin" --quiet --eval "db.runCommand({ ping: 1 }).ok"
```

### A5. Settings and build

```bash
sudo -u matz cp deploy/production.env.example backend/.env
sudo -u matz nano backend/.env
```

Fill in every **REQUIRED** setting; the file explains each one. For this option:

- `MONGODB_URI`: the line marked **A**, with the `matz` password from step A4.
- `APP_ORIGIN`: `https://connect.matzsolutions.com` (your chosen address).
- `JWT_ACCESS_SECRET`: the secret you made before starting.
- `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`: the mailbox and its app password.
- `FIRST_ADMIN_NAME`, `FIRST_ADMIN_EMAIL`: the first Admin (step A8).

Then:

```bash
sudo chmod 600 backend/.env
sudo -u matz npm ci --include=dev
sudo -u matz npm run build
```

`COMPANY_NAME` must be set before `npm run build`: the website reads it while it is built.

### A6. Keep the app running

```bash
sudo cp deploy/matz-connect.service.example /etc/systemd/system/matz-connect.service
sudo systemctl daemon-reload && sudo systemctl enable --now matz-connect
```

**Check:** `curl http://127.0.0.1:4000/api/v1/health` answers `{"status":"ok","database":"up"}`.
If not, run `journalctl -u matz-connect -n 50`: the first lines name the setting that is missing or
wrong.

### A7. The address and HTTPS

1. Where `matzsolutions.com`'s DNS is managed, add an **A record**: name `connect`, value the
   server's public IP. It can take up to an hour to work.
2. On the server (put a real email address for certificate notices):

   ```bash
   sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/matz-connect
   sudo ln -s /etc/nginx/sites-available/matz-connect /etc/nginx/sites-enabled/
   sudo rm -f /etc/nginx/sites-enabled/default
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d connect.matzsolutions.com --redirect -m it@matzsolutions.com --agree-tos -n
   ```

**Check:** `https://connect.matzsolutions.com/api/v1/health` in a browser shows
`{"status":"ok","database":"up"}`, with the padlock. The certificate renews by itself.

### A8. The first Admin

```bash
sudo -u matz npm run setup:admin
```

The Admin gets an email with a link to choose their password. Running it again never makes a second
Admin.

**Check:** the Admin signs in, adds a team, then an employee (name, email, CNIC, contact number and
both addresses). The employee receives an invitation email.

### A9. Backups (do not skip)

Follow the notes at the top of `deploy/backup-mongodb.sh.example`: a nightly backup at 02:00 that
keeps 14 days. Also copy `/var/backups/matz` somewhere else (another server or cloud storage) every
day; a backup kept only on the same disk is lost with it. Restore one backup to a test database once
to prove it works.

### Updating the app later (option A)

```bash
cd /opt/matz-connect/app
sudo -u matz git pull
sudo -u matz npm ci --include=dev
sudo -u matz npm run build
sudo systemctl restart matz-connect
```

**Roll back:** `sudo -u matz git checkout <previous commit>`, then the same build and restart.

### Moving the current demo data across (optional)

The demo on Atlas holds the 5 starting accounts. To bring them over instead of starting empty, run
this on the server once, with the Atlas address that the project owner gives you privately:

```bash
mongodump --uri "<Atlas address>" --db matz_dailylog --archive=demo.gz --gzip
mongorestore --uri "mongodb://matz:<matz password>@127.0.0.1:27017/?replicaSet=rs0&authSource=admin" \
  --archive=demo.gz --gzip --nsFrom='matz_dailylog.*' --nsTo='matz_connect.*'
rm demo.gz
```

Then skip step A8: the Admin account already exists, with the same password as on the demo.

---

## Option B: Vercel + MongoDB Atlas

How the current demo runs. Less to look after, but two monthly subscriptions.

1. **Atlas:** create a cluster near the office (AWS Mumbai, `ap-south-1`), a database user with a
   generated password, **Network Access** `0.0.0.0/0` (Vercel has no fixed addresses), then
   **Connect → Drivers** and copy the address with `matz_connect` as the database name before the
   `?`. Use a paid tier with backups (Flex or M10) for real data.
2. **Vercel (Pro plan; the free plan forbids commercial use):** **Add New → Project**, import the
   GitHub repository and leave the commands as they are (`vercel.json` sets them). **Settings →
   Functions → Region:** Mumbai (`bom1`).
3. **Settings → Environment Variables:** every REQUIRED setting in `deploy/production.env.example`
   except `NODE_ENV`, `PORT` and `WEB_DIST_DIR`, which Vercel handles. Use the `MONGODB_URI` line
   marked **B**, add `MONGODB_MAX_POOL_SIZE=5`, and mark the secrets **Sensitive**. Leave out
   `APP_ORIGIN` until a custom domain is added.
4. **Deploy.** Every push to `main` then deploys by itself.
5. **Own address:** **Settings → Domains → Add** `connect.matzsolutions.com`, add the record Vercel
   shows at the DNS provider, set `APP_ORIGIN` to it and redeploy.
6. **First Admin:** on any computer with Node.js 22, clone the repository, put the same settings
   plus `NODE_ENV=production`, `FIRST_ADMIN_NAME` and `FIRST_ADMIN_EMAIL` in `backend/.env`, run
   `npm ci && npm run setup:admin`, then delete `backend/.env`.

**Check:** `https://<project>.vercel.app/api/v1/health` answers `{"status":"ok","database":"up"}`.
If it answers 503, the deployment's **Logs** name the problem. If Vercel asks visitors to sign in,
turn off **Settings → Deployment Protection → Vercel Authentication** for production.
**Roll back:** **Deployments** → the last good one → **⋯ → Instant Rollback**.

---

## After it is live

- **Android app:** it opens the address it was built with (`matz-daily-log.vercel.app` today).
  Rebuild it for the new address (`android/README.md`) and put the new file on the site.
- At least two people in the company have access to the server (option A) or to Vercel and Atlas
  (option B), each with two-step sign-in.
- Go through [docs/go-live-checklist.md](docs/go-live-checklist.md).

## If something goes wrong

| What you see                                                       | What to do                                                                                                             |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Health check fails or answers 503                                  | Read the first log lines (`journalctl -u matz-connect -n 50`, or Vercel's Logs); fix that setting; restart or redeploy |
| `"database":"down"`                                                | Check `MONGODB_URI`: the `matz` password, `replicaSet=rs0` and `authSource=admin` (A), or Atlas Network Access (B)     |
| "Transaction numbers are only allowed on a replica set" in the log | MongoDB is not running as a replica set: redo step A4                                                                  |
| Invitation emails never arrive                                     | Check `SMTP_USER`, `SMTP_PASS` (the app password, no spaces) and that `MAIL_FROM` uses the same address                |
| A person cannot sign in                                            | The Admin uses **Employees → ⋯ → Send password reset link** or **Set new password**                                    |
| The website shows the wrong company name                           | `COMPANY_NAME` changed after building: build again (A) or redeploy (B)                                                 |
