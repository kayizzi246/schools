# Deployment — Contabo VPS + Coolify

Production runs as Docker containers on one Contabo VPS managed by **Coolify**. GitHub Actions builds the images
and pushes them to **GitHub Container Registry (GHCR)**; Coolify only pulls and restarts, so the VPS never builds.
Cloudflare sits in front for DNS, caching and the SSL proxy.

```
GitHub push → CI (lint, typecheck, tests) → Deploy workflow: build edu-api + edu-web → GHCR → Coolify webhook
                                                                                              │
Cloudflare ── example.ug ────────► web:3000      (Next.js)                                    ▼
          ├── api.example.ug ────► api:4000      (NestJS)  ─┬─ postgres (PostGIS)     Coolify pulls images,
          └── files.example.ug ──► files:8333    (S3)       ├─ redis (queues, cache)   runs migrate, restarts
                                   worker (BullMQ jobs) ────┘  clamav (virus scan)
```

| Piece   | Files                                                                                                                          |
| ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Images  | `apps/api/Dockerfile` (API, worker and migrations: one image, three commands), `apps/web/Dockerfile`                           |
| Stack   | `docker-compose.prod.yml`, variables in `.env.prod.example`                                                                    |
| CI/CD   | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`                                                                     |
| Scripts | `apps/api/scripts/migrate.cjs`, `s3-setup.cjs`, `pesapal-register-ipn.mjs`; `infra/scripts/backup-files.sh`, `restore-test.sh` |

Replace `example.ug` with your domain everywhere.

---

## 1. Server

1. Order a Contabo **Cloud VPS 20** or larger (6 vCPU, 12 GB RAM, ~100 GB NVMe; Ubuntu 24.04). ClamAV alone uses
   ~1.5 GB RAM; on an 8 GB server leave it out (see section 5).
2. Log in as root and secure the server:
   ```bash
   apt update && apt -y upgrade
   adduser deploy && usermod -aG sudo deploy
   # copy your SSH key to deploy, then in /etc/ssh/sshd_config: PasswordAuthentication no, PermitRootLogin prohibit-password
   systemctl restart ssh
   ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw allow 8000 && ufw enable   # 8000 = Coolify UI (close later)
   apt -y install unattended-upgrades fail2ban
   ```
3. Install Coolify (installs Docker too):
   ```bash
   curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
   ```
4. Open `http://<server-ip>:8000`, create the admin account, and enable **2FA**. Under **Settings** set the
   instance domain (for example `coolify.example.ug`), then close port 8000: `ufw delete allow 8000`.

## 2. Cloudflare DNS

Add the domain to Cloudflare and point the registrar's nameservers to Cloudflare (`.ug` domains: through your
registrar's panel). Create these records:

| Type  | Name         | Content      | Proxy            |
| ----- | ------------ | ------------ | ---------------- |
| A     | `example.ug` | server IP    | Proxied (orange) |
| CNAME | `www`        | `example.ug` | Proxied          |
| A     | `api`        | server IP    | Proxied          |
| A     | `files`      | server IP    | Proxied          |
| A     | `coolify`    | server IP    | Proxied          |

- **SSL/TLS → Overview: Full (strict).** Coolify gets Let's Encrypt certificates for each domain. If issuing fails
  behind the proxy, set the records to "DNS only" until the certificates exist, then turn the proxy back on.
- **www → apex redirect:** Rules → Redirect Rules → "Redirect from WWW to root" template (301).
- **Caching:** the default rules are fine. Next static files are immutable, and the API sends `s-maxage` on public
  read endpoints. Add a Cache Rule **Bypass cache** for `api.example.ug/payments/*` and `api.example.ug/auth/*`.
- **Upload size:** Cloudflare Free allows 100 MB per request, which matches our largest upload (videos).
- **Security:** turn on Bot Fight Mode. Do not use "Under Attack" mode on `api.` because it blocks Pesapal IPN calls.

