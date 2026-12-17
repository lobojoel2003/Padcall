# syntax=docker/dockerfile:1.7
# Padcall field server. Multi-arch: linux/amd64, linux/arm64, linux/arm/v7.

ARG NODE_VERSION=22

# Build once on the build machine's own architecture: the output is plain
# JavaScript with no native modules, so it runs on every target platform.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
ARG PADCALL_BUILD_NUMBER=docker
ARG GITHUB_SHA
ENV PADCALL_BUILD_NUMBER=$PADCALL_BUILD_NUMBER GITHUB_SHA=$GITHUB_SHA
RUN npx svelte-kit sync && npm run build:app

FROM node:${NODE_VERSION}-bookworm-slim
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    PADCALL_DB=/data/padcall.db
WORKDIR /app
COPY --from=build /app/build ./build
COPY --from=build /app/server.js /app/package.json ./
COPY LICENSE ./
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
EXPOSE 3000
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
