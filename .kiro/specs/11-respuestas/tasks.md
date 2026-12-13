# Tareas — 11 Respuestas en hilo

Rama `spec/11-respuestas`, un commit por tarea (código + tests + esta lista marcada). **Antes de la tarea 2, mergear `main` con la spec 06 (PR #24)**: el aviso en vivo tiene que dejar afuera las respuestas.

- [x] 1. Esquema y seed
  - `replyToId` (cascada), `replyCount` e índice `(replyToId, createdAt, id)`; migración `tweet_replies`. Respuestas en el seed (dos y tres niveles) con sus contadores; `seed.e2e-spec.ts` al día.
  - _Requisitos: 7.1_

- [x] 2. Responder y borrar: API
  - `replyToId` en `CreateTweetDto` (Swagger); incremento/decremento del padre en la transacción; 404 con rollback; imágenes de todo el hilo al borrar (CTE recursivo); aviso en vivo solo de posts raíz; `replyCount` y `replyTo` en `TweetResponse`; feeds sin respuestas. Contrato regenerado. Tests unitarios e integración.
  - _Requisitos: 1.1–1.5, 2.1–2.2, 4.1–4.3_

- [x] 3. Leer una conversación: API
  - `GET /api/tweets/:id` (post + hasta 20 ancestros) y `GET /api/tweets/:id/replies` (cursor ascendente). Swagger y contrato. Tests de integración.
  - _Requisitos: 3.1–3.3_

- [x] 4. Página del post: web
  - Ruta `/[username]/status/[id]`, `PostThread`, `PostDetail`, línea entre ancestros, respuestas con `TweetFeed`, 404, URL canónica, abrir un post desde la tarjeta (click y `Enter`) y desde la fecha, "Replying to @…", virales → página del post, volver al borrar el destacado. Tests de integración; E2E de abrir un post.
  - _Requisitos: 5.1–5.6_

- [x] 5. Responder: web
  - `ReplyButton`, modal en modo respuesta, compositor de la página, contadores coherentes en todas las cachés al responder y al borrar, atajo `r` (y en la ayuda). Tests de integración; E2E de responder y borrar en mobile y desktop.
  - _Requisitos: 6.1–6.5_

- [ ] 6. Documentación
  - README: decisión (respuestas como posts, cascada, feeds sin respuestas, tope de 20 ancestros), trade-offs, conteos de tests y del seed. Catálogo de componentes. Escenarios Gherkin `@11-*`.
  - _Requisitos: todos_
