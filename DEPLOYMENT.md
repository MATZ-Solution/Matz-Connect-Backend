# Deploying MATZ Connect

For the team putting MATZ Connect online on your own cloud server. Follow it top to bottom; each
step says what to do and how to check it worked. Plan about two hours the first time.

**What you are deploying:** one Node.js app that serves both the website and its API from one
address (for example `https://connect.matzsolutions.com`), a MongoDB database on the same server,
and email sent through a Gmail or Google Workspace mailbox. The code is in two repositories:

| Repository                                                                               | Holds                                           | Goes to                 |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------- |
| [Matz-Connect-Backend](https://github.com/MATZ-Solution/Matz-Connect-Backend) (this one) | The API and the server setup files in `deploy/` | `/opt/matz-connect/api` |
| [Matz-Connect-Frontend](https://github.com/MATZ-Solution/Matz-Connect-Frontend)          | The website                                     | `/opt/matz-connect/web` |

## Before you start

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

## The server

A Linux server with **Ubuntu 22.04 or 24.04**, at least **1 CPU, 2 GB memory and 25 GB disk**, from
any provider. Run the commands on the server over SSH as a user with `sudo`.

### 1. Prepare the server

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

### 2. Get the code

```bash
sudo -u matz git clone https://github.com/MATZ-Solution/Matz-Connect-Backend.git /opt/matz-connect/api
sudo -u matz git clone https://github.com/MATZ-Solution/Matz-Connect-Frontend.git /opt/matz-connect/web
cd /opt/matz-connect/api
```

Both repositories are private: when asked, sign in with a GitHub access token that can read them.
All later commands run from the `api` folder unless the step says otherwise.

### 3. Install MongoDB 8.0

For Ubuntu 22.04 keep `jammy` below; for 24.04 write `noble` instead.

```bash
curl -fsSL https://www.mongodb.org/static/pgp/server-8.0.asc \
  | sudo gpg -o /usr/share/keyrings/mongodb-server-8.0.gpg --dearmor
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/8.0 multiverse" \
  | sudo tee /etc/apt/sources.list.d/mongodb-org-8.0.list
sudo apt-get update && sudo apt-get install -y mongodb-org
```

### 4. Set MongoDB up for the app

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

### 5. Settings and build

```bash
sudo -u matz cp deploy/production.env.example backend/.env
sudo -u matz nano backend/.env
```

Fill in every **REQUIRED** setting; the file explains each one. For this option:

- `MONGODB_URI`: the line marked **A**, with the `matz` password from step 4.
- `APP_ORIGIN`: `https://connect.matzsolutions.com` (your chosen address).
- `JWT_ACCESS_SECRET`: the secret you made before starting.
- `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`: the mailbox and its app password.
- `FIRST_ADMIN_NAME`, `FIRST_ADMIN_EMAIL`: the first Admin (step 8).

Then:

```bash
sudo chmod 600 backend/.env
sudo -u matz npm ci --include=dev
sudo -u matz npm run build

# The website (the Frontend repository)
cd /opt/matz-connect/web
sudo -u matz cp frontend/.env.example frontend/.env    # set COMPANY_NAME
sudo -u matz npm ci --include=dev
sudo -u matz npm run build
cd /opt/matz-connect/api
```

Use the same `COMPANY_NAME` in both. The website reads its copy while it is built, and the app
serves the built website from `WEB_DIST_DIR`, so build the website before starting the app.

### 6. Keep the app running

```bash
sudo cp deploy/matz-connect.service.example /etc/systemd/system/matz-connect.service
sudo systemctl daemon-reload && sudo systemctl enable --now matz-connect
```

**Check:** `curl http://127.0.0.1:4000/api/v1/health` answers `{"status":"ok","database":"up"}`.
If not, run `journalctl -u matz-connect -n 50`: the first lines name the setting that is missing or
wrong.

### 7. The address and HTTPS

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

### 8. The first Admin

```bash
sudo -u matz npm run setup:admin
```

The Admin gets an email with a link to choose their password. Running it again never makes a second
Admin.

**Check:** the Admin signs in, adds a team, then an employee (name, email, CNIC, contact number and
both addresses). The employee receives an invitation email.

### 9. Backups (do not skip)

Follow the notes at the top of `deploy/backup-mongodb.sh.example`: a nightly backup at 02:00 that
keeps 14 days. Also copy `/var/backups/matz` somewhere else (another server or cloud storage) every
day; a backup kept only on the same disk is lost with it. Restore one backup to a test database once
to prove it works.

---

## Updating later

```bash
cd /opt/matz-connect/api && sudo -u matz git pull && sudo -u matz npm ci --include=dev && sudo -u matz npm run build
cd /opt/matz-connect/web && sudo -u matz git pull && sudo -u matz npm ci --include=dev && sudo -u matz npm run build
sudo systemctl restart matz-connect
```

Always restart after building the website: the app reads its list of files when it starts.

**Roll back:** `sudo -u matz git checkout <previous commit>` in the repository concerned, then the
same build and restart.

## Moving the demo data across (optional)

The earlier demo database is on MongoDB Atlas. To bring them over instead of starting empty, run
this on the server once, with the Atlas address that you are given privately:

```bash
mongodump --uri "<Atlas address>" --db matz_dailylog --archive=demo.gz --gzip
mongorestore --uri "mongodb://matz:<matz password>@127.0.0.1:27017/?replicaSet=rs0&authSource=admin" \
  --archive=demo.gz --gzip --nsFrom='matz_dailylog.*' --nsTo='matz_connect.*'
rm demo.gz
```

Then skip step 8: the Admin account already exists, with the same password as on the demo.

## After it is live

- At least two people in the company have access to the server, each with two-step sign-in.
- Go through [docs/go-live-checklist.md](docs/go-live-checklist.md).

## If something goes wrong

| What you see                                                       | What to do                                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Health check fails or answers 503                                  | Read the first log lines (`journalctl -u matz-connect -n 50`); fix that setting; restart                |
| `"database":"down"`                                                | Check `MONGODB_URI`: the `matz` password, `replicaSet=rs0` and `authSource=admin`                       |
| "Transaction numbers are only allowed on a replica set" in the log | MongoDB is not running as a replica set: redo step 4                                                    |
| Invitation emails never arrive                                     | Check `SMTP_USER`, `SMTP_PASS` (the app password, no spaces) and that `MAIL_FROM` uses the same address |
| A person cannot sign in                                            | The Admin uses **Employees → ⋯ → Send password reset link** or **Set new password**                     |
| The website shows the wrong company name                           | `COMPANY_NAME` changed after building: build the website and restart                                    |
