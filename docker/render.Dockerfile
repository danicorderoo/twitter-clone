# Contenedor único para Render: API (NestJS) y web (Next) en la misma imagen.
# Contexto: la raíz del repo. Local: docker build -f docker/render.Dockerfile -t pulse-render .
# Arranque: docker/render-start.mjs (migraciones, seed inicial si la base está vacía, API y web).

FROM node:24-bookworm-slim AS base
# openssl: lo necesita el motor de migraciones de Prisma.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g pnpm@12.29.0
ENV CI=true NEXT_TELEMETRY_DISABLED=1

# --- Build: dependencias del lockfile, cliente de Prisma, @tc/shared, API y web ---
FROM base AS build
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
# La web le habla a la API dentro del mismo contenedor. Los rewrites de /api/* se fijan al
# compilar; las llamadas del servidor leen API_URL también en runtime (ver más abajo).
ENV API_URL=http://127.0.0.1:3001
RUN pnpm --filter api exec prisma generate \
  && pnpm --filter "api..." build \
  && pnpm --filter "web..." build \
  && pnpm --filter api deploy --prod /out/api \
  && pnpm --filter web deploy --prod /out/web \
  && rm -rf apps/web/.next/cache

# --- Runtime: dependencias de producción, los builds y el arranque ---
FROM base AS runtime
ENV NODE_ENV=production API_URL=http://127.0.0.1:3001 PORT=10000 \
  pnpm_config_verify_deps_before_run=false
WORKDIR /app
COPY --from=build --chown=node:node /out/api ./api
COPY --from=build --chown=node:node /repo/apps/api/dist ./api/dist
COPY --from=build --chown=node:node /out/web ./web
COPY --from=build --chown=node:node /repo/apps/web/.next ./web/.next
COPY --chown=node:node docker/render-start.mjs ./render-start.mjs
USER node
# Render enruta el tráfico al puerto de PORT (10000 por defecto); la API solo escucha en 127.0.0.1.
EXPOSE 10000
CMD ["node", "render-start.mjs"]
