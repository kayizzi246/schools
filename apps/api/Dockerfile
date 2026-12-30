# API + worker + migrations image. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t edu-api .
# Run:      (default) node dist/main.js           — REST API on :4000
# Worker:   command: ["node", "dist/worker.js"]   — BullMQ jobs (healthcheck: scripts/worker-health.cjs)
# Migrate:  command: ["node", "scripts/migrate.cjs"] — prisma migrate deploy, run once per release

ARG NODE_VERSION=22
FROM node:${NODE_VERSION}-bookworm-slim AS base
# onnxruntime-node (image AI): do not fetch its graphics card files, hundreds of MB.
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true ONNXRUNTIME_NODE_INSTALL=skip
RUN corepack enable && apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

# 1) Manifests only, so dependency layers are cached until a package.json or the lockfile changes.
FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
# @edu/db runs `prisma generate` on install, which needs the schema.
COPY packages/db/prisma packages/db/prisma

# 2) Build with dev dependencies.
FROM manifests AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter "@edu/api..."
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY packages/db packages/db
COPY apps/api apps/api
RUN pnpm --filter @edu/shared build && pnpm --filter @edu/db build && pnpm --filter @edu/api build
# Demo seed as plain JS for the release job (SEED_DEMO=true). Run from apps/api, where @prisma/client is reached
# through @edu/db (it re-exports it) and @edu/shared, argon2 and dotenv are production dependencies.
RUN cd apps/api && npx tsc ../../packages/db/prisma/seed.ts --outDir dist-seed --module commonjs --target es2022 \
    --esModuleInterop --skipLibCheck --noCheck \
  && sed -i 's#require("@prisma/client")#require("@edu/db")#' dist-seed/seed.js \
  && ! grep -q '@prisma/client' dist-seed/seed.js

# 3) Production dependencies only (prisma CLI is a runtime dependency of @edu/db for migrations).
FROM manifests AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod --filter "@edu/api..." \
  && find node_modules/.pnpm -type d -path '*/onnxruntime-node/bin/*' \( -name darwin -o -name win32 \) -prune -exec rm -rf {} +

# 4) Small runtime image, non-root.
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates tini ffmpeg \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=4000
WORKDIR /repo
COPY --from=prod-deps --chown=node:node /repo ./
COPY --from=build --chown=node:node /repo/packages/shared/dist packages/shared/dist
COPY --from=build --chown=node:node /repo/packages/db/dist packages/db/dist
COPY --from=build --chown=node:node /repo/apps/api/dist apps/api/dist
COPY --from=build --chown=node:node /repo/apps/api/dist-seed apps/api/dist-seed
COPY --chown=node:node apps/api/scripts apps/api/scripts
COPY --chown=node:node apps/api/ai apps/api/ai
COPY --chown=node:node apps/api/data apps/api/data
WORKDIR /repo/apps/api
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/main.js"]
