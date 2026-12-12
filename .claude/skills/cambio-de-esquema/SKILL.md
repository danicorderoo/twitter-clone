---
name: cambio-de-esquema
description: Usar al modificar apps/api/prisma/schema.prisma (modelos, relaciones, índices, constraints), al crear migraciones (incluidas SQL manuales como extensiones o índices GIN) o al tocar el seed.
---

# Cambios de esquema con Prisma

## Reglas del modelo

- IDs `String @id @default(uuid()) @db.Uuid`; tablas de relación con clave compuesta (`@@id([followerId, followingId])`).
- Unicidad de negocio siempre en la base (`@unique`, `@@id`, `@@unique`). Email y username se guardan en minúsculas.
- Índices para cada consulta paginada: `@@index([authorId, createdAt(sort: Desc), id])`.
- Modelos en inglés y singular; `@@map("snake_case_plural")` y `@map` en columnas compuestas.
- `onDelete: Cascade` explícito en relaciones dependientes (sesiones, tweets, follows, likes).
- Contadores desnormalizados con `@default(0)`.

## Pasos

1. Editá `schema.prisma` y corré `pnpm --filter api exec prisma format`.
2. `pnpm --filter api exec prisma migrate dev --name <cambio_en_snake_case>`. Prisma 7 no regenera el cliente solo: después corré `pnpm --filter api exec prisma generate`.
3. SQL que Prisma no genera (extensiones `pg_trgm`/`unaccent`, índices GIN): `prisma migrate dev --create-only --name <cambio>`, editá el `migration.sql` y aplicalo con `prisma migrate dev`.
4. Revisá el SQL generado. Si aparece un `DROP` inesperado, pará y avisá.
5. Actualizá factories de test y, si corresponde, `prisma/seed.ts`.
6. `pnpm typecheck` y corregí lo que rompió.
7. Commit con esquema + migración + factories juntos: `feat(db): <cambio>`.

## Prohibido

- `prisma migrate reset` y `prisma db push --force-reset` (bloqueados por hook).
- Editar una migración ya commiteada: creá otra.
