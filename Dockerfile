# syntax=docker/dockerfile:1
#
# Production image of the Nusantara Legacy API (Phase 31).
# Build:   docker build -t nusantara-api:<version> .
# Run:     docker compose -f docker-compose.prod.yml up -d   (see docs/deploy/RUNBOOK.md)
# Migrate: docker compose -f docker-compose.prod.yml run --rm api migrate
#
# Node 24 = the current LTS line and the version in .nvmrc. Debian slim (glibc) because
# @node-rs/argon2 ships prebuilt glibc binaries. Pin a digest on the server if wanted:
#   docker build --build-arg NODE_IMAGE=node:24-bookworm-slim@sha256:<digest> .
ARG NODE_IMAGE=node:24-bookworm-slim

# ---- 1. Build: all dependencies, compile TypeScript to dist/ -------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# ---- 2. Production dependencies only --------------------------------------------------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false
COPY package.json package-lock.json ./
# No install scripts are needed: argon2 and every other native package ship prebuilt binaries.
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---- 3. Runtime -------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS runtime
ARG APP_VERSION=dev
LABEL org.opencontainers.image.title="nusantara-api" \
      org.opencontainers.image.version="${APP_VERSION}"
ENV NODE_ENV=production \
    PORT=3000 \
    NPM_CONFIG_UPDATE_NOTIFIER=false
WORKDIR /app

# The image runs as the unprivileged "node" user (uid 1000) that the official image provides.
COPY --chown=root:root package.json ./
COPY --from=deps --chown=root:root /app/node_modules ./node_modules
COPY --from=build --chown=root:root /app/dist ./dist
COPY --chown=root:root docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod 0755 /usr/local/bin/entrypoint.sh
# Phase 32: legacy multipart uploads are spooled here (a disk-backed volume in docker-compose.prod.yml, because the
# root filesystem is read-only and /tmp is a small RAM tmpfs). Owned by "node" so the new volume inherits it.
RUN mkdir -p /var/spool/nusantara-uploads && chown node:node /var/spool/nusantara-uploads

USER node
EXPOSE 3000

# 200 only when the process runs AND the database answers (GET /api/health, Phase 31).
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["serve"]
