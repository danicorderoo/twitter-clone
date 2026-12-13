# Tareas — 06 Bonus

- [x] 1. Imágenes: API
  - Migración `tweet_image`, `StorageService`, multipart con validación por magic bytes, borrado de archivo, `GET /api/media/:file`; tests de integración (válida, grande, tipo falso, traversal, borrado).
  - _Requisitos: 2.1–2.5_

- [x] 2. Imágenes: web
  - Adjuntar, vista previa, quitar y mostrar en `TweetCard`; test de integración del front.
  - _Requisitos: 2.6_

- [x] 3. Docker del stack completo
  - Dockerfiles multi-stage y servicios `api` y `web` en `docker-compose.yml`; probar `docker compose up --build` desde un clon limpio; documentar en el README.
  - _Requisitos: 1.1, 1.2_

- [ ] 4. (Opcional) Eventos en vivo: API
  - Módulo `events` (`EventsService`, `GET /api/events` con latido), aviso desde `TweetsService.create` después de la transacción, Swagger y contrato. Unitarios e integración por HTTP real.
  - _Requisitos: 3.1, 3.2, 3.6_

- [ ] 5. (Opcional) Posts nuevos en vivo: web
  - `LiveEventsProvider`, `NewPostsButton`, contador en la pestaña "Following", anuncio para lectores de pantalla. Tests con `EventSource` falso; E2E con dos navegadores; probado en el navegador a través del proxy de Next.
  - _Requisitos: 3.3–3.6_

- [ ] 6. (Opcional) Documentación del tiempo real
  - README (decisión, límites, conteos), catálogo de componentes y escenarios Gherkin.
  - _Requisitos: 3.1–3.6_
