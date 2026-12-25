# syntax=docker/dockerfile:1
# Multi-stage, non-root image for the Next.js standalone server.
# The base image is pinned by digest, so every build starts from the same
# bytes. To take a newer Node image: `docker buildx imagetools inspect
# node:24-alpine`, and put its digest here (looked up 25 Dec 2026).
ARG NODE_VERSION=24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f

FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:${NODE_VERSION} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# NEXT_PUBLIC_* values are inlined into the client bundle at build time.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL
# Optional: 1 or 0 to force the test-site banner on or off (see .env.example).
ARG NEXT_PUBLIC_TEST_SITE
# Optional: puts the whole site under maintenance, counting down to this time (see .env.example).
ARG NEXT_PUBLIC_MAINTENANCE_UNTIL
# Optional: map tiles and their credit. Without a tile URL a production image has no maps.
ARG NEXT_PUBLIC_MAP_TILE_URL
ARG NEXT_PUBLIC_MAP_ATTRIBUTION
# Optional: origins the browser may also connect to, for storage that is not Amazon S3 (README, "Security headers").
ARG CSP_CONNECT_SRC
# Listings, directory and reference data are read from the API by the server.
# If the API answers during the build (API_URL, else NEXT_PUBLIC_API_URL),
# pages are prerendered with its data. If it does not, or BUILD_WITHOUT_API=1,
# the build still succeeds and pages read the API on each request instead.
ARG API_URL
ARG BUILD_WITHOUT_API
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_TEST_SITE=${NEXT_PUBLIC_TEST_SITE} \
    NEXT_PUBLIC_MAINTENANCE_UNTIL=${NEXT_PUBLIC_MAINTENANCE_UNTIL} \
    NEXT_PUBLIC_MAP_TILE_URL=${NEXT_PUBLIC_MAP_TILE_URL} \
    CSP_CONNECT_SRC=${CSP_CONNECT_SRC} \
    NEXT_PUBLIC_MAP_ATTRIBUTION=${NEXT_PUBLIC_MAP_ATTRIBUTION} \
    API_URL=${API_URL} \
    BUILD_WITHOUT_API=${BUILD_WITHOUT_API}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:${NODE_VERSION} AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# Set API_URL when the container starts to reach the API on an internal
# address (docker run -e API_URL=...). It defaults to NEXT_PUBLIC_API_URL.
USER node
EXPOSE 3000
CMD ["node", "server.js"]
