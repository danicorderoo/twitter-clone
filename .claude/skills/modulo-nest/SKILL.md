---
name: modulo-nest
description: Usar al crear o ampliar un módulo, controller, service o endpoint de NestJS en apps/api. Define estructura, DTOs, auth por sesión, errores, transacciones idempotentes, paginación y tests.
---

# Convenciones de módulos NestJS

## Estructura

```
apps/api/src/<modulo>/
├─ <modulo>.module.ts
├─ <modulo>.controller.ts
├─ <modulo>.service.ts
├─ <modulo>.service.spec.ts
└─ dto/
   ├─ create-<entidad>.dto.ts
   └─ <entidad>.response.ts
```

Esqueleto con `pnpm --filter api exec nest g resource <modulo> --no-spec`, luego ajustá. Registrá el módulo en `app.module.ts`.

## Controller

- Delgado: valida, obtiene el usuario y delega en el service.
- Rutas en inglés y plural (`/tweets`, `/users/:username/followers`). El prefijo `/api` es global.
- Auth: el `SessionGuard` es global. Usuario actual con `@CurrentUser() user: AuthUser`. Endpoints públicos con `@Public()` (solo `health`, `auth/register`, `auth/login`, `media/:file`).
- Swagger: `@ApiTags`, `@ApiOperation`, `@ApiOkResponse({ type })`, `@ApiCookieAuth('sid')`.
- Códigos: 201 al crear; 204 al borrar; 200 con estado resultante en PUT/DELETE idempotentes (follow, like); 400 validación; 401 sin sesión; 403 no es el dueño; 404 no existe; 409 conflicto de unicidad.

## DTOs

- Entrada: `class-validator` usando los límites de `@tc/shared` (`@MaxLength(LIMITS.tweetMaxLength)`).
- Salida: clases `*Response` con `@ApiProperty`; mappers explícitos. **Nunca** devolver el modelo de Prisma (filtraría `passwordHash`).

## Service

- Escrituras con contador o varios pasos: `this.prisma.$transaction(async (tx) => …)`.
- Idempotencia: `createMany({ skipDuplicates: true })` / `deleteMany` y actualizar contadores solo si `count === 1`.
- Listados: cursor `(createdAt, id)` con `common/cursor.ts`, `take: pageSize + 1`, respuesta `Page<T>` (`{ items, nextCursor }`).
- Permisos en el service (`if (tweet.authorId !== user.id) throw new ForbiddenException(...)`).
- Excepciones de Nest con `code` estable: `new ConflictException({ code: 'USERNAME_TAKEN', message: '…' })`.

## Tests (ver skill `test-integracion`)

- `*.service.spec.ts`: lógica pura (normalización, mappers, cálculos).
- `test/<modulo>.e2e-spec.ts`: contrato HTTP contra Postgres real: caso feliz, 401, 400, 403/404 y la idempotencia o concurrencia cuando aplica.
