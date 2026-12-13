# Implementation Plan: 03 Grafo social

## Overview

Implementación del grafo social: follow/unfollow y like/unlike idempotentes en la API (completado), listas de seguidores y seguidos (completado), y el frente con botones optimistas y páginas de listas con scroll infinito (pendiente). Las tareas 1–3 están marcadas como completadas; las restantes son solo trabajo de la web.

## Tasks

- [x] 1. Follow y unfollow
  - `PUT|DELETE /api/users/:username/follow` idempotentes con contadores; tests incluida concurrencia.
  - _Requisitos: 1.1–1.5_

- [x] 2. Like y unlike
  - `PUT|DELETE /api/tweets/:id/like` idempotentes con contador; tests incluida concurrencia.
  - _Requisitos: 2.1–2.4_

- [x] 3. Listas de seguidores y seguidos
  - Endpoints paginados con `followedByMe`; tests.
  - _Requisitos: 3.1, 3.2_

- [x] 4. Botones optimistas
  - _Requisitos: 4.1–4.3, 4.5_
  - [x] 4.1 Mutaciones de social en el front
    - `features/social/social-api.ts` (o equivalente sobre `openapi-fetch`) con `putFollow` / `deleteFollow`; extender `useTweetMutations.ts` (o crear `features/tweets/like-mutations.ts`) con `putLike` / `deleteLike`. Usar los tipos generados del contrato.
    - _Requisitos: 4.1, 4.2, 4.5_
  - [x] 4.2 `LikeButton` con actualización optimista
    - Corazón con estado accesible (`aria-pressed`) y `data-testid="like-button"`, contador aparte con `data-testid="like-count"`. `useMutation` con `onMutate` (actualiza las entradas del tweet en el caché del timeline y del perfil), `onError` (rollback + toast en inglés) y `onSettled` (invalidate). Integrarlo en `TweetItem.tsx` (y en el detalle de tweet si existe).
    - _Requisitos: 4.2, 4.3_
  - [x] 4.3 `FollowButton` con actualización optimista
    - Botón "Follow" / "Following" con `data-testid="follow-button"`; `onMutate` ajusta `followedByMe` y `followerCount` en el caché del perfil y en las listas de seguidores/seguidos; rollback con toast ante error. Ocultarse cuando el perfil es del usuario logueado; deshabilitarse mientras `isPending` para ignorar toques repetidos.
    - _Requisitos: 4.1, 4.3_
  - [x] 4.4 Timeline refleja nuevos seguidos
    - Tras un follow exitoso, invalidar las queries del timeline para que los posts del seguido aparezcan en la próxima carga.
    - _Requisitos: 4.5_
  - [x] 4.5 Tests de integración del front
    - Vitest + Testing Library + MSW: follow optimista con éxito; follow con error 500 hace rollback y muestra el aviso; like optimista en `TweetItem` actualiza estado y contador. Assert sobre `follow-button`, `like-button` y `like-count`.
    - _Requisitos: 4.1–4.3_

- [x] 5. Páginas de seguidores y seguidos
  - _Requisitos: 4.4_
  - [x] 5.1 Fila de usuario reutilizable
    - `UserRow` (Avatar placeholder + displayName + @username) con `data-testid="user-row"` en `features/social/` o `components/molecules/`; el nombre enlaza al perfil.
    - _Requisitos: 4.4_
  - [x] 5.2 Enlaces desde el perfil
    - Contadores de seguidores y seguidos como enlaces con `data-testid="followers-link"` / `following-link"` hacia `/:username/followers` y `/:username/following`. Si la página de perfil aún no existe (spec 04), dejar el componente listo y el enlace cubierto por su test.
    - _Requisitos: 4.4_
  - [x] 5.3 Páginas con scroll infinito
    - `app/(app)/[username]/followers/page.tsx` y `app/(app)/[username]/following/page.tsx`: Server Component carga la primera página, cliente con scroll infinito virtualizado por cursor; estado vacío en inglés y estados de carga/error. `data-testid="user-row"` en cada ítem.
    - _Requisitos: 4.4_

## Notes

- La página de perfil `/:username` se construye en la spec 04; `FollowButton`, los enlaces de contadores y las rutas de listas creados aquí deben integrarse ahí cuando llegue esa spec.
- Textos de UI en inglés ("Follow", "Following", "Like", "Unlike"); tests y commits en español con scope `feat(social)` / `test(social)` / `feat(tweets)`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2", "3"] },
    { "id": 1, "tasks": ["4.1"] },
    { "id": 2, "tasks": ["4.2", "4.3"] },
    { "id": 3, "tasks": ["4.4", "5.1"] },
    { "id": 4, "tasks": ["4.5", "5.2", "5.3"] }
  ]
}
```
