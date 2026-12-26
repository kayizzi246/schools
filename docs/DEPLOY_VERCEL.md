# Deployment — Vercel (one project: website + admin + API)

A quick way to put the whole platform online for testing and demos. The main production plan is still
Contabo + Coolify ([DEPLOY.md](DEPLOY.md)); see "Limits" below.

## How it works

`vercel.json` (repo root) uses **Vercel Services**: one project, one domain.

| Public path     | Goes to              | Notes                                                                                     |
| --------------- | -------------------- | ----------------------------------------------------------------------------------------- |
| `/backend/*`    | `apps/api` (NestJS)  | `/backend` is removed before NestJS sees the path (`/backend/auth/login` → `/auth/login`) |
| everything else | `apps/web` (Next.js) | public site, learner pages and all dashboards (school, institution, provider, admin)      |

The site and the API share one domain, so login cookies work without a custom domain.

## 1. Outside services (free tiers)

| Need                    | Service          | Setup                                                                                         |
| ----------------------- | ---------------- | --------------------------------------------------------------------------------------------- |
| PostgreSQL 16 + PostGIS | Neon (neon.tech) | SQL editor: `CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS pg_trgm;` |
| File storage            | Cloudflare R2    | two buckets (public + private), an API token; public bucket needs a public URL                |
| Email                   | Brevo            | SMTP key (smtp-relay.brevo.com:587)                                                           |

No Redis: `QUEUE_MODE=inline` runs SMS/email/image jobs inside the request.

Create the tables once, from your PC (use Neon's **direct** connection string, not the pooled one):

```
DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" pnpm db:migrate
DATABASE_URL="..." pnpm db:seed          # optional demo data
DATABASE_URL="..." pnpm --filter @edu/api create-admin --phone 07XXXXXXXX --name "Your Name"
```

## 2. Vercel project

Add New → Project → import the repo, then:

- **Root Directory:** `./` (repo root)
- **Application Preset:** `Services` (Vercel reads `vercel.json`)
- Do not override build/install commands in the dashboard; they are in `vercel.json`.

## 3. Environment variables (Project → Settings → Environment Variables)

Replace `https://YOUR-SITE.vercel.app` with the project's domain (or your own domain later).

```
# both services
NODE_ENV=production
JWT_ACCESS_SECRET=<long random, openssl rand -hex 32>
REVALIDATE_SECRET=<long random>

# website
NEXT_PUBLIC_SITE_URL=https://YOUR-SITE.vercel.app
NEXT_PUBLIC_API_URL=https://YOUR-SITE.vercel.app/backend
API_INTERNAL_URL=https://YOUR-SITE.vercel.app/backend
NEXT_PUBLIC_BRAND_NAME=SchoolsPortal UG

# API
DATABASE_URL=<Neon pooled connection string>
JWT_REFRESH_SECRET=<long random>
# On a custom domain list every origin the site loads from, comma-separated — include BOTH apex and www
# (e.g. https://yourdomain.com,https://www.yourdomain.com) or the one you omit is blocked (CORS/CSRF).
WEB_ORIGIN=https://YOUR-SITE.vercel.app
API_PUBLIC_URL=https://YOUR-SITE.vercel.app/backend
WEB_INTERNAL_URL=https://YOUR-SITE.vercel.app
COOKIE_SECURE=true
COOKIE_DOMAIN=
QUEUE_MODE=inline
RUN_WORKER=false
SEARCH_CACHE_SECONDS=0
SMS_PROVIDER=console          # OTP codes appear in Vercel logs; egosms for real SMS
PESAPAL_ENV=mock              # sandbox/live later; IPN URL = API_PUBLIC_URL + /payments/ipn
S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
S3_PUBLIC_URL=<public URL of the public bucket>
S3_REGION=auto
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_BUCKET_PUBLIC=...
S3_BUCKET_PRIVATE=...
S3_FORCE_PATH_STYLE=false
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
EMAIL_FROM="SchoolsPortal UG <no-reply@yourdomain>"
```

Redeploy after changing variables. Check: `https://YOUR-SITE.vercel.app/backend/health`.

## Limits on Vercel

- **No scheduled jobs**: subscription reminders/expiry (daily) and Pesapal reconcile (every 30 min) do not run by
  themselves. A super admin can run them from the API. Fine for testing; for production use Coolify or add a cron.
- **No search cache** (no Redis). Search still works, straight from PostgreSQL.
- Each request has Vercel Functions limits (time, memory, 4.5 MB request body): large material uploads may fail.
- Preview deployments have a different domain than `WEB_ORIGIN`, so logged-in actions there are blocked by the
  CSRF check. Test logins on the production domain.
- Vercel Services is in Beta.
