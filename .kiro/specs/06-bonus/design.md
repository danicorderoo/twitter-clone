# Diseño — 06 Bonus

## Docker

- `docker/api.Dockerfile` y `docker/web.Dockerfile` multi-stage con contexto en la raíz del monorepo (`pnpm fetch` + `pnpm install --offline --frozen-lockfile`, `pnpm --filter <app>... build`, `pnpm deploy --prod` para la imagen final).
- `docker-compose.yml`: `api` depende de `db` (`service_healthy`), comando `prisma migrate deploy && node dist/main`; `web` con `API_URL=http://api:3001`; volumen `uploads`.
- El Runbook mantiene el modo desarrollo (`pnpm dev` + `pnpm db:up`) como principal y documenta Docker como alternativa de un comando.

## Imágenes

- `StorageService` (interfaz) con implementación `LocalDiskStorage` en `UPLOADS_DIR`; nombre de archivo `uuid.ext`. Una implementación S3 se documenta como trade-off.
- `POST /api/tweets` acepta `multipart/form-data` (`FileInterceptor('image')`) con límite de 5 MB; validación del tipo real por _magic bytes_ (JPEG `FF D8 FF`, PNG `89 50 4E 47`, GIF `47 49 46 38`, WebP `RIFF....WEBP`).
- `Tweet.imagePath` (migración `tweet_image`); la respuesta expone `imageUrl = /api/media/<file>`.
- `GET /api/media/:file` público con `Cache-Control: public, max-age=31536000, immutable`; nombre validado para evitar _path traversal_.
- Compositor: input de archivo oculto + botón, vista previa con `URL.createObjectURL`, botón quitar; envío con `FormData`.
- `data-testid`: `tweet-image-input`, `tweet-image-preview`, `tweet-image-remove`, `tweet-image`.

## Tiempo real (opcional)

Requisitos 3.1–3.6. Se generaliza respecto del plan original (`/api/timeline/stream`): un solo stream de eventos por sesión, `GET /api/events`, que hoy lleva posts nuevos y mañana puede llevar notificaciones sin abrir otra conexión.

**API** — módulo `events`:

- `EventsService`: `Map<userId, Set<Subject<MessageEvent>>>` en memoria (una entrada por pestaña conectada). `connect(userId)` devuelve un `Observable` que se registra al suscribirse y se borra al cerrar. `postCreated(authorId, postId)` busca con **una sola consulta** qué conectados siguen al autor (`follows` con `followingId = autor` y `followerId IN conectados`) y les emite `{ type: 'post', data: { id, authorId } }`. Sin conectados no consulta la base.
- `EventsController`: `@Sse('events')` protegido por la sesión (cookie `sid`, como cualquier endpoint). Mezcla el stream del usuario con un latido cada 25 s (evento `ping`) para que Render, Cloudflare y el proxy de Next no la corten por inactividad.
- `TweetsService.create` llama a `postCreated` **después** de confirmar la transacción y sin esperar: un error al avisar se registra en el log y no rompe la creación del post.
- Swagger documenta el endpoint (`text/event-stream`, eventos `post` y `ping`).

**Web**:

- `LiveEventsProvider` (en el layout de `(app)`): un solo `EventSource('/api/events')` por pestaña, que el navegador reconecta solo. Guarda los ids de posts nuevos (`Set`, sin repetidos).
- "Posts nuevos" = ids recibidos que **no están** en la caché del timeline (`TIMELINE_KEY`). Así no hace falta resetear nada: al recargar el timeline (con el botón, al volver a la pestaña o al publicar) los posts entran a la caché y el número baja solo.
- `NewPostsButton` arriba de "Following": "Show N posts"; al tocarlo, cancela e invalida `TIMELINE_KEY` (el mismo patrón que "For you") y hace scroll arriba. En la pestaña "Following" se ve el número cuando la activa es "For you". El anunciador existente (`LiveAnnouncer`) dice "N new posts".
- `data-testid`: `new-posts-button`, `tab-following-count`.

**Límites (README)**: una sola instancia (con varias haría falta Redis pub/sub o `LISTEN/NOTIFY` de Postgres); los eventos perdidos durante una desconexión no se reenvían; solo "Following" recibe avisos ("For you" ordena por relevancia y un post nuevo no tiene un lugar fijo arriba).

**Tests**: unitarios de `EventsService` (a quién le llega, sin consulta si no hay conectados, limpieza al cerrar); integración por HTTP real (401 sin sesión, un seguidor recibe el evento al publicar, quien no sigue no); web con un `EventSource` falso (botón, contador en la pestaña, sin repetidos, el número baja al recargar); E2E con dos navegadores (uno publica, el otro ve el botón y el post).
