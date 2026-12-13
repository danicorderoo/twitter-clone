# Pulse

**Pulse** es un clon funcional de Twitter/X: registro y login propios, posts con imagen opcional, home con dos pestañas ("For you", con posts de toda Pulse ordenados por likes y antigüedad, y "Following", el timeline cronológico) con scroll infinito, posts virales del día, follows, likes, respuestas en hilo con página de cada post, notificaciones de likes, respuestas y follows, posts nuevos en vivo (SSE), perfiles editables con foto, búsqueda de usuarios, sugerencias de cuentas para seguir y diseño mobile-first. Se usa también con teclado y lector de pantalla, y se puede instalar como app.
Monorepo con **Next.js** (web), **NestJS** (API) y **PostgreSQL**. Responde al enunciado del challenge técnico de The Flock, que está (en inglés) en [docs/challenge.md](docs/challenge.md).

**Demo pública:** https://pulse-7ik4.onrender.com (cuenta demo en [Credenciales de ejemplo](#credenciales-de-ejemplo)). Corre en el plan gratuito de Render: si nadie la usó en los últimos 15 minutos, la primera carga tarda cerca de un minuto. Cómo está desplegada: [Despliegue en Render](#despliegue-en-render).

## Runbook

Los pasos están pensados para copiarse en orden en una máquina limpia. Al terminar, la app queda funcionando y con contenido de ejemplo, sin pasos manuales extra.

### Prerrequisitos

| Herramienta | Versión                                                                    | Notas                                                                             |
| ----------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Node.js     | **22.x** o **24.x** (probado con 22 en CI y 24.22.3 en local)              | `engines: >=22`                                                                   |
| pnpm        | **12.29.0** (fijado en `packageManager`)                                   | Con Corepack no hace falta instalarlo: `corepack enable` usa la versión del repo. |
| Docker      | Docker Desktop 4.x o Docker Engine 27+ con Compose v2 (probado con 29.5.2) | Postgres en desarrollo; opcionalmente, el stack completo.                         |
| Git         | 2.40+                                                                      |                                                                                   |

Los puertos **3000** (web), **3001** (API) y **5433** (Postgres) tienen que estar libres. Si el 5433 está ocupado, cambiá `DB_PORT` y las dos URLs de la base en `.env`.

### Instalación

```bash
git clone https://github.com/danicorderoo/twitter-clone.git
cd twitter-clone
corepack enable              # usa el pnpm fijado por el repo
pnpm install
cp .env.example .env         # Windows (PowerShell): Copy-Item .env.example .env
pnpm db:setup                # Postgres en Docker + build de @tc/shared + Prisma + migraciones + seed
```

`pnpm db:setup` deja dos bases: `twitter` (desarrollo, con el seed cargado) y `twitter_test` (tests).

### Desarrollo

```bash
pnpm dev                     # web en http://localhost:3000 · API en http://localhost:3001/api
```

- Abrí http://localhost:3000 e iniciá sesión con una de las [credenciales de ejemplo](#credenciales-de-ejemplo).
- Swagger (contrato de la API): http://localhost:3001/api/docs
- Salud de la API y la base: http://localhost:3001/api/health

### Seed

```bash
pnpm db:seed                 # borra y recrea los datos de ejemplo
```

Es determinístico (faker con semilla fija): 16 cuentas (las dos demo + 14 generadas), 235 posts de los últimos 30 días, 60 respuestas (conversaciones de hasta 3 niveles), 80 follows y 1266 likes, con todos los contadores consistentes, y las notificaciones de todo eso (la demo arranca con 5 sin leer). Correrlo de nuevo deja los mismos datos; solo las fechas se calculan desde el momento en que se corre. La cuenta demo sigue a las 6 cuentas más activas, así su timeline arranca con contenido. Los likes se reparten entre la publicación de cada post y el momento del seed, así que justo después hay posts con likes de las últimas 24 horas y "Trending on Pulse" no arranca vacío (con los días, el recuadro se vacía hasta que haya likes nuevos o se corra el seed otra vez).

### Tests

```bash
pnpm test                    # shared + arranque del contenedor y Blueprint de Render + API (unitarios e integración contra twitter_test, con cobertura ≥ 85 %) + web
pnpm --filter web exec playwright install chromium   # solo la primera vez: navegador de Playwright
pnpm test:e2e                # E2E con Playwright, en viewport mobile (Pixel 7) y desktop (1280 px)
```

