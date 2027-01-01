# syntax=docker/dockerfile:1
# IVPkg VesselJS web portal (`@ivpkg/web`, https://ivpkg.sh).
# Build from the repository root so Bun's workspace lockfile stays unified.
# Set IVPKG_API_URL=http://ivpkg-api.railway.internal:8081 on Railway.

FROM oven/bun:1.5.0-slim AS web-builder

WORKDIR /app
COPY package.json bun.lock ./
COPY apps/web/package.json ./apps/web/package.json
RUN bun install --frozen-lockfile

COPY apps/web/ ./apps/web/

RUN bun run check:web \
    && bun run build:web \
    && bun --filter @ivpkg/web explain -- / --json >/dev/null \
    && bun --filter @ivpkg/web explain -- /packages --json >/dev/null

FROM oven/bun:1.5.0-slim AS runtime

ENV NODE_ENV=production
ENV PORT=3000

WORKDIR /app

COPY --from=web-builder --chown=bun:bun /app/package.json /app/bun.lock ./
COPY --from=web-builder --chown=bun:bun /app/node_modules ./node_modules
COPY --from=web-builder --chown=bun:bun /app/apps/web/package.json ./apps/web/package.json
COPY --from=web-builder --chown=bun:bun /app/apps/web/vessel.config.json ./apps/web/vessel.config.json
COPY --from=web-builder --chown=bun:bun /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=web-builder --chown=bun:bun /app/apps/web/.vessel ./apps/web/.vessel

USER bun
WORKDIR /app/apps/web
EXPOSE 3000

CMD ["sh", "-c", "exec bun /app/apps/web/node_modules/.bin/vessel start --host 0.0.0.0 --port \"${PORT:-3000}\""]
