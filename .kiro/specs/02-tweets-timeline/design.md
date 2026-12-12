# Diseño — 02 Tweets y timeline

## Modelo

`Tweet`, `Follow` y `Like` según `tech.md`, en una sola migración `domain_model` (el timeline necesita `Follow`; los endpoints de follow y like se implementan en `03`). `imagePath` se agrega en `06`. En los tests de esta spec los follows se crean con factories.

## Cursor

```ts
// common/cursor.ts
encode({ createdAt, id }) → base64url(JSON.stringify([createdAt.toISOString(), id]))
decode(str) → { createdAt, id } | lanza BadRequest('INVALID_CURSOR')
```

Consulta (keyset): `WHERE (created_at, id) < (:createdAt, :id)` ordenado `created_at DESC, id DESC`, `take: 21`. Con Prisma:
`OR: [{ createdAt: { lt } }, { createdAt: lt, id: { lt: id } }]`.

## Timeline (fan-out on read)

```sql
SELECT t.* FROM tweets t
WHERE (t.author_id = $me
   OR t.author_id IN (SELECT following_id FROM follows WHERE follower_id = $me))
  AND (t.created_at, t.id) < ($c_at, $c_id)
ORDER BY t.created_at DESC, t.id DESC
LIMIT 21;
```

`likedByMe` en la misma consulta con `include: { likes: { where: { userId: me }, select: { userId: true } } }` o un `EXISTS`. Índice `(author_id, created_at DESC, id DESC)`.

## Conteo de caracteres

`[...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(text)].length`, en `@tc/shared` (`countChars`) para usar igual en API y web.

## Web

- `features/tweets/TweetComposer.tsx`: textarea autoajustable, contador, botón Publicar. Mutación con `onMutate` optimista + rollback.
- `features/tweets/TweetCard.tsx`: avatar, nombre, @username, tiempo relativo, contenido, acciones (like, borrar si `isMine`).
- `features/tweets/Timeline.tsx`: `useInfiniteQuery` + `useVirtualizer` (TanStack), carga la siguiente página al acercarse al final.
- `data-testid`: `tweet-composer-input`, `tweet-composer-submit`, `tweet-char-counter`, `tweet-card`, `tweet-delete-button`, `timeline-empty`.

## Tests

- Unit: `cursor` (ida y vuelta, inválido), `countChars` (emojis), DTO de creación.
- Integración: crear (límites 0/1/280/281, emoji), borrar (propio, ajeno 403, inexistente 404, contador), timeline (propios + seguidos, excluye no seguidos, orden, paginación sin duplicados con `createdAt` iguales, cursor inválido).
- Front: crear tweet aparece arriba y limpia el compositor; contador y botón deshabilitado.
