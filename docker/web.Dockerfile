# Web (Next.js). Contexto: la raíz del repo (`docker compose build web`).

FROM node:24-bookworm-slim AS base
RUN npm install -g pnpm@12.29.0
ENV CI=true NEXT_TELEMETRY_DISABLED=1

# --- Build: dependencias del lockfile, @tc/shared y la web ---
FROM base AS build
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
# Los rewrites de /api/* se fijan al compilar: apuntan al servicio `api` del compose.
ARG API_URL=http://api:3001
ENV API_URL=$API_URL
RUN pnpm --filter "web..." build \
  && pnpm --filter web deploy --prod /out \
  && rm -rf apps/web/.next/cache

# --- Runtime: solo dependencias de producción y el build ---
FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
COPY --from=build --chown=node:node /repo/apps/web/.next ./.next
USER node
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
