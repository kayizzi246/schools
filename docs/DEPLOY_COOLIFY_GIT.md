# Deployment — Coolify builds from GitHub (Contabo VPS)

Push to `main` → Coolify pulls the code, builds the images on the VPS and redeploys. PostgreSQL and Redis are
Coolify database resources (one-click backups in the Coolify UI). Compose file: `docker-compose.coolify.yml`.

```
GitHub push (main) ──► Coolify (GitHub App webhook) ── build ──► migrate → api, worker → web
                                                                     │
  Coolify PostgreSQL (PostGIS)  ◄────────────────────────────────────┤
  Coolify Redis                 ◄────────────────────────────────────┘
```

Until there is a domain, use the free `sslip.io` names (they resolve to the IP inside them; Coolify gets real
HTTPS certificates for them):

| Service | Address now                            | Later                         |
| ------- | -------------------------------------- | ----------------------------- |
| web     | `https://161.97.109.77.sslip.io`       | `https://yourdomain.ug`       |
| api     | `https://api.161.97.109.77.sslip.io`   | `https://api.yourdomain.ug`   |
| files   | `https://files.161.97.109.77.sslip.io` | `https://files.yourdomain.ug` |

## 1. Database: PostgreSQL with PostGIS

Project → **+ New Resource → PostgreSQL**. Then in its **General** settings:

- **Image:** `postgis/postgis:16-3.4` (plain Postgres lacks PostGIS; migrations need it). Save, then **Start**.
- Copy **Postgres URL (internal)** and add `?schema=public&connect_timeout=15` at the end → this is `DATABASE_URL`.
- **Backups:** add a daily schedule (and an S3 destination off the server when you have one).

## 2. Redis

Project → **+ New Resource → Redis**. In **Custom Redis Configuration** put:

```
appendonly yes
maxmemory-policy noeviction
```

(BullMQ needs every key kept, and jobs should survive a restart.) **Start**, then copy **Redis URL (internal)** →
`REDIS_URL`.

## 3. The app (from GitHub)

Project → **+ New Resource → Git Repository (with GitHub App)**. The first time, create the GitHub App when asked
and give it access to the `schools` repository.

- Repository `schools`, branch `main`, **Build Pack: Docker Compose**, compose file `/docker-compose.coolify.yml`.
- **Connect to Predefined Network: ON** (so the app reaches the Postgres and Redis resources).
- **Domains** (per service): `web` → `https://161.97.109.77.sslip.io` · `api` → `https://api.161.97.109.77.sslip.io`
  · `files` → `https://files.161.97.109.77.sslip.io`. Leave `migrate` and `worker` empty.
- **Environment Variables** (generate each secret with `openssl rand -hex 32`, all different):

```
# addresses
WEB_ORIGIN=https://161.97.109.77.sslip.io
API_PUBLIC_URL=https://api.161.97.109.77.sslip.io
COOKIE_DOMAIN=.161.97.109.77.sslip.io
NEXT_PUBLIC_SITE_URL=https://161.97.109.77.sslip.io
NEXT_PUBLIC_API_URL=https://api.161.97.109.77.sslip.io
NEXT_PUBLIC_BRAND_NAME=Education Listing
# web ↔ api calls go through the public addresses (service names change on the predefined network)
API_INTERNAL_URL=https://api.161.97.109.77.sslip.io
WEB_INTERNAL_URL=https://161.97.109.77.sslip.io

# databases (from steps 1 and 2)
DATABASE_URL=postgres://...:5432/postgres?schema=public&connect_timeout=15
REDIS_URL=redis://default:...:6379/0

# secrets
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
REVALIDATE_SECRET=

# file storage (the files service)
S3_ENDPOINT=https://files.161.97.109.77.sslip.io
S3_PUBLIC_URL=https://files.161.97.109.77.sslip.io
S3_ACCESS_KEY=<random, e.g. openssl rand -hex 12>
S3_SECRET_KEY=<random>

# for now (switch later)
SMS_PROVIDER=console
PESAPAL_ENV=mock
EMAIL_FROM=Education Listing <no-reply@example.ug>
```

- **Deploy.** The first build takes about 10 minutes. Follow it in the deployment logs.
- **Auto deploy:** on by default with the GitHub App: every push to `main` redeploys.

If the build log ends with `Killed` or `exit code 137`, the server ran out of memory while building. Add swap once
(Coolify → Terminal → localhost):

```bash
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 4. After the first deploy

In Coolify, open the **api** container → **Terminal** (or Execute Command):

```bash
node scripts/s3-setup.cjs                                          # buckets, public read, CORS
node scripts/create-admin.cjs --phone 07XXXXXXXX --name "Your Name"  # your super admin login
```

Check `https://api.161.97.109.77.sslip.io/health` → `"status":"ok"`, then open the site and log in.

## 5. When you buy the domain

1. Add it to Cloudflare, A records `@`, `api`, `files` → `161.97.109.77` (see docs/DEPLOY.md section 2).
2. In Coolify, replace `161.97.109.77.sslip.io` with the domain in the **Domains** and in every variable above.
3. Redeploy (the web is rebuilt with the new address). Data stays.

SMS (EgoSMS), payments (Pesapal), email (Brevo) and Google sign-in: docs/DEPLOY.md section 4.
