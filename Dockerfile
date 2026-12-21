# syntax=docker/dockerfile:1

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Build: all dependencies, then bundle src/ into dist/main.mjs.
FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY tsconfig.json tsdown.config.ts ./
COPY src ./src
RUN pnpm build

# Runtime dependencies only (tsdown keeps them external).
FROM base AS dependencies
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY --chmod=755 docker/run.sh /usr/local/bin/media-synchronizer
# SQLite database (default DATABASE_URL) and downloads.
RUN mkdir -p /home/node/.media-synchronizer /media && chown node:node /home/node/.media-synchronizer /media
USER node
VOLUME ["/home/node/.media-synchronizer", "/media"]

# Run every DELAY (60s, 5m, 3h, 1d…); leave it empty to run once.
ENV DELAY=""
ENTRYPOINT ["media-synchronizer"]
CMD ["--help"]
