# Diseño — 09 "For you", "Following" y posts virales

Cada sección referencia los requisitos que cubre. Todo componente nuevo pasa por `frontend-atomico` (buscar antes de crear, registrar en `docs/ui/catalogo-componentes.md`) y usa los tokens de `DESIGN.md`; nada copia la estética de X.

Depende de la spec 07 (PR #16): columna derecha con `WhoToFollow`, `useMediaQuery`, `usePostNavigator` y `LiveAnnouncer`.

## 1. Feed "For you" (req. 1, 5.2)

- Módulo `feed` nuevo en la API: `FeedController` (`GET /api/feed/for-you?cursor=`) y `FeedService`. Se separa de `TimelineService` porque la consulta y el cursor son otros.
- Consulta en dos pasos:
  1. SQL crudo (`$queryRaw`, parámetros tipados) que calcula el puntaje y pagina por keyset:

     ```sql
     WITH ranked AS (
       SELECT id,
              (like_count + 1) / power(extract(epoch FROM ($asOf - created_at)) / 3600 + 2, 1.5) AS score
       FROM tweets
       WHERE created_at > $asOf - interval '7 days' AND created_at <= $asOf
     )
     SELECT id, score FROM ranked
     WHERE ($cursorScore IS NULL OR (score, id) < ($cursorScore, $cursorId))
     ORDER BY score DESC, id DESC
     LIMIT $pageSize + 1;
     ```

  2. `prisma.tweet.findMany({ where: { id: { in: ids } }, include: tweetInclude(viewerId) })`, reordenado según el paso 1 y mapeado con `toTweetResponse`.
- Cursor propio, base64url de `{ asOf, score, id }`, validado al decodificar (fecha válida, número finito no negativo, uuid); inválido → 400 `INVALID_CURSOR`, como el cursor del timeline. La primera página fija `asOf = now()`.
- La ventana de 7 días usa el índice `tweets(created_at DESC, id)` que ya existe. El puntaje se calcula por request sobre esa ventana: alcanza para el volumen del challenge; a escala se materializaría (columna o tabla recalculada cada pocos minutos). Va como trade-off al README.
- Como `like_count` puede cambiar entre páginas, un post puede subir o bajar de página. El cliente descarta los ids repetidos al aplanar las páginas (req. 5.2); que alguno se saltee es el costo aceptado, documentado.

## 2. Posts virales (req. 2)

- `GET /api/tweets/trending?limit=` en `TweetsController`, declarado antes de `/:id`. `TrendingQuery` con `limit` (`@Type(() => Number) @IsInt() @Min(1) @Max(10)`, por defecto 3), como `SuggestionsQuery`.
- SQL crudo: `SELECT tweet_id, count(*) AS recent FROM likes WHERE created_at > now() - interval '24 hours' GROUP BY tweet_id`, unido a `tweets` y ordenado por `recent DESC, like_count DESC, created_at DESC, id DESC`, `LIMIT $limit`. Después, `findMany` + `toTweetResponse` como en el feed, agregando `recentLikes`.
- Migración con nombre `likes_created_at_index`: índice en `likes(created_at)` para la ventana de 24 horas.
- `TrendingTweetResponse extends TweetResponse` con `recentLikes: number`; respuesta `{ items: TrendingTweetResponse[] }`, sin cursor (top N corto, como las sugerencias).

## 3. Pestañas en `/home` (req. 3)

- `features/tweets/TweetFeed.tsx`: el cuerpo actual de `Timeline` se generaliza a un feed con `queryKey`, `queryFn` y textos del estado vacío como props (virtualizador, prefetch, esqueleto, error, fin de la lista y `usePostNavigator` quedan en un solo lugar). `Timeline` pasa a ser `<TweetFeed>` con `TIMELINE_KEY`; `ForYouFeed`, con `FOR_YOU_KEY = ['feed', 'for-you']`. Al aplanar las páginas se descartan ids repetidos.
- `features/tweets/HomeTabs.tsx` (cliente), en lugar del `<header>` de `home/page.tsx`:
  - `div role="tablist" aria-label="Home feeds"` sticky con dos `button role="tab"` (`data-testid="tab-for-you"` / `"tab-following"`), `aria-selected`, `aria-controls` y roving `tabIndex` (la elegida 0, la otra -1). Flechas izquierda y derecha mueven la selección y el foco.
  - Indicador de la pestaña elegida: una barra ultramar de 4 px bajo el texto, del ancho de la celda, siguiendo la grilla; la no elegida en `text-muted`. Ver `diseno-ui`.
  - `h1 className="sr-only"` "Home" antes de las pestañas.
  - Debajo: `ComposeTweet` y el `div role="tabpanel"` con el feed elegido. Solo se monta el feed elegido; el otro conserva su caché de TanStack Query, así volver es instantáneo.
  - Al cambiar, `window.scrollTo({ top: 0 })`.
- Persistencia: `localStorage['pulse.homeFeed']` (`'for-you' | 'following'`) leído con `useSyncExternalStore` (servidor y primer render: `'for-you'`). Un valor desconocido vale `'for-you'`.
- `useCreateTweet` agrega el post optimista arriba de las dos cachés (`TIMELINE_KEY` y `FOR_YOU_KEY`) y lo reemplaza o lo quita en las dos. Al terminar se vuelve a pedir solo el timeline: "For you" ya tiene el post confirmado y recargarla lo reordenaría (un post de minutos con un like le gana a uno de 0 likes), así que el recién publicado saltaría fuera de la vista. Si "For you" no quedó al día (se publicó mientras cargaba la primera página), se cancela esa carga y se pide de nuevo. Lo mismo al borrar.

## 4. Recuadro "Trending on Pulse" (req. 4)

- `features/tweets/TrendingPosts.tsx`, con `TRENDING_KEY = ['tweets', 'trending']` y `staleTime` de 60 s. Mismo patrón que `WhoToFollow`: esqueleto, error con "Retry" (`data-testid="trending-retry"`), oculto si está vacío, y `enabled` solo con `useMediaQuery(DESKTOP_QUERY)` en la columna derecha.
- Layout: `app/(app)/layout.tsx` monta en el aside `AsideSearch`, `TrendingPosts` y `WhoToFollow`, en ese orden.
- Cada item es un `Link` a `/{username}` (`data-testid="trending-post"`) con nombre y `@usuario`, el texto con `line-clamp-3`, "Photo" si tiene imagen y "N likes today" (singular "1 like today"). Nombre accesible del link: "Post by Ana: {texto}". Sin botones dentro del link.
- Variante de página: `TrendingPosts` recibe `variant="page"` (sin `useMediaQuery`, siempre habilitado) y `SearchPage` lo muestra mientras la consulta está vacía, con el título "Trending on Pulse".

## 5. Coherencia de cachés (req. 5.1)

- Like: `patchTweetInCaches` ya recorría todas las páginas en caché ("Following", "For you", perfil); ahora también listas planas como `TRENDING_KEY`, donde el like suma o resta 1 a `recentLikes`. Se cancelan los fetch de las cuatro antes de parchear y el rollback restaura todas. Al terminar se recargan el timeline, el perfil y el recuadro (corrige `recentLikes` si se quitó un like de hace más de 24 horas); "For you" no, para no reordenarla bajo el cursor.
- Borrado: se quita de las dos pestañas y del recuadro, con rollback de las tres; al terminar el recuadro se recarga y se completa con el siguiente post viral.
- Follow: `useFollow` ya invalida `TIMELINE_KEY` (la pestaña oculta se recarga al volver a verla). "For you" y el recuadro no dependen de a quién se sigue (incluyen a toda Pulse y los posts no traen `followedByMe`), así que no cambian.

## 6. Seed (req. 6)

- En `src/seed/seed.ts`, `createdAt` de cada like pasa de `tweet.createdAt` a una fecha al azar entre `tweet.createdAt` y la referencia del seed. Es el último paso que usa `faker` antes de los hashes, así no cambia los usuarios, posts ni follows generados.
- `seed.e2e-spec.ts` verifica que después del seed hay posts virales y que "For you" devuelve una página llena.

## 7. Testing

- API (integración contra `twitter_test`): orden del puntaje con fechas y likes controlados, ventana de 7 días, cursor estable con `asOf` (un post nuevo no aparece en la página 2), cursor inválido, 401; trending con ventana de 24 horas, desempates, `recentLikes`, `limit` inválido, lista vacía. Unitario del codec del cursor.
- Web (Vitest + MSW): pestañas (rol, selección, flechas, persistencia, scroll al principio), "For you" con ids repetidos entre páginas, post nuevo arriba en la pestaña abierta, like reflejado en la otra pestaña y en el recuadro, recuadro (esqueleto, error y Retry, vacío oculto, link al perfil, en mobile no pide), `/search` vacío con posts virales.
- E2E (Playwright): en desktop, cambiar a "Following" y volver, la pestaña se recuerda al recargar, el recuadro lleva al perfil; en mobile, `/search` muestra "Trending on Pulse".
