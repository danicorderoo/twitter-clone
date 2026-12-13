# Diseño — 11 Respuestas en hilo

Cada sección referencia los requisitos que cubre. Todo componente nuevo pasa por `frontend-atomico` (buscar antes de crear, registrar en `docs/ui/catalogo-componentes.md`) y usa los tokens de `DESIGN.md`; nada copia la estética de X.

Depende de la spec 06 (PR #24, tiempo real): el aviso en vivo tiene que filtrar las respuestas (req. 4.2). **Antes de la tarea 2, mergear `main` con ese PR.**

## 1. Modelo (req. 1, 2, 7)

Las respuestas son filas de `tweets`, no una tabla aparte: comparten contenido, imagen, likes, borrado y formato de respuesta, y así ningún endpoint necesita unir dos tablas.

```prisma
model Tweet {
  // …lo de siempre
  replyToId  String?  @map("reply_to_id") @db.Uuid
  replyTo    Tweet?   @relation("Replies", fields: [replyToId], references: [id], onDelete: Cascade)
  replies    Tweet[]  @relation("Replies")
  replyCount Int      @default(0) @map("reply_count")

  // Respuestas de un post, de la más vieja a la más nueva.
  @@index([replyToId, createdAt, id])
}
```

- Migración con nombre `tweet_replies`. Las filas existentes quedan como posts raíz (`reply_to_id` null, `reply_count` 0).
- **Borrado en cascada** (req. 2.2): la base borra las respuestas a cualquier profundidad. La alternativa, dejar las respuestas huérfanas ("This post was deleted"), necesita un estado más en el modelo y en la UI; la cascada es coherente con que una conversación cuelga de su raíz. Va como trade-off al README.
- **Feeds** (req. 4.1): `replyToId: null` en el `where` del timeline, del perfil y de los virales, y `AND reply_to_id IS NULL` en el SQL de "For you". Los índices actuales siguen sirviendo: el filtro se aplica sobre las filas que ya recorren.

## 2. Crear y borrar (req. 1, 2, 4.2)

- `CreateTweetDto` suma `replyToId?: string` (`@IsOptional() @IsUUID()`, Swagger). Viaja en el mismo multipart de `POST /api/tweets`, así una respuesta puede llevar imagen.
- `TweetsService.create`, dentro de la transacción existente:
  1. si hay `replyToId`, `tx.tweet.update({ where: { id: replyToId }, data: { replyCount: { increment: 1 } } })`; si Prisma responde `P2025` (no existe) → `TWEET_NOT_FOUND` 404 y la transacción se revierte (la imagen guardada se borra como en cualquier error);
  2. crea el post con `replyToId`.
     El `update` toma el lock de la fila del padre: si el padre se borra en paralelo, la creación falla con 404 en vez de dejar una respuesta colgando.
- `EventsService.postCreated` solo se llama si `replyToId` es null (req. 4.2).
- `TweetsService.remove`, en la transacción existente:
  1. junta con un CTE recursivo los `image_path` del post y de **todas** sus respuestas (la cascada de la base borra las filas, pero no los archivos):

     ```sql
     WITH RECURSIVE thread AS (
       SELECT id, image_path FROM tweets WHERE id = $id
       UNION ALL
       SELECT t.id, t.image_path FROM tweets t JOIN thread ON t.reply_to_id = thread.id
     )
     SELECT image_path FROM thread WHERE image_path IS NOT NULL;
     ```

  2. si el post es una respuesta, `replyCount: { decrement: 1 }` en el padre;
  3. borra el post (la cascada se lleva las respuestas).
     Después del commit borra los archivos como hoy, con el mismo manejo de errores (se loguea y no falla el request).

## 3. Leer una conversación (req. 3)

- `GET /api/tweets/:id` → `TweetThreadResponse { tweet: TweetResponse; ancestors: TweetResponse[] }`.
  - Ancestros con un CTE recursivo que sube por `reply_to_id` con un contador de profundidad y corta en 20; luego un `findMany` con `tweetInclude(viewerId)` y se ordenan del más lejano al más cercano.
- `GET /api/tweets/:id/replies?cursor=` → `TweetPage` (el mismo de los demás listados). Orden `(createdAt ASC, id ASC)`, el inverso del timeline, con el codec de cursor que ya existe; la condición de keyset va con `gt` en vez de `lt`.
- `toTweetResponse` suma `replyCount` y `replyTo` (`{ id, username }`): `tweetInclude` agrega `replyTo: { select: { id: true, author: { select: { username: true } } } }`.
- Las dos rutas usan `tweetIdPipe` (uuid inválido → 404 `TWEET_NOT_FOUND`, igual que el borrado).

## 4. Página del post (req. 5)

- Ruta `app/(app)/[username]/status/[id]/page.tsx`, dentro del layout con sesión (columna derecha y navegación de siempre). Componente cliente `PostThread`:
  - query `['tweet', id]` → `GET /api/tweets/:id`;
  - **ancestros** como `TweetItem` compactos con una línea vertical que los une al siguiente (un `::before` en la columna del avatar, token `border`);
  - **post destacado** en un organismo `PostDetail`: texto en `text-xl`, fecha y hora completas (`Intl.DateTimeFormat`, "3:42 PM · Dec 13, 2026"), contadores y acciones;
  - `ComposeTweet` en modo respuesta (`replyTo` como prop), placeholder "Post your reply", botón "Reply";
  - **respuestas** con `TweetFeed` y la query `['replies', id]`: el scroll infinito, el esqueleto, el error con reintento y el vacío ("No replies yet") ya están ahí.
- 404 → `EmptyState` "This post doesn't exist" con link a `/home`. Username de la URL distinto del autor → `router.replace` a la URL canónica.
- **Abrir un post** (req. 5.3): `TweetItem` maneja `onClick` en el `article`: navega a la página salvo que el click venga de un `a`, `button`, `input` o `[role=dialog]`, o que haya texto seleccionado (`getSelection().toString()`). Para el teclado, `Enter` sobre el `article` enfocado (el `usePostNavigator` ya les da `tabIndex`). El link de la fecha ("5m") también lleva a la página, así hay un `<a>` real para abrir en otra pestaña y para lectores de pantalla.
- "Replying to @username" (req. 5.4): en `TweetItem` cuando `replyTo` no es null y la tarjeta no es un ancestro ni una respuesta directa del post destacado (prop `context="thread"` la oculta).
- `TrendingPosts` lleva a `/<username>/status/<id>` (req. 5.5).
- Borrado del destacado (req. 5.6): `onDeleted` hace `router.back()` si `history.length > 1`, si no `router.replace('/home')`.

## 5. Responder (req. 6)

- `ReplyButton` (molécula, junto a `LikeButton`): ícono de globo de diálogo, contador con `tabular-nums`, `aria-label="Reply, N replies"`, `data-testid="reply-button"`.
- El modal "New post" (`ComposeDialog`) hoy guarda su estado adentro y solo lo abren su botón y el atajo `n`. Se extrae un `ComposeProvider` (en el layout con sesión) con `openCompose(replyTo?)`; el botón, el atajo `n`, el `ReplyButton` y el atajo `r` lo usan. En modo respuesta el modal muestra arriba el post padre compacto con la línea que lo une al compositor, "Replying to @username", y el botón dice "Reply".
- `useTweetMutations.create` acepta `replyTo`. Al publicar una respuesta:
  - **no** la inserta en `TIMELINE_KEY` ni en `FOR_YOU_KEY` (req. 4.1);
  - suma 1 al `replyCount` del padre en todas las cachés de posts (timeline, "For you", perfil, virales, `['tweet', id]` y las listas `['replies', …]`), con el helper de `tweet-cache.ts` que ya aplica likes en todas ellas;
  - agrega la respuesta al final de la última página cargada de `['replies', padre]` si esa query existe.
- Al borrar una respuesta, lo inverso: −1 en el padre y la saca de `['replies', padre]`.
- Atajo `r` en `shortcuts.tsx`: abre el modal en modo respuesta para el post enfocado; se suma a `ShortcutsDialog`.

## 6. Seed (req. 7)

- Después de los posts y antes de los likes: ~60 respuestas con el mismo generador con semilla fija; un tercio responde a otra respuesta (dos y tres niveles). Los `replyCount` se calculan al final con un `UPDATE … FROM (SELECT reply_to_id, count(*) …)`.
- `seed.e2e-spec.ts` y el README pasan a contar posts raíz y respuestas por separado.

## 7. Pruebas

- **API, unitarias**: `create` con padre (incremento, 404 con rollback y borrado de imagen, sin aviso en vivo), `remove` de una respuesta (decremento) y de un post con hilo (imágenes de todos los niveles).
- **API, integración** (`test/replies.e2e-spec.ts`): responder, contador, 404/400, conversación con ancestros (orden y tope de 20), paginación de respuestas ascendente, borrado en cascada, feeds sin respuestas, `replyTo` en la respuesta.
- **Web, integración**: `PostThread` (ancestros, destacado, respuestas, 404, URL canónica), modal en modo respuesta, contadores coherentes entre vistas, click en la tarjeta (y no en sus botones), atajo `r`.
- **E2E**: abrir un post desde el feed → responder desde la página → aparece y suma 1 → responder desde el modal en otra tarjeta → borrar la respuesta resta 1. En mobile y desktop.

## 8. Fuera de alcance

- Pestaña "Replies" en el perfil.
- Citas (quote posts) y reposts.
- Ver respuestas en los feeds o "conversaciones sugeridas".
- Mostrar más de 20 ancestros (con más, la página arranca en el ancestro número 20).
