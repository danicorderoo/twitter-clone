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

## SSE (opcional)

- `@Sse('timeline/stream')` con un `Subject` en memoria por instancia; al crear un tweet se emite `{ authorId }` a los seguidores conectados. Limitación documentada: con varias instancias haría falta Redis pub/sub.