## 3. GitHub → GHCR → Coolify

1. Push the repository to GitHub. CI (`ci.yml`) runs on every push.
2. Repository **Settings → Secrets and variables → Actions**:
   - **Variables:** `NEXT_PUBLIC_API_URL=https://api.example.ug`, `NEXT_PUBLIC_SITE_URL=https://example.ug`,
     `NEXT_PUBLIC_BRAND_NAME=SchoolsPortal UG`, plus `NEXT_PUBLIC_GA_ID` and `NEXT_PUBLIC_SENTRY_DSN` if used.
     These are compiled into the browser bundle, so changing one needs a new image: re-run the Deploy workflow.
   - **Secrets:** `COOLIFY_WEBHOOK` and `COOLIFY_TOKEN` (step 4 below).
3. Run **Actions → Deploy → Run workflow** once. It pushes `ghcr.io/<owner>/edu-api` and `ghcr.io/<owner>/edu-web`,
   tagged `latest` and with the short commit sha. If the packages are private, create a GitHub token with
   `read:packages` and add it in Coolify: Servers → your server → **Docker Registry** (`ghcr.io`, your GitHub user,
   the token).
4. In Coolify, go to **Projects → New → Production → + New Resource → Docker Compose Empty**. Paste
   `docker-compose.prod.yml` (or choose "Public/Private Repository" with build pack **Docker Compose** and the path
   `/docker-compose.prod.yml`; the images are still pulled, not built).
   - **Environment Variables:** paste `.env.prod.example` and fill in every value. Generate secrets with
     `openssl rand -hex 32`. Mark secrets as "Is secret".
   - **Domains** (on each service): `web` → `https://example.ug,https://www.example.ug` (port 3000),
     `api` → `https://api.example.ug` (port 4000), `files` → `https://files.example.ug` (port 8333).
   - **Webhooks:** copy the Deploy webhook URL into GitHub secret `COOLIFY_WEBHOOK`. Create an API token under
     Keys & Tokens → `COOLIFY_TOKEN`.
5. Click **Deploy**. The order is postgres/redis healthy → `migrate` runs `prisma migrate deploy` and exits → `api`
   and `worker` start → `web` starts after the API is healthy. If a migration fails, the old containers keep
   running and the deploy stops.

From then on every push to `main` that passes CI deploys automatically.
**Roll back:** set `IMAGE_TAG=<older sha>` and redeploy.

### Alternative: Coolify's own Postgres and Redis

You can create **PostgreSQL** (image `postgis/postgis:16-3.4`) and **Redis** resources in Coolify instead of the
`postgres`/`redis` services in the compose file. This gives you one-click backups in the UI.

- Delete those two services and the `depends_on` entries that point at them.
- Set `DATABASE_URL` and `REDIS_URL` to the internal URLs Coolify shows. Add `&connect_timeout=15` to the database
  URL.
- Enable "Connect to predefined network" on the compose resource so the containers can reach each other.

## 4. First-time setup after the first deploy

Run each of these with **Execute Command** on the `api` container in Coolify (or `docker exec -it <api-container> sh`):

```bash
node scripts/s3-setup.cjs          # buckets, public read on edu-public, CORS for browser uploads
```

Then:

1. **Super admin:** the seed only creates demo data, so do **not** run it in production. Create the first admin
   login in the api container (it asks for the password without showing it):
   ```bash
   docker exec -it <api-container> node scripts/create-admin.cjs --phone 07XXXXXXXX --name "Your Name"
   ```
   Add `--role MODERATOR` for a moderator, and `--email you@example.ug` to allow email login too. If the phone
   number already has an account, that account is promoted (and signed out everywhere so the new role applies).
   Pass the password as `ADMIN_PASSWORD=...` instead of typing it when running without a terminal.
