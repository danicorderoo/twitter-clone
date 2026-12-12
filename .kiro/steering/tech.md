---
inclusion: always
---

# Tecnología

## Stack

| Capa                           | Elección                                                       | Por qué                                                                       |
| ------------------------------ | -------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Front                          | Next.js (App Router) + TypeScript + Tailwind                   | SSR para perfiles, Server Components, mobile-first con utilidades de Tailwind |
| Estado de servidor en el front | TanStack Query + TanStack Virtual                              | Caché, UI optimista con rollback, scroll infinito virtualizado                |
| API                            | NestJS + TypeScript                                            | Módulos, DI, guards, pipes de validación y Swagger integrados                 |
| ORM                            | Prisma                                                         | Tipos generados, migraciones versionadas, transacciones                       |
| Base de datos                  | PostgreSQL 17 (Docker)                                         | Relacional, constraints únicos para idempotencia, `pg_trgm` para búsqueda     |
| Auth                           | Propia: argon2 + sesiones opacas en Postgres                   | Requisito del challenge; logout real e invalidación simple                    |
| Contrato                       | `@nestjs/swagger` → `docs/openapi.json` → `openapi-typescript` | Un solo origen de verdad para tipos del front                                 |
| Tests API                      | Vitest + supertest contra Postgres real (`twitter_test`)       | El que trae Nest 12; mismo runner que la web; cobertura con umbral 85%        |
| Tests web                      | Vitest + Testing Library + MSW; Playwright para E2E            | Integración de flujos y E2E de auth                                           |
| Infra                          | Docker Compose; GitHub Actions                                 | Runbook reproducible; CI desde el primer commit                               |

Monorepo pnpm: `apps/web`, `apps/api`, `packages/shared` (`@tc/shared`, compilado a CommonJS).

## Arquitectura de red

- La API usa el prefijo global `/api` y escucha en `API_PORT` (3001).
- Next reenvía `/api/:path*` a `${API_URL}/api/:path*` con `rewrites`. **Front y API comparten origen**: sin CORS, cookies simples.
- Server Components llaman a la API con `fetch(API_URL + path)` reenviando el header `cookie` de la request.
- Client Components llaman a `/api/...` con `openapi-fetch` (`credentials: 'include'`).

## Autenticación

- **Registro** `POST /api/auth/register` { email, username, displayName, password } → crea usuario y sesión (queda logueado).
- **Login** `POST /api/auth/login` { email, password } → error genérico "Credenciales inválidas" para email o contraseña incorrectos. Rate limit: 5 intentos por minuto por IP (`@nestjs/throttler`). La IP sale de `X-Forwarded-For` solo si la request llega desde loopback (el rewrite de Next): `trust proxy = loopback`.
- **Logout** `POST /api/auth/logout` → borra la fila de sesión y la cookie.
- **Sesión actual** `GET /api/auth/me`.
- Contraseñas: argon2id (`@node-rs/argon2`, binarios precompilados, sin node-gyp).
- Sesión: token aleatorio de 32 bytes (base64url) en cookie `sid` (`httpOnly`, `SameSite=Lax`, `Secure` si `COOKIE_SECURE=true`, `Max-Age` = `SESSION_TTL_DAYS`). En la base se guarda **solo el hash SHA-256** del token, con `expiresAt`.
- `SessionGuard` global: lee la cookie, busca la sesión por hash, rechaza vencidas (401) y adjunta `req.user`. Endpoints públicos con `@Public()`.
- Web: `src/proxy.ts` (el `middleware.ts` de Next 16) redirige a `/login` si no hay cookie `sid` en rutas privadas; la validez real la decide la API (401 → redirigir a `/login`).

## Modelo de datos

```prisma
model User {
  id             String   @id @default(uuid()) @db.Uuid
  email          String   @unique            // minúsculas
  username       String   @unique            // minúsculas
  displayName    String   @map("display_name")
  bio            String   @default("")
  passwordHash   String   @map("password_hash")
  followerCount  Int      @default(0) @map("follower_count")
  followingCount Int      @default(0) @map("following_count")
  tweetCount     Int      @default(0) @map("tweet_count")
  createdAt      DateTime @default(now()) @map("created_at")
}
model Session { id, tokenHash @unique, userId → User (cascade), expiresAt, createdAt }
model Tweet   { id, authorId → User (cascade), content, imagePath?, likeCount, createdAt
                @@index([authorId, createdAt(sort: Desc), id]) @@index([createdAt(sort: Desc), id]) }
model Follow  { followerId, followingId, createdAt  @@id([followerId, followingId]) @@index([followingId]) }
model Like    { userId, tweetId, createdAt          @@id([userId, tweetId]) @@index([tweetId]) }
```

- **Avatar placeholder**: no se guarda imagen; la web genera un avatar con las iniciales y un color derivado del `id` (determinístico).
- **Contadores desnormalizados** actualizados en la misma transacción que crea o borra la relación, solo si la relación cambió (idempotencia).
- **Búsqueda**: extensión `pg_trgm` con índices GIN en `username` y `display_name` (migración SQL); `ILIKE '%q%'` ordenado por prefijo de username primero.

## Timeline y grafo social

- **Fan-out on read**: `WHERE author_id = me OR author_id IN (SELECT following_id FROM follows WHERE follower_id = me)` ordenado por `(created_at DESC, id DESC)`.
- **Paginación por cursor** `(createdAt, id)` codificado en base64url; `take: pageSize + 1` para saber si hay más. Nunca offset.
- Cada tweet en la respuesta incluye `author` (resumen), `likeCount` y `likedByMe`.
- Trade-off: con millones de usuarios convendría fan-out on write (timeline materializado por usuario) con un híbrido para cuentas con muchos seguidores.

## Convenciones de API

- Recursos en inglés y plural. Follow y like son **idempotentes con PUT/DELETE**:
  `PUT|DELETE /api/users/:username/follow`, `PUT|DELETE /api/tweets/:id/like` → 200 con el estado resultante (`{ following, followerCount }`, `{ liked, likeCount }`).
- Errores: `{ statusCode, code, message }` con filtro global; `P2002` → 409.
- Validación con `class-validator` (`whitelist`, `forbidNonWhitelisted`, `transform`).

## Tests

- Integración de API contra `DATABASE_URL_TEST`; se truncan todas las tablas en `beforeEach` (helper `resetDb`). Nunca `migrate reset`.
- Factories para crear usuarios/tweets y un helper `loginAs(user)` que devuelve el agente de supertest con la cookie.
- Cobertura: Vitest (`@vitest/coverage-v8`) con umbral global 85% (líneas, sentencias, funciones y ramas) en `apps/api/vitest.config.ts`; el plugin `vitest.decorator-metadata.ts` ignora la rama fantasma que emite el transformador para la metadata de decoradores, excluye `main.ts`, `*.module.ts`, DTOs y código generado.
- Front: Vitest + Testing Library + MSW para login, crear tweet y follow. Playwright para el E2E de auth (registro → logout → login).

## Variables de entorno

`.env` en la raíz (copia de `.env.example`). La API lo lee desde la raíz; Prisma también (`prisma.config.ts`).
