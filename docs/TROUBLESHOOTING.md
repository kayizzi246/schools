# Troubleshooting runbook (production)

Fast, practical fixes for the problems that actually hit this site in production. Written for whoever is on call —
the owner or a developer with SSH / Coolify access.

Public endpoints you can hit from anywhere (no login):

- Web: `https://schoolsportalug.com/` and `https://www.schoolsportalug.com/`
- API health: `https://api.schoolsportalug.com/health` (returns JSON `{ "status": "ok", ... }`)

Quick probe from any machine:

```bash
curl -sS -w " -> HTTP %{http_code}\n" https://api.schoolsportalug.com/health
```

---

## 1. "Something went wrong. Check your connection and try again."

This red message (on sign-up, login, the dashboard, anywhere) is the web app's catch-all for a request that did
**not** come back as normal JSON. It almost never means the user's connection. In order of likelihood:

1. **The origin is returning 502 / is down or overloaded** → see §2. This is the usual cause.
2. **The visitor is on a domain the API does not allow** (e.g. `www.` when only the apex is listed) → see §3.
3. A real network drop on the user's side (rare for "lots of users at once").

The API client is `apps/web/src/lib/api.ts`. A non-JSON reply (a gateway error page) is surfaced as
"The server is busy right now. Please wait a moment and try again," and a safe GET is retried once on 502/503/504.
A POST (like `Create my account`) is never auto-retried — the user retries it by hand.

---

## 2. 502 Bad Gateway / the site is up but API calls fail (origin down or overloaded)

**Symptom.** Cloudflare serves the cached pages, so the site _looks_ up, but API calls fail. `curl …/health`
returns `502` (body `error code: 502`) either constantly or intermittently. It gets worse with more users at once.

**What it means.** Cloudflare cannot get a good response from the origin (the VPS). On a small VPS this is almost
always **the origin crashing / being OOM-killed under load** — several users at once push memory over the edge, a
container dies, and every request 502s until it restarts.

**Confirm it (measures the instability):**

```bash
# From any outside machine — count status codes over a light concurrent burst.
seq 30 | xargs -P6 -I{} curl -sS -o /dev/null -w "%{http_code}\n" https://api.schoolsportalug.com/health | sort | uniq -c
```

A healthy server returns `30 200`. Lots of `502` (especially under the `-P6` concurrency) means the origin falls
over under load. **Do not keep hammering it** — a few bursts are enough; more just delays recovery.

**Diagnose on the VPS (SSH, or the Coolify container terminal):**

```bash
docker ps -a                                   # STATUS "Exited", "Restarting", "unhealthy", or "Up X seconds"?
docker stats --no-stream                       # memory per container
free -h                                         # total RAM + swap — is swap 0 and memory near full?
dmesg | grep -i -E "oom|killed process"        # kernel OOM kills (the smoking gun)
docker logs <api-container> --tail 150         # crash / OOMKilled just before a restart?
```

**Fix, in order:**

1. **Bring it back now.** Restart the stack: Coolify → redeploy, or on the box `docker compose -f docker-compose.coolify.yml up -d` (or `docker-compose.prod.yml`). Confirm with the health probe.
2. **Turn off the on-server AI image model** — the single biggest memory user. Set API env **`IMAGE_AI=false`** and
   restart. (It cleans up logos / photos; off is fine, uploads just skip the enhancement.)
3. **Add swap** if `free -h` shows `0B` swap — this alone usually stops the OOM crash-loop:
   ```bash
   sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab      # keep it after reboot
   ```
4. **Upgrade the VPS RAM** if it is still tight under real traffic — the proper fix for serving many users.
5. **Keep heavy work off the request path.** Image processing runs in the worker already; make sure the worker is a
   separate container and is not starving the API of memory. Consider pausing `IMAGE_AI` during peak hours.

**Also check Cloudflare → origin** (if the VPS itself looks healthy but Cloudflare still 502s):

- SSL/TLS mode should be **Full (strict)** with a valid origin certificate.
- If a **Cloudflare Tunnel** (`cloudflared`) connects the origin, make sure it is running and stable — a flapping
  tunnel also returns 502.

**See it coming next time.** Point a free uptime monitor (UptimeRobot, Better Uptime, or **Cloudflare Health
Checks**) at `https://api.schoolsportalug.com/health`. It probes from several regions and alerts on the first 502,
so you catch an overload before users do.

---

## 3. Works on the apex domain but not on `www.` (or vice-versa) — CORS / CSRF

**Symptom.** The site works from `https://schoolsportalug.com` but shows "something went wrong" from
`https://www.schoolsportalug.com` (or the other way round). Consistent per-domain, not random.

**What it means.** The API only allows the origins listed in **`WEB_ORIGIN`** (used for both CORS —
`apps/api/src/bootstrap.ts` — and CSRF — `apps/api/src/common/csrf.middleware.ts`). A browser on a domain that is
not in the list has its credentialed API calls blocked.

**Confirm it:** a response to a request from the blocked origin is **missing** the `access-control-allow-origin`
header:

```bash
curl -sS -D - -o /dev/null -H "Origin: https://www.schoolsportalug.com" \
  https://api.schoolsportalug.com/auth/providers | grep -i access-control-allow-origin
```

No line printed = that origin is not allowed.

**Since 2026-12-28** the API allows each address in `WEB_ORIGIN` with and without `www.` by itself
(`apps/api/src/config/origins.ts`), so this can only happen for a different domain or an older version.

**Fix (env, then restart the API):**

```
WEB_ORIGIN=https://schoolsportalug.com,https://www.schoolsportalug.com
```

Comma-separated, **both** the apex and the www host, no trailing slash, no spaces. Restart the **API** container
(not just web) so it picks up the change.

**Cleaner long-term:** add a Cloudflare redirect rule `www.schoolsportalug.com/*` → `https://schoolsportalug.com/$1`
so every visitor ends up on one canonical origin, and `WEB_ORIGIN` only ever needs the apex.

---

## 3b. Photos or logos do not upload

- "Upload not found" or "We could not save this file just now": the API cannot reach storage. Look for `Could not check` in
  the api log. In the Coolify stack `S3_INTERNAL_ENDPOINT` must be `http://storage:8333` (the default); empty for R2.
- "Upload failed": the browser was blocked. The storage CORS rules are written by the `migrate` container at every deploy
  from `WEB_ORIGIN`; its log must say `ok CORS on …` for the address the visitor uses.

---

## 4. Build or deploy fails

- **`next/font/google` cannot fetch at build** (no internet on the build host): the site font is loaded from a local
  file now, so this should not happen — but if a new Google font is added, bundle it locally instead (see
  `apps/web/src/app/fonts` and `apps/web/src/lib/geist.ts`).
- **Migrations**: in the api container, `node scripts/migrate.cjs`. Check `docs/DEPLOY_COOLIFY_GIT.md` /
  `docs/DEPLOY.md`.
- Always redeploy `main` after a fix lands — the live site does not change until you do.

---

## 5. Quick command reference

```bash
# Is the API up (from outside)?
curl -sS -w " %{http_code}\n" https://api.schoolsportalug.com/health

# Does it hold under light concurrency? (don't overdo it)
seq 20 | xargs -P5 -I{} curl -sS -o /dev/null -w "%{http_code}\n" https://api.schoolsportalug.com/health | sort | uniq -c

# On the VPS: container health + memory
docker ps -a ; free -h ; dmesg | grep -i oom | tail

# Is a specific origin allowed by CORS?
curl -sS -D - -o /dev/null -H "Origin: https://www.schoolsportalug.com" https://api.schoolsportalug.com/auth/providers | grep -i access-control-allow-origin
```