- `pnpm test` necesita Postgres levantado (`pnpm db:up`). Los tests de integración truncan `twitter_test` entre tests; nunca tocan la base de desarrollo.
- `pnpm test:e2e` levanta la API compilada y el build de producción de la web (o reusa las que ya corren con `pnpm dev`) contra la base de **desarrollo**: cada corrida registra usuarios nuevos con nombre único. No lo corras dos veces a la vez: las dos corridas reconstruyen las mismas carpetas y usan los mismos puertos.
- **Máquinas con poca RAM** (unos 2 GB libres o menos): si la suite de la web o la E2E se corta porque un proceso de Node se queda sin memoria (no es un test que falla), corrélas con menos procesos en paralelo: `pnpm --filter web test --maxWorkers=2` y `pnpm test:e2e --workers=1`. Tardan más, pero pasan completas.
- **Resultado actual**: API con 388 tests (unitarios + integración contra Postgres) y cobertura de **99.66 % de statements, 97.97 % de branches, 100 % de funciones y 100 % de líneas**; web con 246 tests de integración (Vitest + Testing Library + MSW); `@tc/shared` con 9; 12 del contenedor de Render (`pnpm test:docker`: su arranque y el Blueprint contra el repo); y 25 E2E de Playwright (41 ejecuciones entre mobile y desktop; algunos son de un solo viewport): auth, rutas protegidas, proxy de la API, posts, imágenes, foto de perfil, grafo social (buscar, seguir, like que persiste, lista de seguidores, dejar de seguir), pestañas de la home, posts nuevos en vivo con dos sesiones, página de un post con su conversación, responder y borrar respuestas, notificaciones en vivo con su página, posts virales, navegación responsive con skip link, atajos de teclado, el manifest de la PWA y que el layout no salte (columna estable al aparecer la barra de scroll, modal "New post" y formulario de acceso centrados).
- Calidad: `pnpm typecheck && pnpm lint`. La CI (GitHub Actions) corre en cada PR typecheck, lint, todos los tests, el build de producción de la API y la web y, en un job paralelo con su propio Postgres, los E2E de Playwright.

### Variables de entorno

Todas están en [`.env.example`](.env.example), con descripción y valores que funcionan tal cual con Docker Compose. Hay un único `.env` en la raíz.

| Variable            | Descripción                                                                 | Ejemplo                                                    |
| ------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `DB_PORT`           | Puerto del host donde Docker publica Postgres                               | `5433`                                                     |
| `DATABASE_URL`      | Base de desarrollo (API y seed)                                             | `postgresql://twitter:twitter@localhost:5433/twitter`      |
| `DATABASE_URL_TEST` | Base de tests de integración (se vacía entre tests)                         | `postgresql://twitter:twitter@localhost:5433/twitter_test` |
| `API_PORT`          | Puerto de la API                                                            | `3001`                                                     |
| `API_HOST`          | Opcional: interfaz donde escucha la API (sin valor, todas)                  | `127.0.0.1`                                                |
| `SESSION_TTL_DAYS`  | Duración de la sesión en días                                               | `7`                                                        |
| `COOKIE_SECURE`     | Marca la cookie de sesión como `Secure` (solo detrás de HTTPS)              | `false`                                                    |
| `UPLOADS_DIR`       | Carpeta de las imágenes de los posts (relativa a `apps/api`)                | `./uploads`                                                |
| `STORAGE_DRIVER`    | Dónde se guardan las imágenes: `disk` (`UPLOADS_DIR`) o `db` (Postgres)     | `disk`                                                     |
| `TRUST_PROXY`       | De dónde se acepta `X-Forwarded-For` para la IP real (rate limit del login) | `loopback`                                                 |
| `API_URL`           | URL de la API a la que Next reenvía `/api/*`                                | `http://localhost:3001`                                    |

### Credenciales de ejemplo

| Cuenta               | Email                   | Contraseña    |
| -------------------- | ----------------------- | ------------- |
| Demo                 | `demo@pulse.test`       | `Demo12345`   |
| Ana                  | `ana@pulse.test`        | `Ana12345`    |
| Resto de las cuentas | `<username>@pulse.test` | `Password123` |

Son datos de ejemplo, solo para desarrollo local.

### Atajos de teclado

En cualquier pantalla con sesión (`?` muestra esta misma lista):