2. Open `https://example.ug/dashboard/admin/plans` and check the commission (default 20%) and plan prices.
3. Check `https://api.example.ug/health` → `{"status":"ok"}`.
   The API documentation at `https://api.example.ug/docs` is public. Restrict it with a Cloudflare Access rule if
   you prefer.

### Pesapal (payments)

1. Start with `PESAPAL_ENV=sandbox` and sandbox keys from developer.pesapal.com.
2. Register the IPN URL. It must be reachable from the internet, so do this after the deploy:
   ```bash
   # inside the api container
   node scripts/pesapal-register-ipn.mjs
   ```
   This prints `PESAPAL_IPN_ID`. Put it in the Coolify variables and redeploy.
3. Make a sandbox purchase end to end, and check the Reconciliation report under Admin → Reports.
4. Go live: set the live keys and `PESAPAL_ENV=live`, then register the IPN again (live IDs are different).
   Redeploy.

### EgoSMS (SMS)

1. Create an account at egosms.co and top up credit.
2. Request a **sender ID** (for example your brand name, at most 11 characters). Approval takes a few days. Until
   then messages come from the default sender.
3. Set `EGOSMS_USERNAME`, `EGOSMS_PASSWORD`, `EGOSMS_SENDER_ID`, `SMS_PROVIDER=egosms` and `SMS_ENABLED=true`,
   then redeploy. Test it in the api container: `node scripts/sms-test.cjs 07XXXXXXXX` sends one SMS and says what
   is wrong when it does not work.

### Brevo (email) — domain authentication

1. Create a Brevo account. Under **Senders, Domains & Dedicated IPs → Domains**, add `example.ug`.
2. In Cloudflare DNS, add the records Brevo shows (all as **DNS only**):
   - `TXT example.ug` → `brevo-code:…` (verification)
   - **DKIM:** the `TXT`/`CNAME` records Brevo gives for `mail._domainkey` (or `brevo1._domainkey` and `brevo2._domainkey`)
   - **SPF:** `TXT example.ug` → `v=spf1 include:spf.brevo.com include:_spf.mx.cloudflare.net ~all`.
     Keep only **one** SPF record and merge any includes into it.
   - **DMARC:** `TXT _dmarc` → `v=DMARC1; p=none; rua=mailto:dmarc@example.ug`. Move to `p=quarantine` after
     2–4 clean weeks.
3. In **SMTP & API → SMTP**, generate an SMTP key. Set `SMTP_USER` (your Brevo login) and `SMTP_PASS` (the key),
   and set `EMAIL_FROM="SchoolsPortal UG <no-reply@example.ug>"`.
4. The free plan allows 300 emails a day. Watch the daily total in Brevo once traffic grows.

### Google sign-in (optional)

1. Google Cloud console > APIs & Services > OAuth consent screen: set the app name, support email and the
   `openid`, `email` and `profile` scopes, then publish it.
2. Credentials > Create credentials > OAuth client ID > Web application. Authorised redirect URI:
   `https://api.<your domain>/auth/google/callback` (API_PUBLIC_URL plus `/auth/google/callback`).
3. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` and redeploy the API. The
   "Continue with Google" button appears on the login and sign-up pages within 5 minutes.

### Cloudflare Email Routing (info@, support@)

Go to Cloudflare → **Email → Email Routing → Enable**. Cloudflare adds its MX and SPF records; merge its SPF include
with Brevo's as shown above. Then add the routes `info@example.ug` and `support@example.ug` → your Gmail. To reply
from those addresses, use Gmail "Send mail as" with Brevo's SMTP.

## 5. Optional pieces

- **Without ClamAV** (small server): set `CLAMAV_HOST=` (empty) and delete the `clamav` service. Uploads are then
  not virus-scanned. If you keep it, the first start downloads the virus database (~5 min). Until it is ready,
  uploads are rejected because the scan fails closed.
- **Cloudflare R2 instead of the `files` service:** create the buckets `edu-public` and `edu-private` and an R2 API
  token, then set the `S3_*` values as described in `.env.prod.example`. On `edu-public`, enable public access
  through a custom domain (`files.example.ug`). Set CORS on both buckets in the R2 dashboard (allow `GET`, `PUT`
  and `HEAD` from `https://example.ug`). Delete the `files` service.
