# Diseño — 04 Perfiles y búsqueda

## Overview

Esta spec cubre la vista de perfil (`/profile` de cada cuenta), la edición del perfil propio, el avatar placeholder determinístico y la búsqueda de usuarios. No agrega modelos nuevos: consume `User` y `Follow` ya existentes y se apoya en la paginación por cursor de `02` y en los botones de follow de `03`. El alcance son los endpoints de lectura y edición de usuarios en `UsersModule` (API) y las páginas `/:username` y `/search` (web). El avatar es generación pura en el front: no se guarda ninguna imagen. Fuera de alcance: cambiar `username` o `email`, avatares subidos por el usuario y búsqueda de tweets o tendencias.

## Architecture

- **API**: endpoints nuevos en `UsersModule` (NestJS), todos protegidos por `SessionGuard` salvo indicación contraria; validación con `class-validator` (`whitelist` + `forbidNonWhitelisted`), errores con el filtro global `{ statusCode, code, message }`.
- **Web**: la página `/:username` renderiza la cabecera en un Server Component (`fetch` del lado servidor con el header `cookie` reenviado) y la lista de tweets en un Client Component con scroll infinito (`useInfiniteQuery` sobre el endpoint de `02`). La página `/search` es un Client Component que consulta `/api/...` con `openapi-fetch` (`credentials: 'include'`).
- **Contrato**: los endpoints se declaran con `@nestjs/swagger` y regeneran `docs/openapi.json` → tipos del front (`schema.d.ts`), igual que el resto de los módulos.
- **Dependencias**: reutiliza `TweetResponse` y el cursor de `02`; los botones Seguir/Dejar de seguir y `followedByMe` provienen de `03`; el avatar (`components/Avatar.tsx`) reemplaza al placeholder de `02`/`03` en compositor, tarjetas y listas.

## Components and Interfaces

### API (`UsersModule`)

| Endpoint                          | Detalle                                                                                                                                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/users/search?q&cursor`  | Declarado **antes** de `/:username` para que no lo capture. SQL con `ILIKE` sobre `unaccent(lower(...))` usando los índices trigram; orden `(username ILIKE q% ) DESC, username`. Cursor = offset estable por `username` (último username visto). |
| `GET /api/users/:username`        | `findUnique` por username en minúsculas; `followedByMe` con un `count` sobre `Follow`.                                                                                                                                                            |
| `GET /api/users/:username/tweets` | Ya implementado en `02` (reutiliza `TweetResponse` y el cursor). Esta spec solo lo consume desde la página de perfil.                                                                                                                             |
| `PATCH /api/users/me`             | DTO con `displayName?`, `bio?`.                                                                                                                                                                                                                   |

### Respuestas y DTOs

- `UserSummary` (para listas y autores): `{ id, username, displayName, followedByMe? }`.
- `UserProfile` (cabecera de perfil): `{ id, username, displayName, bio, createdAt, followerCount, followingCount, tweetCount, isMe, followedByMe }`.
- `UpdateMeDto`: `displayName?` (1–50), `bio?` (≤ 160); `forbidNonWhitelisted` rechaza cualquier otra propiedad con 400.

### Web

- `components/Avatar.tsx`: iniciales (hasta 2) + color HSL derivado de un hash simple del `id`; tamaños `sm|md|lg`. Test unitario de determinismo.
- `app/(app)/[username]/page.tsx`: Server Component para la cabecera (SSR), Client Component para la lista con scroll infinito.
- `features/profiles/EditProfileDialog.tsx`: modal a pantalla completa en mobile, centrado en desktop; mutación con actualización de caché de perfil y rollback ante error.
- `app/(app)/search/page.tsx`: input con debounce de 300 ms (`useDeferredValue` o hook propio), lista de `UserRow` con botón Seguir; estados de cargando, vacío y error con textos propios en inglés.
- `data-testid`: `profile-header`, `profile-username`, `profile-bio`, `edit-profile-button`, `search-input`, `search-result`.

## Data Models

- **Sin modelos nuevos**: esta spec solo lee `User`, `Follow`, `Tweet` y `Like` del modelo de `02`. No hay migraciones de tablas; la única migración es de índices y extensiones.
- Migración `search_trigram`: `CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS unaccent;` + índices GIN `gin_trgm_ops` sobre `lower(username)` y `lower(display_name)`.
- La búsqueda normaliza con `unaccent(lower(...))` en consulta y en el término buscado, para que `Jose` encuentre a `josé` y viceversa.
- El username se resuelve siempre en minúsculas (`where: { username: param.toLowerCase() }`); las rutas aceptan mayúsculas pero la base solo guarda la forma normalizada.

## Correctness Properties

- `GET /api/users/:username` responde lo mismo sin importar mayúsculas en la ruta (`/Ana` ≡ `/ana`).
- `followedByMe` es `false` (no error) aunque el consultado sea el propio usuario; `isMe` es `true` solo para la sesión dueña del perfil.
- `PATCH /api/users/me` nunca modifica `username`, `email`, `id` ni contadores: la validación con `forbidNonWhitelisted` rechaza esas propiedades con 400 antes de tocar Prisma.
- La búsqueda es determinista: mismo término → mismo orden (prefijos de username primero, luego `username` ascendente) y la paginación por cursor sobre `username` no duplica ni saltea resultados aunque se creen usuarios entre páginas (los nuevos con username mayor quedan fuera de la página corriente).
- La búsqueda no devuelve al propio usuario ningún caso especial: sí aparece en los resultados si coincide el término, con `followedByMe = false` e `isMe` implícito por sesión.
- El avatar es puro y determinístico: para un `id` dado produce siempre las mismas iniciales y el mismo color, en servidor y cliente, sin dependencia de aleatoriedad ni de `Math.random`.
- Operar sobre el perfil propio o ajeno no puede alterar datos de terceros: `PATCH` actúa solo sobre el usuario de la sesión.

## Error Handling

- `USER_NOT_FOUND` → 404 para perfiles inexistentes; la web muestra su estado vacío propio en inglés ("This account doesn't exist").
- Búsqueda con `q` vacío o solo espacios → 400 (`VALIDATION_ERROR`); en la web el input vacío simplemente no dispara request.
- Cursor inválido en búsqueda o tweets → 400 `INVALID_CURSOR` (reutiliza el helper de `02`).
- `PATCH` inválido (`displayName` vacío o > 50, `bio` > 160, propiedades no permitidas) → 400 con `VALIDATION_ERROR`; la web mapea el `code` a su propio texto en inglés y mantiene el diálogo abierto con el error en línea.
- Fallas de red o 5xx en edición o búsqueda: rollback de caché y estado de error visible, sin datos duplicados ni contadores desajustados.

## Testing Strategy

- Integración (API, contra Postgres real con `resetDb`): perfil existente/inexistente, mayúsculas, edición válida/inválida, propiedades prohibidas, búsqueda (prefijo primero, acentos, vacío → 400, `followedByMe`).
- Unit: `Avatar` determinístico (mismo `id` → mismas iniciales y color en renders sucesivos), validaciones del `UpdateMeDto`.
- Front (Vitest + Testing Library + MSW): edición de perfil actualiza la cabecera sin recargar; búsqueda con debounce muestra resultados y sus estados de cargando, vacío y error.
