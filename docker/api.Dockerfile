# API (NestJS + Prisma). Contexto: la raíz del repo (`docker compose build api`).

FROM node:24-bookworm-slim AS base
# openssl: lo necesita el motor de migraciones de Prisma.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g pnpm@12.29.0
ENV CI=true

# --- Build: dependencias del lockfile, cliente de Prisma, @tc/shared y la API ---
FROM base AS build
WORKDIR /repo
# Solo el lockfile: esta capa (descarga de paquetes) se reutiliza mientras no cambien las dependencias.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
RUN pnpm --filter api exec prisma generate \
  && pnpm --filter "api..." build \
  && pnpm --filter api deploy --prod /out

# --- Runtime: solo dependencias de producción y el build ---
FROM base AS runtime
# La salida de `pnpm deploy` es una instalación cerrada: pnpm no tiene que reverificarla antes de
# cada `pnpm <script>` (fallaría buscando el workspace original).
ENV NODE_ENV=production pnpm_config_verify_deps_before_run=false
WORKDIR /app
COPY --from=build --chown=node:node /out ./
COPY --from=build --chown=node:node /repo/apps/api/dist ./dist
# En la imagen el seed corre compilado (sin tsx): `docker compose run --rm api pnpm db:seed`.
# /app y la carpeta de imágenes son de `node` (pnpm escribe en /app; el volumen hereda el permiso).
RUN npm pkg set "scripts.db:seed=node dist/scripts/seed.js" \
  && mkdir -p uploads && chown node:node . uploads
USER node
EXPOSE 3001
# Migraciones pendientes y después la API.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main"]
