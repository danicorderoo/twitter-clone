# Diseño — 04 Perfiles y búsqueda

## API (`UsersModule`)

| Endpoint                          | Detalle                                                                                                                                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/users/search?q&cursor`  | Declarado **antes** de `/:username` para que no lo capture. SQL con `ILIKE` sobre `unaccent(lower(...))` usando los índices trigram; orden `(username ILIKE q% ) DESC, username`. Cursor = offset estable por `username` (último username visto). |
| `GET /api/users/:username`        | `findUnique` por username en minúsculas; `followedByMe` con un `count` sobre `Follow`.                                                                                                                                                            |
| `GET /api/users/:username/tweets` | Ya implementado en `02` (reutiliza `TweetResponse` y el cursor). Esta spec solo lo consume desde la página de perfil.                                                                                                                             |
| `PATCH /api/users/me`             | DTO con `displayName?`, `bio?`.                                                                                                                                                                                                                   |

Migración `search_trigram`: `CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS unaccent;` + índices GIN `gin_trgm_ops` sobre `lower(username)` y `lower(display_name)`.

`UserSummary` (para listas y autores): `{ id, username, displayName, followedByMe? }`.

## Web

- `components/Avatar.tsx`: iniciales (hasta 2) + color HSL derivado de un hash simple del `id`; tamaños `sm|md|lg`. Test unitario de determinismo.
- `app/(app)/[username]/page.tsx`: Server Component para la cabecera (SSR), Client Component para la lista con scroll infinito.
- `features/profiles/EditProfileDialog.tsx`: modal a pantalla completa en mobile, centrado en desktop.
- `app/(app)/search/page.tsx`: input con debounce de 300 ms (`useDeferredValue` o hook propio), lista de `UserRow` con botón Seguir.
- `data-testid`: `profile-header`, `profile-username`, `profile-bio`, `edit-profile-button`, `search-input`, `search-result`.

## Tests

- Integración: perfil existente/inexistente, mayúsculas, edición válida/inválida, propiedades prohibidas, búsqueda (prefijo primero, acentos, vacío → 400, `followedByMe`).
- Front: edición de perfil actualiza la cabecera; búsqueda con debounce muestra resultados (MSW).
