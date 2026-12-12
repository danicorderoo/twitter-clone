# Tareas — 03 Grafo social

- [ ] 1. Follow y unfollow
  - `PUT|DELETE /api/users/:username/follow` idempotentes con contadores; tests incluida concurrencia.
  - _Requisitos: 1.1–1.5_

- [ ] 2. Like y unlike
  - `PUT|DELETE /api/tweets/:id/like` idempotentes con contador; tests incluida concurrencia.
  - _Requisitos: 2.1–2.4_

- [ ] 3. Listas de seguidores y seguidos
  - Endpoints paginados con `followedByMe`; tests.
  - _Requisitos: 3.1, 3.2_

- [ ] 4. Botones optimistas
  - `FollowButton` y `LikeButton` con rollback; integrar `LikeButton` en `TweetCard`. Test de integración del front (follow).
  - _Requisitos: 4.1–4.3, 4.5_

- [ ] 5. Páginas de seguidores y seguidos
  - Rutas y lista con scroll infinito.
  - _Requisitos: 4.4_
