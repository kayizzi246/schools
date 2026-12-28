# Deployment — Coolify builds from GitHub (Contabo VPS)

Push to `main` → Coolify pulls the code, builds the images on the VPS and redeploys. Everything runs in one
Coolify resource: `docker-compose.coolify.yml`.

```
GitHub push (main) ──► Coolify ── build ──► postgres, redis, storage ──► migrate (release job) ──► api, worker ──► web
                                            files (nginx gateway: every domain lands here, routed by port)
```

The release job (`apps/api/scripts/release.cjs`) runs on every deploy:

1. database migrations (waits up to ~60 s for Postgres; a failure stops the deploy),
2. storage buckets and CORS (idempotent),
3. the first super admin from `ADMIN_PHONE` / `ADMIN_NAME` / `ADMIN_PASSWORD`, only while no super admin exists.

Postgres and Redis passwords are Coolify magic variables (`SERVICE_PASSWORD_POSTGRES`, `SERVICE_PASSWORD_REDIS`):
Coolify generates them; nothing to set by hand.

Until there is a domain, use the free `sslip.io` names (they resolve to the IP inside them; Coolify gets real
HTTPS certificates for them):

| Domain → internal port (all on service `files`) | Address now                            | Later                         |
| ----------------------------------------------- | -------------------------------------- | ----------------------------- |
| site → **3000** (web)                           | `https://161.97.109.77.sslip.io`       | `https://yourdomain.ug`       |
| api → **4000** (api)                            | `https://api.161.97.109.77.sslip.io`   | `https://api.yourdomain.ug`   |
| files → **8333** (storage)                      | `https://files.161.97.109.77.sslip.io` | `https://files.yourdomain.ug` |

## 1. Create the resource

Project → **+ New Resource → Git Repository (with GitHub App)** (create the GitHub App the first time and give it
access to the repository).

- Repository `schools`, branch `main`, **Build Pack: Docker Compose**, Docker Compose Location
  `/docker-compose.coolify.yml`, base directory `/`.
- **Connect to Predefined Network: OFF** (services find each other by name inside the stack).
- **Domains:** this Coolify version attaches every domain of the resource to the service `files`, which is an nginx
  gateway (`infra/gateway`) that routes by **host name** (`api.*` → api, `files.*` → storage, else → web; the
  ports do not matter). Keep the `api.` and `files.` prefixes on your own domain later. Add all three on the `files`
  service: `https://161.97.109.77.sslip.io` port **3000**, `https://api.161.97.109.77.sslip.io` port **4000**,
  `https://files.161.97.109.77.sslip.io` port **8333**.

## 2. Environment variables

Generate the secrets once (`openssl rand -hex 32`, all different) and keep them: changing `JWT_*` logs everyone
out, changing `S3_*` makes stored files unreachable.

```
# On a real domain, list BOTH apex and www, comma-separated, or visitors on the one you omit get
# "something went wrong" (CORS/CSRF block): WEB_ORIGIN=https://yourdomain.com,https://www.yourdomain.com
WEB_ORIGIN=https://161.97.109.77.sslip.io
API_PUBLIC_URL=https://api.161.97.109.77.sslip.io
COOKIE_DOMAIN=.161.97.109.77.sslip.io
NEXT_PUBLIC_SITE_URL=https://161.97.109.77.sslip.io
NEXT_PUBLIC_API_URL=https://api.161.97.109.77.sslip.io
NEXT_PUBLIC_BRAND_NAME=SchoolsPortal UG
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
REVALIDATE_SECRET=
S3_ENDPOINT=https://files.161.97.109.77.sslip.io
S3_PUBLIC_URL=https://files.161.97.109.77.sslip.io
S3_ACCESS_KEY=<openssl rand -hex 12>
S3_SECRET_KEY=
SMS_ENABLED=true
SMS_PROVIDER=egosms
EGOSMS_USERNAME=
EGOSMS_PASSWORD=
EGOSMS_SENDER_ID=
PESAPAL_ENV=mock
# first super admin (used once; you can delete these three after the first deploy)
ADMIN_PHONE=07XXXXXXXX
ADMIN_NAME=Your Name
ADMIN_PASSWORD=<at least 8 characters, letters and a number>
```

`SERVICE_PASSWORD_POSTGRES` and `SERVICE_PASSWORD_REDIS` appear by themselves after the first save/deploy. Never
change them later (the database keeps the first password).

## 3. Deploy

Click **Deploy**. The first build takes about 10 minutes. Then:

- `https://api.161.97.109.77.sslip.io/health` → `"status":"ok"`
- open `https://161.97.109.77.sslip.io` and log in with `ADMIN_PHONE` / `ADMIN_PASSWORD`.

