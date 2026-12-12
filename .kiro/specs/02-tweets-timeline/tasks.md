# Tareas — 02 Tweets y timeline

- [x] 1. Modelo de dominio, cursor y conteo de caracteres
  - Migración `domain_model` con `Tweet`, `Follow` y `Like` (skill `cambio-de-esquema`) y sus factories; `common/cursor.ts` y `countChars` en `@tc/shared`, con tests unitarios.
  - _Requisitos: 1.3, 3.4, 3.6_

- [x] 2. Crear y borrar tweets
  - `POST /api/tweets`, `DELETE /api/tweets/:id` con contadores en transacción; tests de integración.
  - _Requisitos: 1.1, 1.2, 2.1–2.3_

- [x] 3. Timeline
  - `GET /api/timeline` con keyset pagination y `likedByMe`; `GET /api/users/:username/tweets` (requisito 1.4 de `04`); tests de orden, inclusión y paginación sin duplicados.
  - _Requisitos: 3.1–3.6_

- [ ] 4. Compositor y tarjeta de tweet
  - `TweetComposer` (optimista) y `TweetCard`; test de integración del front (crear tweet).
  - _Requisitos: 4.2, 4.3, 4.4_

- [ ] 5. Home con scroll infinito
  - `/home` con `Timeline` virtualizado y estado vacío.
  - _Requisitos: 4.1, 4.5_
