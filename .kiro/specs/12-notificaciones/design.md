# Diseño — 12 Notificaciones

Cada sección referencia los requisitos que cubre. Todo componente nuevo pasa por `frontend-atomico` (buscar antes de crear, registrar en `docs/ui/catalogo-componentes.md`) y usa los tokens de `DESIGN.md`; nada copia la estética de X.

Depende de la spec 06 (SSE, `GET /api/events`) y de la 11 (respuestas), ya en `main`.

## 1. Modelo (req. 1.5, 1.6, 2.3, 6)

Una tabla propia: las notificaciones no se pueden calcular al leer sin unir likes, follows y respuestas en cada página, y así "leída" y la paginación salen de una sola tabla con índice.

```prisma
enum NotificationType {
  like
  reply
  follow
  @@map("notification_type")
}

model Notification {
  id          String           @id @default(uuid()) @db.Uuid
  type        NotificationType
  recipientId String           @map("recipient_id") @db.Uuid
  recipient   User             @relation("received", fields: [recipientId], references: [id], onDelete: Cascade)
  actorId     String           @map("actor_id") @db.Uuid
  actor       User             @relation("acted", fields: [actorId], references: [id], onDelete: Cascade)
  /// `like`: el post que recibió el like. `reply`: la respuesta. `follow`: null.
  tweetId     String?          @map("tweet_id") @db.Uuid
  tweet       Tweet?           @relation(fields: [tweetId], references: [id], onDelete: Cascade)
  createdAt   DateTime         @default(now()) @map("created_at")

  @@index([recipientId, createdAt(sort: Desc), id])
  @@map("notifications")
}

model User {
  // …lo de siempre
  /// Hasta cuándo leyó sus notificaciones: las posteriores son no leídas.
  notificationsReadAt DateTime @default(now()) @map("notifications_read_at")
}
```

- **Leída = `createdAt <= notificationsReadAt`** de la destinataria. Marcar todas como leídas es un `UPDATE` de una fila (req. 2.3), sin tocar las notificaciones; el contador es un `COUNT` sobre el índice `(recipient_id, created_at)` acotado a las posteriores a esa fecha.
- **Unicidad en la base** (req. 1.5): en la migración, a mano (Prisma no expresa `NULLS NOT DISTINCT`):

  ```sql
  CREATE UNIQUE INDEX notifications_once ON notifications (type, actor_id, recipient_id, tweet_id) NULLS NOT DISTINCT;
  ```

  Un like da una fila por (actora, post); un follow, una por (actora, destinataria) con `tweet_id` null; una respuesta, una por respuesta. Postgres 17 en local, en la CI y en Render.

- **Borrado** (req. 1.6): la FK `tweet_id` con cascada borra las notificaciones de un post borrado (sus likes) y las de una respuesta borrada, también las de toda una conversación borrada en cascada. Unlike y unfollow las borran explícitamente.
- **Migración `notifications`** (req. 6.2): crea la tabla, el índice único y la columna, y genera las notificaciones de lo que ya existe con un `INSERT … SELECT` desde `likes`, `follows` y las respuestas (sin las propias), con la fecha de cada like, follow o respuesta. Como `notifications_read_at` arranca en `now()`, quedan todas leídas: nadie entra a Render con 300 no leídas.

## 2. Crear, borrar y avisar (req. 1, 3)

Cada escritura agrega una consulta dentro de la transacción que ya existe:

- **Like** (`LikesService.like`), solo si el like se creó (`count === 1`):

  ```sql
  INSERT INTO notifications (id, type, recipient_id, actor_id, tweet_id)
  SELECT gen_random_uuid(), 'like', author_id, $actor, id FROM tweets
  WHERE id = $tweet AND author_id <> $actor
  ON CONFLICT DO NOTHING
  RETURNING recipient_id
  ```

  Una sola consulta resuelve la autora, descarta lo propio (req. 1.4) y respeta la unicidad. `unlike`, si borró el like: `deleteMany({ type: 'like', actorId, tweetId })`.

- **Respuesta** (`TweetsService.create` con `replyToId`): el mismo `INSERT … SELECT` desde el padre, con `tweet_id` = la respuesta. Al borrar la respuesta, la cascada.
- **Follow** (`FollowsService.follow`), si se creó la fila: `createMany({ data: [{ type: 'follow', … }], skipDuplicates: true })` (seguirse a sí misma ya está prohibido). `unfollow`: `deleteMany({ type: 'follow', actorId, recipientId })`.
- **Aviso** (req. 3): `EventsService.notify(recipientId)`, después de que la transacción devolvió y solo si se creó la notificación. Manda `{ type: 'notification', data: {} }` a todas las pestañas de esa cuenta; sin conexiones, no hace nada. El evento no lleva la notificación: la web vuelve a pedir el contador, así no hay dos formatos que mantener.
- Un helper `NotificationsService` (módulo `notifications`) concentra el SQL de crear y borrar (recibe el `tx`), así likes, follows y tweets no repiten la consulta.

