# Pulse

**Pulse** es un clon funcional de Twitter/X: registro y login propios, tweets, timeline con scroll infinito, follows, likes, búsqueda de usuarios y diseño mobile-first.
Monorepo con **Next.js** (web), **NestJS** (API) y **PostgreSQL**.

> 🚧 En construcción. Las secciones marcadas con _(pendiente)_ se completan durante el desarrollo.

## Runbook

### Prerrequisitos

| Herramienta | Versión                                               |
| ----------- | ----------------------------------------------------- |
| Node.js     | 22.x _(pendiente: versión exacta probada)_            |
| pnpm        | 10.x (`corepack enable`)                              |
| Docker      | Docker Desktop 4.x o Docker Engine 27+ con Compose v2 |
| Git         | 2.40+                                                 |

### Instalación

```bash
git clone <url-del-repo> twitter-clone
cd twitter-clone
pnpm install
cp .env.example .env        # Windows (PowerShell): Copy-Item .env.example .env
pnpm db:setup                # levanta Postgres, aplica migraciones y carga el seed
```

### Desarrollo

```bash
pnpm dev                    # web en http://localhost:3000 · API en http://localhost:3001/api
```

Swagger: `http://localhost:3001/api/docs`.

### Seed

```bash
pnpm db:seed                # recrea los datos de ejemplo (determinísticos)
```

### Tests

```bash
pnpm test                   # API (unitarios + integración, con cobertura) y web
pnpm test:e2e               # E2E con Playwright (flujo de autenticación)
```

### Variables de entorno

Todas están en [`.env.example`](.env.example) con descripción y valores que funcionan con Docker Compose.

| Variable            | Descripción                             | Ejemplo                                                    |
| ------------------- | --------------------------------------- | ---------------------------------------------------------- |
| `DB_PORT`           | Puerto del host de Postgres en Docker   | `5433`                                                     |
| `DATABASE_URL`      | Base de desarrollo                      | `postgresql://twitter:twitter@localhost:5433/twitter`      |
| `DATABASE_URL_TEST` | Base de tests de integración            | `postgresql://twitter:twitter@localhost:5433/twitter_test` |
| `API_PORT`          | Puerto de la API                        | `3001`                                                     |
| `SESSION_TTL_DAYS`  | Duración de la sesión en días           | `7`                                                        |
| `COOKIE_SECURE`     | Cookie `Secure` (solo con HTTPS)        | `false`                                                    |
| `UPLOADS_DIR`       | Carpeta de imágenes subidas             | `./uploads`                                                |
| `API_URL`           | URL de la API para los rewrites de Next | `http://localhost:3001`                                    |

### Credenciales de ejemplo

| Usuario | Email               | Contraseña  |
| ------- | ------------------- | ----------- |
| Demo    | `demo@twitter.test` | `Demo12345` |
| Ana     | `ana@twitter.test`  | `Ana12345`  |

## Decisiones técnicas _(pendiente)_

- **Stack:** por qué Next.js + NestJS + PostgreSQL + Prisma.
- **Timeline y grafo social:** fan-out on read, paginación por cursor, contadores desnormalizados e idempotencia.
- **Autenticación:** argon2id + sesiones opacas en Postgres con cookie `httpOnly`.
- **Trade-offs y limitaciones.**

## Uso de herramientas de IA _(pendiente)_

Desarrollo guiado por specs (`.kiro/specs/`: requisitos EARS, diseño y tareas) e implementado con Claude Code, con skills y hooks propios en [`.claude/`](.claude).

## Estructura

Ver [`.kiro/steering/structure.md`](.kiro/steering/structure.md).