- **Error tracking:** set `SENTRY_DSN` (API) and the `NEXT_PUBLIC_SENTRY_DSN` variable (web build). This works with
  sentry.io (free tier) or self-hosted GlitchTip.

## 6. Backups

| What                                | How                                                                                 | Where                                                                                    | Keep     |
| ----------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------- |
| Postgres                            | Coolify → Database → **Backups**: daily at 02:00 (Kampala), `pg_dump` custom format | S3 destination off the server: Cloudflare R2 or Backblaze B2 (Coolify → **S3 Storages**) | 30 daily |
| Files (`edu-public`, `edu-private`) | `infra/scripts/backup-files.sh` nightly (rclone sync)                               | R2/B2 bucket `edu-backup` with versioning or lifecycle rules                             | 30 days  |
| Secrets                             | Coolify environment variables                                                       | Password manager (export once, update after any change)                                  | —        |

If Postgres runs inside the compose stack (not as a Coolify database resource), schedule the dump yourself with a
**Scheduled Task** on the `postgres` service, then copy the dump off the server with rclone:

```bash
pg_dump -U edu -d edu -Fc > /var/lib/postgresql/data/backup-$(date +%F).dmp && find /var/lib/postgresql/data -name 'backup-*.dmp' -mtime +7 -delete
```

**Files:** copy `infra/scripts/backup-files.sh` to `/opt/edu/` on the server. Create `/opt/edu/backup.env`
(`chmod 600`) with the variables listed at the top of the script. Add the cron line shown in the script.

**Restore test (monthly, and after any backup change):**

```bash
./infra/scripts/restore-test.sh ~/Downloads/pg-dump-edu-2026-12-05.dmp
```

The script loads the dump into a throwaway PostGIS container, prints row counts, the latest migration and the
newest sign-up, and ends with `RESTORE TEST PASSED`. It never touches the live database. Note the date and result
in your ops log.

**Real restore:**

1. Stop `api`, `worker` and `web`.
2. `pg_restore -U edu -d edu --clean --if-exists --no-owner backup.dmp`
3. Start the services again.

For files, run rclone `sync` from the backup bucket back to the `files` service.

## 7. Monitoring and logs

- **Coolify notifications** (Settings → Notifications: email or Telegram): deploy failed, container unhealthy or
  restarted, disk usage over 80%, backup failed.
- **Uptime:** UptimeRobot or Better Stack (free) checking `https://api.example.ug/health` (expects 200 and the
  word `ok`) and `https://example.ug/` every 5 minutes, with SMS or email alerts.
- **Healthchecks:** api `/health` (database and Redis), web `/offline`, and worker heartbeat
  (`scripts/worker-health.cjs`: Redis ping every 30 s). Postgres, Redis and files have their own healthchecks.
  Coolify restarts containers that become unhealthy.
- **Logs:** JSON (pino) on stdout, viewable in Coolify → service → Logs. Docker rotates them at 20 MB × 5 files
  per container (`x-logging` in the compose file). Keep more by shipping them to Better Stack or Grafana Cloud
  (free tiers).
- **Weekly checks:** Admin → Reports → Reconciliation (payments vs orders vs earnings), the Pending payouts list,
  and disk usage (`df -h`; Postgres and files volumes).

## 8. Release checklist

- [ ] CI green on `main`, Deploy workflow green.
- [ ] `migrate` container exited with code 0 (Coolify → logs).
- [ ] `https://api.example.ug/health` returns ok. On the home page, search works, a profile opens, and you can log in.
- [ ] After payment changes: one sandbox or live purchase, then check the receipt email.
- [ ] After any change to the service worker: bump `VERSION` in `apps/web/public/sw.js`.
