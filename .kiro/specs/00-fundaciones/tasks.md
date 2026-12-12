# Tareas — 00 Fundaciones

- [x] 1. Configuración base de la API
  - `ConfigModule` leyendo el `.env` de la raíz con validación; prefijo `/api`, `cookieParser`, `ValidationPipe`, filtro global de errores.
  - Test unitario del filtro (HttpException, P2002, P2025, validación).
  - _Requisitos: 1.3, 3.1, 3.2_

- [x] 2. Prisma y Health
  - `prisma.config.ts` con el `.env` de la raíz; `PrismaModule` global con el adapter de `pg`; migración inicial vacía si hace falta.
  - Helpers de test: `createTestApp`, `resetDb`, `globalSetup` con `migrate deploy` sobre `twitter_test`.
  - `GET /api/health` (200 y 503) con test de integración.
  - _Requisitos: 1.1, 1.2, 2.1, 2.2_

- [x] 3. Swagger y contrato
  - Swagger en `/api/docs`; `src/scripts/export-openapi.ts` → `docs/openapi.json`; `pnpm --filter web api:types`.
  - _Requisitos: 3.3_

- [ ] 4. Web base
  - `rewrites` a la API; layout raíz mobile-first (fuente, colores, `AppShell` vacío); `src/lib/api/client.ts` y `server.ts`.
  - Vitest + MSW configurados con un test de ejemplo real (render del layout).
  - Playwright configurado (`webServer` para API y web).
  - _Requisitos: 4.1_

- [ ] 5. Cobertura y CI
  - (Adelantado en la tarea 3, con proyectos de Vitest.) Configurar `test:cov` para que una sola corrida mida unitarios **e** integración (Vitest: `include` de `src/**/*.spec.ts` y `test/**/*.e2e-spec.ts`, `globalSetup` de la base de test, `fileParallelism: false`), con exclusiones y el umbral del 85 %.
  - Resolver la rama fantasma que V8 (e Istanbul) cuentan en los decoradores de clases con inyección (`@Controller()` con constructor): hoy deja ramas en 50 % con el controller de ejemplo.
  - Verificar que `.github/workflows/ci.yml` corre en verde con el primer push.
  - _Requisitos: 5.1_