## 3. Leer (req. 2)

`NotificationsController` (`/api/notifications`, sesión obligatoria, Swagger):

- `GET /` con `PageQueryDto`: `findMany` por `recipientId`, orden `createdAt desc, id desc`, `take pageSize + 1`, `keysetBefore` del cursor como el timeline. Incluye actora (`select` público, `avatarUrl` armado como en el resto) y `tweet { id, content }`. `read` se calcula contra `notificationsReadAt`, leída una vez por pedido.

  ```ts
  interface NotificationResponse {
    id: string;
    type: 'like' | 'reply' | 'follow';
    actor: TweetAuthorResponse; // id, username, displayName, avatarUrl (el mismo resumen que el autor de un post)
    tweet: { id: string; content: string } | null;
    createdAt: string;
    read: boolean;
  }
  ```

- `GET /unread-count` → `{ count }`.
- `POST /read` → 204: `notificationsReadAt = now()`.

## 4. Web: contador en la navegación (req. 4)

- `features/notifications/useUnreadCount.ts`: `useQuery(['notifications', 'unread'])` contra `GET /api/notifications/unread-count`; también se recarga al volver a la pestaña (por defecto de TanStack Query).
- `LiveEventsProvider` escucha también `notification` e invalida `['notifications']` (contador y lista).
- `NavItem` suma la prop `badge?: number`: un cuadradito con el número (`9+` desde 10) sobre el icono, color de acento, `tabular-nums`, `aria-hidden`; el nombre accesible pasa a "Notifications, 3 unread". `AppNav` agrega la entrada entre Search y Profile con `Bell` de lucide. En mobile la barra pasa a 4 celdas; se revisa a 320 px.

## 5. Web: página (req. 5)

- Ruta `src/app/(app)/notifications/page.tsx` con encabezado "Notifications" y `NotificationList`.
- `NotificationList`: `useInfiniteQuery(['notifications', 'list'])`, scroll infinito con el mismo patrón que las listas de seguidores (`FollowList`), esqueleto, error con reintento y vacío "No notifications yet" / "Likes, replies and new followers will show up here.".
- `NotificationItem` (molécula): icono del tipo (`Heart`, `MessageSquare`, `UserPlus`), avatar y nombre de la actora, texto y, si hay post, su contenido con `line-clamp-2` en `text-muted`. Toda la fila es un link (`data-testid="notification"`) a `postPath` (`like`: el post, cuya autora soy yo; `reply`: la respuesta, cuya autora es la actora) o al perfil (`follow`). Las no leídas llevan una franja de acento a la izquierda y fondo `bg-hover`.
- **Marcar leídas** (req. 5.4, 5.5): con la primera página cargada, `POST /api/notifications/read` y `setQueryData(['notifications','unread'], { count: 0 })`. La página guarda en un `Set` los ids que llegaron no leídos durante la visita: siguen resaltados aunque la lista se recargue. Un evento con la página abierta recarga la lista (invalidación) y vuelve a marcar.

## 6. Seed (req. 6.1)

Después de likes, follows y respuestas, el seed corre el mismo `INSERT … SELECT` de la migración (una función compartida en `src/seed/`), y pone `notifications_read_at` de cada cuenta en `now()`, salvo la demo: la fecha de su sexta notificación más nueva, así tiene 5 no leídas. `seed.e2e-spec.ts` verifica la cantidad esperada, que no haya propias y las 5 no leídas de la demo.

## 7. Tests

- **Unitarios**: `NotificationsService` (SQL de crear y borrar con `tx` mockeado), `EventsService.notify`.
- **Integración** (`test/notifications.e2e-spec.ts`): like / unlike / like de nuevo (una sola), like propio (ninguna), respuesta y su borrado, borrar un post con likes, follow / unfollow, paginación y cursor inválido, `read` y contador, aviso SSE solo cuando se creó.
- **Web**: badge y su etiqueta, evento en vivo que sube el contador, página (lista, vacío, error, marcar leídas, resaltado, links por tipo).
- **E2E** (mobile y desktop): una cuenta da like y sigue a otra; la otra ve el contador sin recargar, abre la página, ve las dos y el contador queda en 0.

## 8. Fuera de alcance

Agrupar ("Ana and 3 others"), menciones, notificaciones push del navegador o por email y preferencias por tipo. Van como trade-off al README.
