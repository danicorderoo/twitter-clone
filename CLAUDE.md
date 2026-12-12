# Pulse (clon de Twitter) — guía para el agente

El producto se llama **Pulse**: nombre, jerga e identidad en `.kiro/steering/brand.md`. **Es un producto anglo parlante: todo el frontend que ve la persona usuaria va en inglés** ("Post", "Like", nunca "Twitter" ni "tweet"); specs, docs, commits y comentarios siguen en español.

Challenge técnico de The Flock (72 h). Rúbrica: Funcionalidad 25 · Testing 25 · Calidad 20 · Proceso 15 · Docs 10 · Bonus 5. Detalle en `.kiro/steering/product.md`.

## Antes de tocar código

1. Leé la spec en `.kiro/specs/<nn-feature>/` (`requirements.md` → `design.md` → `tasks.md`).
2. Leé `.kiro/steering/tech.md` y `structure.md` si no los tenés en contexto.
3. Trabajá **una tarea de `tasks.md` por vez** con la skill `implementar-tarea`. Cada tarea = código + tests + commit.

## Stack

- `apps/web`: Next.js (App Router, Tailwind, mobile-first). Llama a `/api/*`, que Next reenvía a la API (`rewrites`).
- `apps/api`: NestJS + Prisma + PostgreSQL. Prefijo `/api`. **Auth propia** con argon2 y sesiones opacas (cookie `sid`).
- `packages/shared`: límites de dominio y esquemas zod (`@tc/shared`).
- Postgres en Docker (`pnpm db:up`): base `twitter` (desarrollo) y `twitter_test` (tests).
- `.env` único en la raíz (copia de `.env.example`).

## Reglas

- **Prohibido** usar proveedores de auth externos (Supabase Auth, Firebase, Auth0, NextAuth con proveedores). La auth es nuestra.
- Toda escritura con invariantes (follows, likes, contadores) va en una transacción, con unicidad garantizada por la base.
- Paginación por cursor `(createdAt, id)`, nunca offset.
- DTOs con `class-validator` y Swagger en cada endpoint. Errores `{ statusCode, code, message }`.
- Todo elemento interactivo de la UI lleva `data-testid`. Mobile-first: clases base para mobile, `sm:`/`lg:` para escalar.
- Nada de `any`. Nada de secretos en el código; toda variable nueva va a `.env.example` con descripción.
- **Tests junto con la feature, nunca después.** Cobertura de la API ≥ 85%. Tests que validan lógica real, no vacíos.
- Migraciones con nombre. Nunca `migrate reset` (lo bloquea un hook); los tests limpian con `resetDb()`.
- **Una rama por spec** (`spec/<nn-feature>`, p. ej. `spec/01-auth`, creada desde `main`) y **un commit por tarea** en esa rama. A `main` solo se llega por PR con merge commit (nunca squash ni rebase). Cambios de proceso o docs fuera de una spec: rama `chore/<tema>` + PR. El hook bloquea commits y push directos a `main`.
- Commits chicos y coherentes, convencionales en español: `feat(tweets): crear tweet`. Nunca squash ni `--amend` de commits ya hechos.

## Comandos

```bash
pnpm db:up                     # Postgres en Docker
pnpm db:setup                   # db:up + build de shared + prisma generate + migraciones + seed
pnpm dev                       # web :3000 + api :3001
pnpm typecheck && pnpm lint
pnpm test                      # API con cobertura + integración + web
pnpm test:e2e                  # Playwright
pnpm --filter api exec prisma migrate dev --name <cambio>
```

## Skills (`.claude/skills/`)

`implementar-tarea` · `modulo-nest` · `cambio-de-esquema` · `test-integracion` · `frontend-atomico` · `diseno-ui` · `ui-responsive` · `contrato-api` · `escenarios-gherkin` · `pre-entrega`

En la web: antes de crear un componente, `frontend-atomico` (catálogo en `docs/ui/catalogo-componentes.md`, chequeo con `node scripts/check-ui.mjs`); estética y tokens con `diseno-ui`; breakpoints, `data-testid` y estados con `ui-responsive`.

## Hooks (`.claude/settings.json`)

Prettier al editar · bloqueo de comandos destructivos, `.env` y commits/push a `main` · `pnpm typecheck` al terminar si cambió TypeScript · contexto de git y próxima tarea al iniciar (avisa si la rama no es la de esa spec).