Every push to `main` redeploys automatically.

If the build log ends with `Killed` or `exit code 137`, the server ran out of memory while building. Add swap once
(SSH as root):

```bash
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 4. Backups

Automatic and free: the `backup` service of this stack (`infra/backup/`) writes to the `backups` volume.

| What                       | When                                              | Kept    | Where on the server       |
| -------------------------- | ------------------------------------------------- | ------- | ------------------------- |
| Database (`pg_dump -Fc`)   | at every start/deploy and nightly 02:00 Kampala   | 14 days | `backups` volume `/db`    |
| Uploaded files (SeaweedFS) | weekly (Sunday night), and at start if none exist | 4 weeks | `backups` volume `/files` |

The service is "unhealthy" in Coolify when the last database backup is older than 26 hours; its logs show each
backup. Change retention with `BACKUP_DB_DAYS` / `BACKUP_FILES_DAYS`.

**Off-server copy (weekly):** backups on the server do not survive losing the server. On your PC, from the
repository folder:

```powershell
powershell -ExecutionPolicy Bypass -File infra\scripts\download-backups.ps1
```

It copies the newest database dump and files archive to `Documents\edu-backups\<date>` (asks for the root
password). Keep a few weeks of these, ideally also on an external disk or Google Drive.

**Check a backup (monthly):** `infra/scripts/restore-test.sh <file.dmp>` (needs Docker; Git Bash on Windows) loads it
into a throwaway database and prints row counts.

**Restore on the server** (SSH as root; stops nothing else, replaces all data):

```bash
B=$(docker ps --format '{{.Names}}' | grep '^backup-' | head -1)
docker exec $B ls -1t /backups/db | head        # pick a file
docker stop $(docker ps --format '{{.Names}}' | grep -E '^(api|worker|web)-')   # pause the app
docker exec $B pg_restore -h postgres -U edu -d edu --clean --if-exists --no-owner /backups/db/<file>.dmp
```

then **Restart** the resource in Coolify.

## 5. When you buy the domain

1. Add it to Cloudflare, A records `@`, `api`, `files` → `161.97.109.77` (docs/DEPLOY.md section 2).
2. In Coolify, replace `161.97.109.77.sslip.io` with the domain in the **Domains** and in every variable above.
3. Redeploy (the web is rebuilt with the new address). Data stays.

SMS (EgoSMS), payments (Pesapal), email (Brevo) and Google sign-in: docs/DEPLOY.md section 4.

## 6. Demo data (optional, for showing the site)

**On the live site the demo data is removed for good (2026-12-28).** The release job runs
`scripts/remove-demo.cjs --once`, which takes out only the rows of the demo seed; `SEED_DEMO=true` is ignored there from
then on, so remove the variable. The demo super admin stays only while there is no other super admin: set `ADMIN_PHONE`
and `ADMIN_PASSWORD`, redeploy, then run `node scripts/remove-demo.cjs` in the api container. The rest of this section
is for a new, empty server.

Add `SEED_DEMO=true` to the environment variables and redeploy. The release job then, **once** (it checks for the
demo admin `+256700000010`):

1. loads the demo seed: 30 schools, 8 institutions, 40 programmes, 60 materials, reviews, enquiries and demo
   logins (password `Demo1234`). **It deletes all existing users and listings first.**
2. locks the demo **super admin** and **moderator** with random passwords (the published demo password must not
   give admin powers on a public site). Learner, school, institution and provider demo logins keep `Demo1234`.
3. draws original pictures (`apps/api/scripts/demo-images.cjs`, no downloads): 3 photos per school and
   institution, a cover per material.
4. re-creates your admin from `ADMIN_PHONE` / `ADMIN_PASSWORD` (keep these set when you turn on `SEED_DEMO`).

Later deploys skip it while the demo data exists. Before the real launch: remove `SEED_DEMO`, and wipe the demo
data (ask for a clean-up step) before importing real schools (`pnpm db:import`, docs/IMPORT_GUIDE.md).

## 7. Clearer pictures with AI (free, on by default)

A free model on your own server (`worker` container): no key, no cost per picture. It does one picture at a time, uses
two processor cores and several hundred MB of memory while it works, and starts by itself after an upload.

1. Try it: Coolify → Terminal → `api` container: `node scripts/image-ai.cjs`. It says WORKS and how many seconds it
   took, or what is wrong.
2. Pictures uploaded earlier: `node scripts/image-ai.cjs --old --dry-run` counts them, without `--dry-run` it sends them.
3. Switch it off: environment variable `IMAGE_AI=false` → Save → **Redeploy**.

`GEMINI_API_KEY` and `IMAGE_AI_MODEL` are no longer used: delete them in Coolify.
