# Requisitos — 12 Notificaciones

## Introducción

Bonus del challenge: avisarle a cada cuenta lo que pasa con ella. Hoy, si alguien te sigue, le da like a un post tuyo o te responde, Pulse no te lo dice: tenés que ir a mirar los contadores. Esta spec agrega:

- **Notificaciones** de tres tipos: un like a un post tuyo, una respuesta a un post tuyo y un seguidor nuevo.
- **Página de notificaciones** (`/notifications`), de la más nueva a la más vieja, con scroll infinito.
- **Contador de no leídas** en la navegación, que se actualiza en vivo por el mismo stream SSE de la spec 06 (`GET /api/events`).

Lo que se deshace se borra: un like quitado o un unfollow no deja una notificación vieja. Las menciones (`@usuario` en el texto), los reposts y agrupar notificaciones ("Ana and 3 others liked your post") quedan fuera de alcance.

El texto visible va en inglés (Pulse es un producto anglo parlante); esta documentación, en español.

## Glosario

- **Destinataria**: la cuenta que recibe la notificación (autora del post, o la cuenta seguida).
- **Actora**: la cuenta que hizo la acción (dio like, respondió, siguió).
- **No leída**: notificación creada después de la última vez que la destinataria abrió sus notificaciones.

## Requisitos

### 1. Crear y borrar notificaciones (API)

1. WHEN una cuenta da like a un post de otra THE SYSTEM SHALL crear una notificación `like` para la autora, en la misma transacción que el like.
2. WHEN una cuenta responde a un post de otra THE SYSTEM SHALL crear una notificación `reply` para la autora del padre, en la misma transacción que la respuesta.
3. WHEN una cuenta sigue a otra THE SYSTEM SHALL crear una notificación `follow` para la cuenta seguida, en la misma transacción que el follow.
4. THE SYSTEM SHALL no notificar las acciones sobre lo propio (like o respuesta a un post propio).
5. THE SYSTEM SHALL guardar como mucho una notificación por like (actora + post) y por follow (actora + destinataria), con la unicidad garantizada por la base: repetir el like o el follow (son idempotentes) no crea otra.
6. WHEN se quita el like, se deja de seguir o se borra la respuesta THE SYSTEM SHALL borrar su notificación en la misma transacción. WHEN se borra un post THE SYSTEM SHALL borrar las notificaciones de sus likes y de sus respuestas.

### 2. Leer notificaciones (API)

1. WHEN un usuario autenticado pide `GET /api/notifications?cursor=` THE SYSTEM SHALL responder sus notificaciones, de la más nueva a la más vieja, paginadas por cursor `(createdAt, id)` en páginas del tamaño estándar, cada una con: tipo, actora (`id`, `username`, `displayName`, `avatarUrl`), el post al que se refiere (`id`, `content`: el post que recibió el like, o la respuesta) o `null` en `follow`, fecha y si está leída.
2. WHEN un usuario autenticado pide `GET /api/notifications/unread-count` THE SYSTEM SHALL responder `{ count }` con sus notificaciones no leídas.
3. WHEN un usuario autenticado pide `POST /api/notifications/read` THE SYSTEM SHALL marcar todas sus notificaciones como leídas hasta ese momento y responder 204.
4. IF el cursor no es válido THEN THE SYSTEM SHALL responder 400 con código `INVALID_CURSOR`. Sin sesión, 401 como el resto de la API.

### 3. Aviso en vivo

1. WHEN se crea una notificación THE SYSTEM SHALL avisarle a la destinataria por `GET /api/events` con un evento `notification`, después de confirmar la transacción, en todas sus pestañas abiertas.
2. THE SYSTEM SHALL no avisar cuando el like o el follow ya existían (no se creó notificación).

### 4. Navegación (web)

1. THE SYSTEM SHALL mostrar "Notifications" en la navegación (barra inferior en mobile, columna desde `sm:`), con un icono de campana y `data-testid="nav-notifications"`.
2. WHILE hay notificaciones no leídas THE SYSTEM SHALL mostrar su número sobre el icono (`9+` desde 10) y anunciarlo en la etiqueta accesible ("Notifications, 3 unread").
3. WHEN llega un evento `notification` THE SYSTEM SHALL actualizar el número sin recargar.

### 5. Página de notificaciones (web)

1. WHEN el usuario abre `/notifications` THE SYSTEM SHALL mostrar sus notificaciones con scroll infinito, esqueleto mientras carga, error con reintento y estado vacío ("No notifications yet").
2. THE SYSTEM SHALL mostrar cada notificación con el icono del tipo, el avatar y el nombre de la actora, el texto ("liked your post", "replied to your post", "followed you") y, si se refiere a un post, su texto recortado.
3. WHEN el usuario toca una notificación THE SYSTEM SHALL llevarlo a la página del post (`like`: el post; `reply`: la respuesta) o al perfil de la actora (`follow`).
4. WHEN el usuario abre la página THE SYSTEM SHALL marcar todas como leídas y poner el contador de la navegación en 0, y SHALL resaltar las que no estaban leídas hasta que salga de la página.
5. WHEN llega un evento `notification` con la página abierta THE SYSTEM SHALL mostrar las nuevas arriba y marcarlas como leídas.

### 6. Datos de ejemplo

1. THE SYSTEM SHALL generar las notificaciones de los likes, respuestas y follows del seed, con algunas no leídas para la cuenta demo, así la página tiene contenido apenas se corre `pnpm db:setup`.
2. THE SYSTEM SHALL generar en la migración las notificaciones de los likes, respuestas y follows que ya existen, marcadas como leídas.
