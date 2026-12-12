---
name: test-integracion
description: Usar al escribir tests de la API (integración contra Postgres real, factories, sesión), del front (Vitest + Testing Library + MSW) o E2E (Playwright), y al revisar la cobertura del 85 %.
---

# Tests

El testing pesa 25 % de la nota: los tests tienen que **validar lógica real** y detectar regresiones. Un test que pasaría aunque el código esté roto no sirve.

## API: integración (`apps/api/test/*.e2e-spec.ts`)

- Base real `DATABASE_URL_TEST`, sin mocks de Prisma. `globalSetup` aplica migraciones; `beforeEach(resetDb)` trunca tablas.
- `createTestApp()` replica `main.ts` (prefijo `/api`, pipes, filtro, cookies). Un `app` por archivo (`beforeAll`/`afterAll`).
- Factories en `test/factories.ts`: `createUser({ username? })`, `createTweet(author, { content?, createdAt? })`, `follow(a, b)`, `like(u, t)`. Mantienen contadores consistentes.
- Sesión: `const agent = await loginAs(user)` devuelve un `request.agent` de supertest con la cookie `sid`.
- Por endpoint, como mínimo: caso feliz con aserciones sobre **el cuerpo y el estado en la base**, 401 sin sesión, 400 con DTO inválido, 403/404 cuando aplica.
- Idempotencia y concurrencia: `await Promise.all([agent.put(url), agent.put(url), …])` y verificar una sola fila y el contador correcto.
- Paginación: crear más de una página (con `createdAt` repetidos) y recorrer con `nextCursor` verificando que no haya duplicados ni faltantes.

## API: unitarios (`src/**/*.spec.ts`)

- Lógica pura: cursor, normalización, mappers, validaciones de DTOs (con `validate()` de class-validator), servicios con dependencias simples.

## Cobertura

- `pnpm --filter api test:cov` (umbral global 85 % en `apps/api/vitest.config.ts` → `test.coverage.thresholds`). Para ver qué falta: `coverage/index.html`.
- Excluidos: `main.ts`, `*.module.ts`, `*.dto.ts`, `src/generated/**`. No excluyas código con lógica para subir el número.
- `test:cov` corre unitarios e integración juntos (proyectos `unit` e `integration` de `apps/api/vitest.config.ts`; `pnpm test` = unit, `pnpm test:e2e` = integration), así la cobertura refleja todos los tests.

## Web: integración (`apps/web/src/**/*.test.tsx`)

- Vitest + Testing Library + `@testing-library/user-event` + MSW (`src/test/handlers.ts`).
- Probar flujos como un usuario: escribir, hacer clic, ver el resultado. Selectores por `data-testid` o rol accesible.
- Flujos obligatorios: login (éxito y error), crear tweet (aparece y limpia), follow (optimista y rollback ante 500).
- Envolver con `QueryClientProvider` nuevo por test (`retry: false`).

## E2E (`apps/web/e2e/*.spec.ts`, Playwright)

- Flujo de auth completo contra la app real (API + web + base de desarrollo o de test).
- Datos únicos por corrida (`user-${Date.now()}@twitter.test`). Sin `waitForTimeout`; aserciones web-first.

## Nombres

`describe('POST /api/tweets')` + `it('responde 400 si el contenido supera 280 caracteres')`. Si cubre un escenario Gherkin, usá su nombre.
