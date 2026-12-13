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

- [ ] 4. (Opcional) SSE de tweets nuevos
  - Solo si quedan al menos 3 horas antes de la entrega.
  - _Requisitos: 3.1_
