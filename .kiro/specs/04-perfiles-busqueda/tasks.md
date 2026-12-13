# Implementation Plan: 04 Perfiles y búsqueda

## Overview

Implementación de la vista de perfil, la edición del perfil propio, el avatar placeholder determinístico y la búsqueda de usuarios. Primero los endpoints de lectura y edición en `UsersModule` junto con la migración de índices para búsqueda trigram (API), luego los componentes y páginas de la web que los consumen. Reutiliza el cursor de tweets de `02` y los botones de follow de `03`; no agrega modelos nuevos.

## Tasks

- [x] 1. Perfil público
  - `GET /api/users/:username` con contadores, `isMe`, `followedByMe`; tests de integración.
  - _Requisitos: 1.1–1.3_

- [x] 2. Edición del perfil propio
  - `PATCH /api/users/me`; tests de integración (válido, inválido, propiedades prohibidas).
  - _Requisitos: 2.1–2.3_

- [x] 3. Búsqueda
  - Migración `search_trigram`; `GET /api/users/search`; tests de orden, acentos, validación y `followedByMe`.
  - _Requisitos: 4.1–4.4_

- [x] 4. Avatar y página de perfil
  - _Requisitos: 3.1, 5.1, 5.2_
  - [x] 4.1 `Avatar` determinístico
    - `components/Avatar.tsx` con iniciales (hasta 2) y color derivado del `id`, tamaños `sm|md|lg`; test unitario de determinismo. Integrarlo en compositor, tarjetas y listas en lugar del placeholder de `02`/`03`.
    - _Requisitos: 3.1_
  - [x] 4.2 Página `/:username`
    - Cabecera SSR (`profile-header`, `profile-username`, `profile-bio`) con contadores enlazados a las listas de `03` y botón Follow o Editar perfil según `isMe`; lista de tweets del usuario con scroll infinito sobre el endpoint de `02`. Mobile-first.
    - _Requisitos: 5.1_
  - [x] 4.3 Diálogo de edición
    - `features/profiles/EditProfileDialog.tsx` con mutación `PATCH /api/users/me`, actualización de caché del perfil y rollback ante error; el cambio se refleja sin recargar la página. `data-testid="edit-profile-button"`.
    - _Requisitos: 5.2_
  - [x] 4.4 Tests de integración del front
    - Vitest + Testing Library + MSW: edición de perfil actualiza la cabecera sin recargar; error 400 mantiene el diálogo abierto con mensaje propio en inglés.
    - _Requisitos: 5.2_

- [x] 5. Página de búsqueda
  - `/search` con debounce y estados; test de integración del front con MSW.
  - _Requisitos: 5.3_

## Notes

- El endpoint `GET /api/users/search` se declara antes de `/:username` en el controlador para que Nest no capture el literal como username.
- La búsqueda usa `unaccent(lower(...))` tanto en el término como en las columnas, con índices GIN trigram; la paginación de resultados usa cursor por `username`, no offset.
- La página de perfil consume el endpoint de tweets de `02` y los botones/enlaces de seguidores y seguidos creados en `03`; aquí solo se integran.
- Textos de UI en inglés ("Edit profile", "Search", "This account doesn't exist"); commits en español con scope `feat(users)` / `feat(profiles)` / `feat(search)` y `test(...)` correspondientes.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2", "3"] },
    { "id": 1, "tasks": ["4.1"] },
    { "id": 2, "tasks": ["4.2", "4.3"] },
    { "id": 3, "tasks": ["4.4", "5"] }
  ]
}
```
