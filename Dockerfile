# Single-service image: the Express server serves both the API and the
# built client (see server/src/index.ts) — one Railway service, one domain,
# no CORS.
# Pinned to match the Bun version this project is developed/tested against
# (see `bun --version`) rather than the floating `1` tag, so a Docker Hub
# release can't silently change what ships.
FROM oven/bun:1.3.14

WORKDIR /app

# Install dependencies first, keyed off manifests only, so code-only changes
# don't bust the layer cache.
COPY package.json bun.lock ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
COPY core/package.json core/package.json
RUN bun install --frozen-lockfile

COPY core core
COPY server server
COPY client client

# `prisma generate` only reads the schema and doesn't touch a real database,
# but server/prisma.config.ts eagerly resolves DATABASE_URL just to load —
# so it needs *a* well-formed value here, not the real one. ARG (not ENV)
# keeps this placeholder out of the final image's runtime environment; the
# real DATABASE_URL is supplied by Railway (or `docker run -e`) at boot.
ARG DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN cd server && bunx --bun prisma generate

# Vite inlines VITE_* variables into the client bundle at build time, so
# they have to arrive as build args (Railway passes matching service
# variables through automatically) rather than runtime env vars.
ARG VITE_SENTRY_DSN
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN
RUN cd client && bun run build

ENV NODE_ENV=production

# `prisma migrate deploy` is idempotent (applies only pending migrations),
# so running it on every boot is safe and needs no separate release step.
CMD ["sh", "-c", "cd server && bunx --bun prisma migrate deploy && bun src/index.ts"]