| Tecla     | Acción                                                                                       |
| --------- | -------------------------------------------------------------------------------------------- |
| `j` / `k` | Post siguiente / anterior ("For you", "Following" y perfil, también los que aún no cargaron) |
| `l`       | Like o unlike del post enfocado                                                              |
| `r`       | Responder al post enfocado                                                                   |
| `n`       | Nuevo post                                                                                   |
| `/`       | Búsqueda (la de la columna derecha en desktop; `/search` en mobile)                          |
| `?`       | Ayuda de atajos (se cierra con `Escape`)                                                     |

No se disparan mientras se escribe en un campo, con un diálogo abierto ni con `Ctrl`, `Meta` o `Alt`. Con el teclado, el primer `Tab` muestra el link **Skip to content**.

### Docker

En desarrollo, `docker compose up -d db --wait` (lo que hace `pnpm db:up`) levanta solo Postgres 17. `pnpm db:down` lo detiene; los datos quedan en el volumen `db_data`. La API y la web corren con Node (`pnpm dev`): es el camino principal, con recarga en caliente.

**Alternativa: todo en contenedores.** Con Docker como único requisito (sin Node ni pnpm en la máquina):

```bash
git clone https://github.com/danicorderoo/twitter-clone.git && cd twitter-clone
cp .env.example .env                              # Windows: copy .env.example .env
docker compose up --build -d --wait               # db + api + web; la primera vez tarda unos minutos
docker compose run --rm api pnpm db:seed          # datos de ejemplo (opcional, mismas credenciales)
```

La app queda en **http://localhost:3000** (Swagger en `/api/docs`). Cómo está armado:

- `docker/api.Dockerfile` y `docker/web.Dockerfile`: builds multi-stage con el repo como contexto. `pnpm fetch` descarga los paquetes solo con el lockfile (esa capa se reutiliza mientras no cambien las dependencias), `pnpm install --offline` instala sin red y `pnpm deploy --prod` deja en la imagen final solo las dependencias de producción. Corren con el usuario `node`, no root.
- La API aplica las migraciones pendientes al arrancar (`prisma migrate deploy`) y no publica puerto: el navegador entra por la web, que reenvía `/api/*` al servicio `api` por la red interna. Por eso el compose pone `TRUST_PROXY=uniquelocal`: el rate limit del login sigue contando por la IP real del cliente.
- La web espera a que la API responda `/api/health`; la API espera a que Postgres esté listo.
- Las imágenes de los posts viven en el volumen `uploads` y sobreviven a recrear los contenedores.
- `docker compose down` detiene todo; `docker compose down -v` borra también la base y las imágenes.

Usa el mismo Postgres (y el puerto 5433) que el modo desarrollo: no corras los dos modos a la vez. `WEB_PORT` cambia el puerto de la web (`WEB_PORT=3100 docker compose up --build`).

### Despliegue en Render

