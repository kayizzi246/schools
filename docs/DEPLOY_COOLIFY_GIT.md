# Deployment — Coolify builds from GitHub (Contabo VPS)

Push to `main` → Coolify pulls the code, builds the images on the VPS and redeploys. Everything runs in one
Coolify resource: `docker-compose.coolify.yml`.

```
GitHub push (main) ──► Coolify ── build ──► postgres, redis, files ──► migrate (release job) ──► api, worker ──► web
```

The release job (`apps/api/scripts/release.cjs`) runs on every deploy:

1. database migrations (waits up to ~60 s for Postgres; a failure stops the deploy),
2. storage buckets and CORS (idempotent),
3. the first super admin from `ADMIN_PHONE` / `ADMIN_NAME` / `ADMIN_PASSWORD`, only while no super admin exists.

Postgres and Redis passwords are Coolify magic variables (`SERVICE_PASSWORD_POSTGRES`, `SERVICE_PASSWORD_REDIS`):
Coolify generates them; nothing to set by hand.

Until there is a domain, use the free `sslip.io` names (they resolve to the IP inside them; Coolify gets real
HTTPS certificates for them):

| Service | Address now                            | Later                         |
| ------- | -------------------------------------- | ----------------------------- |
| web     | `https://161.97.109.77.sslip.io`       | `https://yourdomain.ug`       |
| api     | `https://api.161.97.109.77.sslip.io`   | `https://api.yourdomain.ug`   |
| files   | `https://files.161.97.109.77.sslip.io` | `https://files.yourdomain.ug` |

## 1. Create the resource

Project → **+ New Resource → Git Repository (with GitHub App)** (create the GitHub App the first time and give it
access to the repository).

- Repository `schools`, branch `main`, **Build Pack: Docker Compose**, Docker Compose Location
  `/docker-compose.coolify.yml`, base directory `/`.
- **Connect to Predefined Network: OFF** (services find each other by name inside the stack).
- **Domains:** `web` → `https://161.97.109.77.sslip.io` · `api` → `https://api.161.97.109.77.sslip.io` ·
  `files` → `https://files.161.97.109.77.sslip.io`. All others empty.

## 2. Environment variables

Generate the secrets once (`openssl rand -hex 32`, all different) and keep them: changing `JWT_*` logs everyone
out, changing `S3_*` makes stored files unreachable.

```
WEB_ORIGIN=https://161.97.109.77.sslip.io
API_PUBLIC_URL=https://api.161.97.109.77.sslip.io
COOKIE_DOMAIN=.161.97.109.77.sslip.io
NEXT_PUBLIC_SITE_URL=https://161.97.109.77.sslip.io
NEXT_PUBLIC_API_URL=https://api.161.97.109.77.sslip.io
NEXT_PUBLIC_BRAND_NAME=Education Listing
API_INTERNAL_URL=https://api.161.97.109.77.sslip.io
WEB_INTERNAL_URL=https://161.97.109.77.sslip.io
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
REVALIDATE_SECRET=
S3_ENDPOINT=https://files.161.97.109.77.sslip.io
S3_PUBLIC_URL=https://files.161.97.109.77.sslip.io
S3_ACCESS_KEY=<openssl rand -hex 12>
S3_SECRET_KEY=
SMS_PROVIDER=console
PESAPAL_ENV=mock
EMAIL_FROM=Education Listing <no-reply@example.ug>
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

The database is the `postgres` service of this stack (volume `pgdata`). Add a Coolify **Scheduled Task** on the
`postgres` service, daily:

```bash
pg_dump -U edu -d edu -Fc > /var/lib/postgresql/data/backup-$(date +%F).dmp && find /var/lib/postgresql/data -name 'backup-*.dmp' -mtime +7 -delete
```

and copy the dumps off the server (docs/DEPLOY.md section 6).

## 5. When you buy the domain

1. Add it to Cloudflare, A records `@`, `api`, `files` → `161.97.109.77` (docs/DEPLOY.md section 2).
2. In Coolify, replace `161.97.109.77.sslip.io` with the domain in the **Domains** and in every variable above.
3. Redeploy (the web is rebuilt with the new address). Data stays.

SMS (EgoSMS), payments (Pesapal), email (Brevo) and Google sign-in: docs/DEPLOY.md section 4.
