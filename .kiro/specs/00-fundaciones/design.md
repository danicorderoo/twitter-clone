# Diseño — 00 Fundaciones

```mermaid
flowchart LR
  B[Navegador] -->|/ y /api/*| W[Next.js :3000]
  W -->|rewrites /api/*| A[NestJS :3001]
  A -->|Prisma| DB[(PostgreSQL :5433)]
```

## API

| Pieza                           | Detalle                                                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `ConfigModule`                  | `envFilePath` → `.env` de la raíz; validación con un esquema (zod o class-validator) al arrancar.                      |
| `main.ts`                       | `setGlobalPrefix('api')`, `cookieParser()`, `ValidationPipe` global, Swagger en `/api/docs`, `enableShutdownHooks()`.  |
| `PrismaModule` (global)         | `PrismaService` con `@prisma/adapter-pg` y `DATABASE_URL`. `prisma.config.ts` carga el `.env` de la raíz con `dotenv`. |
| `HttpExceptionFilter`           | Traduce `HttpException`, `P2002` (409 `CONFLICT`), `P2025` (404 `NOT_FOUND`) y errores de validación al formato único. |
| `HealthModule`                  | `GET /api/health` con `SELECT 1`, marcado `@Public()` desde que exista el guard.                                       |
| `src/scripts/export-openapi.ts` | Crea la app sin escuchar, genera el documento de Swagger y lo escribe en `docs/openapi.json`.                          |

## Tests

- `test/helpers/db.ts`: `resetDb()` trunca todas las tablas (`TRUNCATE ... RESTART IDENTITY CASCADE`) usando `DATABASE_URL_TEST`.
- `test/helpers/app.ts`: `createTestApp()` arma la app con la misma configuración que `main.ts` (prefijo, pipes, filtro, cookies).
- `vitest.config.ts` con dos proyectos: `unit` (`src/**/*.spec.ts`) e `integration` (`test/**/*.e2e-spec.ts`); `test:cov` corre ambos y mide la cobertura conjunta. En `integration`, `globalSetup` aplica migraciones a la base de test con `prisma migrate deploy`. Los archivos que tocan la base corren en serie (`fileParallelism: false`), porque comparten `twitter_test`.
- Cobertura: excluir `main.ts`, `*.module.ts`, `*.dto.ts`, `src/generated/**`.

## Web

- `next.config.ts`: `rewrites` de `/api/:path*` a `${process.env.API_URL ?? 'http://localhost:3001'}/api/:path*`.
- Vitest configurado (`jsdom`, `@testing-library/jest-dom`, MSW en `src/test/setup.ts`).
- Playwright configurado en `apps/web/e2e` con `webServer` que levanta API y web.