La demo pública (https://pulse-7ik4.onrender.com) sale del Blueprint [`render.yaml`](render.yaml): una base Postgres 17 y un web service Docker, los dos en el plan gratuito. Para desplegar una copia propia:

1. Crear una cuenta en [Render](https://render.com) y darle acceso al repo en GitHub.
2. En el panel: **New → Blueprint**, elegir el repo y la rama (`main`), y **Apply**. No hay variables que cargar a mano: `DATABASE_URL` sale de la base del Blueprint y el resto está en `render.yaml`.
3. Esperar a que el servicio `pulse` quede **Live** (el primer build tarda unos minutos). Al arrancar aplica las migraciones y, como la base está vacía, carga el seed: las [credenciales de ejemplo](#credenciales-de-ejemplo) ya funcionan.

Después, cada push a `main` redeploya solo si la CI pasó (`autoDeployTrigger: checksPass`). Cómo está armado ([spec 10](.kiro/specs/10-despliegue-render/design.md)):

- **Un solo contenedor** ([`docker/render.Dockerfile`](docker/render.Dockerfile)) con la API y la web. Next escucha en `0.0.0.0:$PORT` y reenvía `/api/*` a la API, que escucha solo en `127.0.0.1` (`API_HOST`). En el plan gratuito un servicio no recibe tráfico de la red privada, así que separarlos obligaría a que la web llame a la API por su URL pública; además serían dos arranques en frío seguidos.
- **Arranque** ([`docker/render-start.mjs`](docker/render-start.mjs)): migraciones, seed solo si la base no tiene usuarios (nunca borra los datos de una base en uso) y después API y web. Si un proceso se cae, detiene el otro y sale con error para que Render reinicie el contenedor; `SIGTERM` (deploys) llega a los dos.
- **Imágenes en Postgres** (`STORAGE_DRIVER=db`, tabla `stored_files`): el plan gratuito no tiene disco persistente y el sistema de archivos se pierde en cada deploy. Mismo `StorageService` que el disco local, con los mismos tests para los dos.
- **Detrás del balanceador**: Render sirve por HTTPS (`COOKIE_SECURE=true`) y `TRUST_PROXY=loopback,uniquelocal` hace que el rate limit del login cuente por la IP real del cliente.
- **Verificado en producción**: la cuenta demo ve contenido, una imagen sigue después de un redeploy y el rate limit bloquea por IP (desde otra red se puede entrar igual).

El mismo contenedor se prueba en local:

```bash
docker build -f docker/render.Dockerfile -t pulse-render .
docker run --rm -p 3100:10000 -e DATABASE_URL=postgresql://twitter:twitter@host.docker.internal:5433/<base> -e STORAGE_DRIVER=db pulse-render
E2E_BASE_URL=http://localhost:3100 pnpm test:e2e   # la suite E2E contra el contenedor
```

Usá una base nueva en `<base>` si querés ver el seed inicial; con la de desarrollo, que ya tiene usuarios, lo omite.

## Decisiones técnicas

### Stack

| Capa          | Elección                                                         | Por qué                                                                                     |
| ------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Web           | Next.js 16 (App Router, `cacheComponents`), React 19, Tailwind 4 | Server Components para la primera carga (perfil, listas), prerender parcial y mobile-first  |
| Estado        | TanStack Query + TanStack Virtual                                | Caché, UI optimista con rollback y scroll infinito virtualizado                             |
| API           | NestJS + Prisma 7                                                | Módulos, guards, validación y Swagger integrados; migraciones versionadas y tipos generados |
| Base de datos | PostgreSQL 17                                                    | Constraints únicos para la idempotencia, transacciones y `pg_trgm`/`unaccent` para búsqueda |
| Contrato      | Swagger → `docs/openapi.json` → `openapi-typescript`             | Un solo origen de verdad: el front usa los tipos generados de la API                        |
| Compartido    | `packages/shared` (`@tc/shared`)                                 | Límites del dominio y esquemas zod usados por API y web                                     |

La web llama a `/api/*` y Next lo reenvía a la API (`rewrites`): mismo origen, sin CORS y con cookies simples.

### Timeline

- **Fan-out on read**: el timeline es una consulta sobre los posts propios y de las cuentas seguidas, ordenada por `(created_at DESC, id DESC)` con índice compuesto. Escribir un post es una sola fila; leer el timeline es una consulta indexada.
- **Paginación por cursor** `(createdAt, id)` en base64url, pidiendo `pageSize + 1` para saber si hay más. Nunca offset: no se duplican ni se saltean posts cuando llegan nuevos mientras se scrollea.
- En la web, scroll infinito virtualizado y publicación optimista (el post aparece al instante y se revierte con aviso si la API falla).

### "For you" (feed por relevancia)

- `GET /api/feed/for-you`: posts de los **últimos 7 días de cualquier cuenta** (incluidas la propia y las seguidas), ordenados por `(likes + 1) / (horas + 2)^1.5` y luego por id. Es la fórmula clásica de "gravedad": un like vale más cuanto más nuevo es el post, y el +2 evita que un post de segundos le gane a todo.
- El puntaje se **calcula en Postgres en cada pedido**, sobre el contador desnormalizado `like_count` y con el índice de `created_at` para la ventana. No hay tabla de puntajes que mantener.
- **Cursor estable**: el puntaje depende del momento en que se calcula, así que el cursor guarda `[asOf, score, id]` (base64url) y las páginas siguientes calculan contra el `asOf` de la primera. El orden no se mueve mientras se scrollea y lo publicado después no se mete en el medio; aparece en la próxima carga. Inválido → 400 `INVALID_CURSOR`.
- En la web, `/home` tiene dos pestañas (`role="tablist"` con flechas, Inicio y Fin): **For you** (la inicial) y **Following** (el timeline). La elegida se recuerda en `localStorage` y solo se monta su feed; las dos son el mismo componente (`TweetFeed`) con distinta consulta, y un post que llega en dos páginas se muestra una sola vez.
- **Coherencia**: publicar, borrar o dar like actualiza al instante las dos pestañas y el recuadro de virales, con rollback si la API falla. Después se recarga "Following" (cronológico), pero no "For you": recargarla la reordenaría por puntaje bajo el cursor y el post recién publicado podría saltar fuera de la vista.

### Posts virales ("Trending on Pulse")

- `GET /api/tweets/trending?limit=` (3 por defecto, máximo 10): posts con likes en las **últimas 24 horas**, por cantidad de esos likes, luego likes totales y luego el más nuevo. Cada uno trae `recentLikes`. Un índice en `likes(created_at)` acota la ventana.
- Top N corto sin cursor, como las sugerencias. En la web es un recuadro entre la búsqueda y "Who to follow" (desde `lg`), con su propia consulta; en mobile se ve en `/search` mientras no se escribió nada. Cada post lleva al perfil del autor.

### Grafo social

- Follows y likes son tablas con **clave primaria compuesta** (`follower_id, following_id` / `user_id, tweet_id`): la base garantiza que no haya duplicados.
- **Contadores desnormalizados** (`follower_count`, `following_count`, `tweet_count`, `like_count`) que se actualizan en la **misma transacción** que crea o borra la relación, y solo si la relación cambió de verdad. Por eso `PUT`/`DELETE` son idempotentes: repetirlos (doble click, reintentos) no corre los contadores.
- Carreras cubiertas por tests: follow/unfollow y like/unlike en paralelo dejan contadores consistentes; dar like a un post que se borra en el mismo instante responde 404, no 500.
- En la web, follow y like son optimistas con rollback, y los botones ignoran clicks mientras hay una request en curso.

### Autenticación

Propia, sin proveedores externos:

- Contraseñas con **argon2id** (`@node-rs/argon2`).
- **Sesiones opacas en Postgres**: token aleatorio de 32 bytes en una cookie `sid` `httpOnly` y `SameSite=Lax`; en la base solo se guarda su hash SHA-256 con la fecha de vencimiento. Logout borra la fila: la sesión deja de valer al instante.
- Un guard global protege todo salvo lo marcado como público. El login tiene rate limit (5 intentos por minuto por IP) y responde el mismo error para email o contraseña incorrectos.
- La web redirige a `/login` sin cookie; la validez real la decide la API (401 → login).

### Posts nuevos en vivo (SSE)

- **Server-Sent Events y no WebSockets**: los avisos van en un solo sentido (servidor → navegador), SSE es HTTP común (pasa por el proxy de Next, Render y Cloudflare sin configuración), lleva la cookie de sesión como cualquier request y el navegador reconecta solo.
- **Un stream por sesión** (`GET /api/events`), no uno por pantalla: hoy lleva el evento `post` y está pensado para sumar otros (p. ej. notificaciones) sin abrir más conexiones.
- **A quién le llega**: al publicar, la API busca con **una sola consulta** cuáles de los usuarios conectados siguen al autor y les manda `{ id, authorId }`; si no hay nadie conectado, no consulta. El aviso sale después de confirmar la transacción y sin esperar: si falla, el post se crea igual.
- **Latido cada 25 s**: los proxies cortan conexiones inactivas.
- **En la web**: el número de posts nuevos son los ids recibidos que todavía no están en el timeline cacheado, así baja solo cuando el timeline se recarga por cualquier motivo. "Show N posts" en "Following"; desde "For you", la cuenta en la pestaña. "For you" no recibe avisos: ordena por relevancia y un post nuevo no tiene un lugar fijo arriba.

### Respuestas en hilo

- **Las respuestas son posts** (`tweets.reply_to_id`), no una tabla aparte: heredan el límite de 280 caracteres, la imagen, los likes, el borrado y el formato de respuesta, y ningún endpoint une dos tablas. Se puede responder a una respuesta: forman un árbol.
- **Contador en la misma transacción**: crear una respuesta suma `reply_count` del padre con un `UPDATE` que además toma el lock de su fila (si el padre se borró en paralelo, la respuesta falla con 404 y no queda colgando). Borrar una respuesta lo resta.
- **Borrado en cascada**: borrar un post se lleva su conversación entera. Un solo `DELETE` con CTE recursivo devuelve las filas borradas, y con eso se resta el `tweetCount` de cada autora (no solo de quien borra) y se borran las imágenes de todos los niveles.
- **Los feeds muestran solo posts raíz**: "Following", "For you", el perfil, "Trending on Pulse" y el aviso en vivo dejan afuera las respuestas; se leen en la página del post (`/:username/status/:id`). El contador de posts del perfil sí las cuenta.
- **Leer una conversación**: `GET /api/tweets/:id` trae el post y hasta 20 ancestros (CTE recursivo que sube por `reply_to_id`); `GET /api/tweets/:id/replies` pagina las respuestas directas de la más vieja a la más nueva, con el mismo cursor `(createdAt, id)` en orden ascendente.
- **En la web**: un solo modal de publicar (`ComposeProvider`) sirve para un post nuevo y para responder; el contador del padre sube al instante en todas las cachés y vuelve si la API falla. Tocar una tarjeta (fuera de sus botones) o `Enter` abre el post; la hora es un link real a su página.

### Notificaciones

- **Tabla propia** (`notifications`: tipo, destinataria, actora y post opcional), no calculadas al leer: así la lista pagina por cursor `(createdAt, id)` sobre un índice por destinataria, sin unir likes, follows y respuestas en cada página.
- **Leída por fecha**: cada cuenta guarda `notifications_read_at`; no leídas son las posteriores. Marcar todas es un `UPDATE` de una fila y el contador, un `COUNT` acotado por el mismo índice.
- **En la misma transacción** que el like, la respuesta o el follow, con la unicidad en la base: un índice único `(tipo, actora, destinataria, post)` con `NULLS NOT DISTINCT` (Postgres 15+; sin él, dos follows con post nulo no chocarían). Repetir un like o un follow, que son idempotentes, no crea otra; lo propio no se notifica.
- **Lo que se deshace se borra**: unlike y unfollow borran su notificación; borrar un post o una respuesta, por cascada de la FK. No quedan avisos de cosas que ya no existen.
- **En vivo** por el mismo stream SSE de los posts nuevos: después de confirmar, la destinataria recibe un evento `notification` sin datos y la web vuelve a pedir el contador (y la lista, si está abierta). Un solo formato que mantener.
- **Migración con lo existente**: genera las notificaciones de los likes, respuestas y follows que ya había, todas leídas, así nadie entra con cientos sin leer.

### Imágenes en posts

- Un post puede llevar una imagen (JPEG, PNG, GIF o WebP, hasta 5 MB) y en ese caso el texto es opcional. Viaja como `multipart/form-data` al mismo `POST /api/tweets`; sin imagen sigue siendo JSON.
- El tipo se decide por los **primeros bytes del archivo**, no por la extensión ni por el `Content-Type` del cliente: un `.png` que no es PNG se rechaza. El archivo se guarda con un nombre nuevo (`uuid.ext`) y se sirve desde `GET /api/media/:archivo` con caché inmutable y `nosniff`; el nombre se valida contra un patrón estricto, sin rutas relativas.
- Si la transacción del post falla, se borra la imagen recién guardada; al borrar un post se borra su archivo.
- El almacenamiento está detrás de una interfaz (`StorageService`) con dos implementaciones, elegidas por `STORAGE_DRIVER`: el disco (`disk`, por defecto: `UPLOADS_DIR`, un volumen en Docker) y Postgres (`db`, tabla `stored_files`, la que usa Render). Pasar a S3 o similar es otra implementación de esa clase, sin tocar el resto.
- En la web: vista previa local antes de publicar, validación de tipo y tamaño con los mismos límites de `@tc/shared` y el post optimista muestra la imagen local hasta que llega la real.

### Búsqueda

`ILIKE` sobre `username` y `display_name` sin distinguir mayúsculas ni acentos (`unaccent`), con los que empiezan por el término primero y paginación por cursor sobre los dos grupos. `%` y `_` del término se buscan como texto literal.

### Accesibilidad y pulido

- **Anuncios**: una sola región viva `role="status"` (`aria-live="polite"`) por pantalla anuncia lo que la API confirma ("Your post was sent.", "Post deleted.", "You followed @ana.") sin mover el foco. Se anuncia al confirmarse, no al hacer clic: con la UI optimista, anunciar antes podría decir algo que después se revierte. Los errores siguen siendo `role="alert"` donde ocurren.
- **Like accesible**: el botón se llama "Like post, 2 likes" / "Unlike post, 3 likes"; el número visible queda `aria-hidden` para no leerse dos veces.
- **Atajos**: un solo listener de `keydown` en el layout con sesión. Las listas y el compositor _registran_ su acción en un contexto en lugar de subir su estado: la lista visible ("For you", "Following" o el perfil) es la que recorren `j`/`k`, con `scrollToIndex` del virtualizador para llegar a posts todavía no montados. Las tarjetas tienen `tabIndex={-1}`: enfocables por programa, sin sumar paradas al `Tab`. Solo se cancela la acción del navegador en las teclas manejadas.
- **Notch y safe area**: `viewport-fit=cover` sin bloquear el zoom; la barra inferior y el botón flotante suman `env(safe-area-inset-bottom)` como tokens de Tailwind (`--spacing-bottom-nav-safe`), así el contenido no queda debajo del indicador de inicio.
- **Instalable**: `app/manifest.ts` (inicio en `/home`, `standalone`) e íconos de 192 y 512 px más uno _maskable_, generados desde la "p" del logotipo con `pnpm --filter web icons`. El manifest queda fuera del proxy de sesión: el navegador lo pide sin cookie.

### Sugerencias ("Who to follow")

- `GET /api/users/suggestions?limit=` (3 por defecto, máximo 10): cuentas que no son la propia ni están seguidas, de más a menos seguidores y luego por username. Una sola consulta que usa el contador desnormalizado, sin `COUNT`.
- **Sin cursor, a propósito**: es un top N corto que no se recorre, no un listado. La regla de cursor en lugar de offset aplica a las listas paginadas.
- En la web, el módulo tiene su propia query: carga, falla (con "Retry") o queda vacío sin afectar al resto de la pantalla. Solo existe desde `lg` y en mobile ni siquiera hace la request. Al seguir, la fila queda en "Following" hasta la próxima carga, para no moverse bajo el cursor.

### Usernames reservados

Los perfiles viven en `/:username`, así que un usuario llamado `search` o `home` taparía una ruta de la app. La lista (`RESERVED_USERNAMES` en `@tc/shared`) se valida en la API (400 `VALIDATION_ERROR`) y en el formulario de registro, sin distinguir mayúsculas.

## Trade-offs y limitaciones

- **Fan-out on read** escala bien hasta cuentas que siguen a miles de otras. Con millones de usuarios convendría fan-out on write (timeline materializado por usuario) con un híbrido para las cuentas con muchos seguidores.
- **Búsqueda**: hay índices trigram (`pg_trgm`) en `username` y `display_name`, pero la consulta aplica `unaccent(lower(...))` y no los aprovecha. Para el volumen del challenge alcanza; a escala haría falta un índice sobre esa expresión (con un `unaccent` inmutable) o un motor de búsqueda.
- **Contadores desnormalizados**: lecturas O(1) a cambio de escribir dos filas por relación. Si alguna vez se desincronizan, el seed muestra cómo recalcularlos con SQL.
- **Sesiones en la base**: una consulta por request (indexada por hash). A cambio, logout e invalidación son inmediatos, sin listas negras de JWT.
- **Navegación**: la sección activa se marca al hidratar, no en el HTML del servidor. Así la navegación se prerenderiza completa y no se reemplaza en cada carga.
- **Imágenes en disco local o en la base**: en local van a una carpeta; en Render, a Postgres (`STORAGE_DRIVER=db`), porque el plan gratuito no tiene disco persistente. Las dos opciones son simples y sin servicios externos, pero la base gratuita tiene 1 GB y guardar binarios ahí la agranda y no se sirve desde un CDN. A escala irían a un almacenamiento de objetos (S3, R2) detrás de la misma `StorageService`, idealmente con URLs firmadas y un CDN. No se redimensionan ni se les quitan los metadatos EXIF.
- **Avatares**: la foto de perfil se sube tal cual (hasta 5 MB, sin recorte ni redimensionado en el servidor; la web la recorta al cuadrado con CSS). Sin foto, un placeholder con iniciales y un color derivado del id.
- **Demo en el plan gratuito de Render**: se duerme tras 15 minutos sin tráfico (la siguiente carga tarda ~1 minuto) y la base gratuita vence a los 30 días de creada; un plan pago es cambiar `plan:` en `render.yaml`. Corre una sola instancia: el rate limit del login vive en memoria, así que con varias habría que moverlo a un almacenamiento compartido (Redis o la base).
- **Tiempo real en una sola instancia**: las conexiones SSE viven en la memoria de la API. Con varias instancias, el aviso tendría que pasar por un canal compartido (Redis pub/sub o `LISTEN/NOTIFY` de Postgres). Los eventos ocurridos mientras la conexión estaba cortada no se reenvían (el timeline se pone al día al recargar o al volver a la pestaña), y en el plan gratuito de Render la conexión se corta cuando la app se duerme.
- **"For you" sin personalización**: el ranking es el mismo para todos (likes y antigüedad), sin señales de a quién se sigue, intereses ni historial. Es una consulta simple y predecible; personalizar pediría guardar interacciones y, a escala, precalcular candidatos.
- **Puntaje calculado por pedido**: recorre los posts de 7 días en cada página. Alcanza para el volumen del challenge; a escala se precalcularía cada pocos minutos en una tabla o vista materializada.
- **"For you" puede saltearse un post entre páginas**: el puntaje usa el `like_count` actual, así que si un post gana likes mientras se scrollea puede subir por encima del cursor y no aparecer en esa recorrida. Lo que sí se garantiza es que nada aparezca dos veces (la web descarta ids repetidos).
- **Sin página de un post**: los posts virales llevan al perfil del autor, porque Pulse no tiene vista de detalle de un post.
- **Sin Service Worker**: Pulse se instala, pero no funciona offline. Todo lo que muestra es contenido con sesión que tiene que estar al día; cachearlo sin una estrategia de invalidación mostraría datos viejos o de otra sesión. Un Service Worker que solo cachee el shell y los assets sería el paso siguiente.
- **Atajos con la tecla mantenida**: `j` llega hasta el último post cargado y sigue cuando llega la página siguiente (que se pide al acercarse al final).
- **Respuestas**: borrar un post borra su conversación (no quedan respuestas huérfanas con "This post was deleted"); la página muestra como mucho los 20 ancestros más cercanos; no hay pestaña "Replies" en el perfil ni respuestas en los feeds.
- **Notificaciones**: una por acción, sin agrupar ("Ana and 3 others liked your post"); sin menciones (`@usuario` en el texto), sin push del navegador ni email y sin preferencias por tipo. El aviso en vivo tiene la misma limitación de una sola instancia que los posts nuevos.
- **Fuera de alcance**: reposts, citas, bookmarks y mensajes directos. El modelo los admitiría como tablas nuevas sobre usuarios y posts, con el mismo patrón de unicidad y contadores en transacción.

## Uso de herramientas de IA

El proyecto se hizo con **desarrollo guiado por specs** y asistentes de IA, con el proceso versionado en el repo:

- **Specs en [`.kiro/specs/`](.kiro/specs)**: por feature, `requirements.md` (requisitos EARS), `design.md` y `tasks.md`. Las reglas de producto, tecnología, estructura y marca están en [`.kiro/steering/`](.kiro/steering). Los requisitos con comportamiento visible tienen escenarios Gherkin en [`docs/scenarios.feature`](docs/scenarios.feature).
- **Kiro** se usó para redactar specs e implementar parte de las features (grafo social, perfiles y búsqueda).
- **Claude Code** se usó para implementar, revisar y corregir, guiado por [`CLAUDE.md`](CLAUDE.md) y por skills propias en [`.claude/skills/`](.claude/skills) (`implementar-tarea`, `modulo-nest`, `test-integracion`, `frontend-atomico`, `diseno-ui`, `ui-responsive`, `contrato-api`, `pre-entrega`…).
- **Hooks** en [`.claude/hooks/`](.claude/hooks): formatean al editar, bloquean comandos destructivos, la lectura de `.env` y los commits directos a `main`, y corren el typecheck al terminar.
- **Proceso**: una rama por spec, un commit por tarea (código + tests) y merge a `main` por PR con merge commit, con CI obligatoria. Cada feature se validó con tests (cobertura de la API ≥ 85 %) y probándola en el navegador; esas revisiones encontraron y corrigieron bugs reales, por ejemplo un 500 en like contra borrado, botones optimistas congelados y el build de producción roto.

El criterio de aceptación de cada cambio son los tests y la revisión humana, no la herramienta que lo escribió.

## Estructura

```
apps/
  api/        NestJS + Prisma (src/<módulo>, test/*.e2e-spec.ts, prisma/)
  web/        Next.js (src/app rutas, src/components atómicos, src/features, e2e/)
packages/
  shared/     @tc/shared: límites y esquemas zod
docs/         openapi.json, scenarios.feature, catálogo de componentes
.kiro/        specs y steering
.claude/      skills y hooks
```

Detalle en [`.kiro/steering/structure.md`](.kiro/steering/structure.md).
