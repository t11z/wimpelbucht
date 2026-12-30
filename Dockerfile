# syntax=docker/dockerfile:1

# The build runs once on the builder's own architecture. Its result is plain JavaScript without native modules, so the
# same files serve every target platform.
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY --parents packages/*/package.json apps/*/package.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:26-alpine
LABEL org.opencontainers.image.title="Wimpelbucht" \
      org.opencontainers.image.description="A cosy 3D game about gathering, building and trading between islands, for one household on its own server." \
      org.opencontainers.image.source="https://github.com/t11z/wimpelbucht" \
      org.opencontainers.image.licenses="MIT AND LicenseRef-Wimpelbucht-Content"
ENV NODE_ENV=production DATA_DIR=/data PORT=8080
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build --parents /app/./packages/*/package.json /app/./packages/*/dist ./
COPY --from=build --parents /app/./apps/*/package.json /app/./apps/*/dist ./
# Goods, islands and stories: data the server reads at start.
COPY content content
COPY packs packs
# Whoever passes the image on passes the licenses on with it.
COPY --parents LICENSE apps/web/LICENSE.md ./
# The running container needs no package manager. The wrapper gives operators one command:
# docker compose exec wimpelbucht wimpelbucht code
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* /usr/local/bin/yarn* \
 && printf '#!/bin/sh\nexec node --disable-warning=ExperimentalWarning /app/apps/server/dist/main.js "$@"\n' > /usr/local/bin/wimpelbucht \
 && chmod +x /usr/local/bin/wimpelbucht \
 && mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["wimpelbucht", "health"]
ENTRYPOINT ["wimpelbucht"]
CMD ["serve"]
