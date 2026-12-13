# Requisitos — 11 Respuestas en hilo

## Introducción

Bonus del challenge: responder posts y ver la conversación. Hoy un post es una unidad suelta y Pulse no tiene página de detalle (la spec 09 lleva los posts virales al perfil del autor por eso). Esta spec agrega:

- **Responder** a cualquier post, también a una respuesta: las respuestas forman un árbol.
- **Página del post** (`/<username>/status/<id>`): la cadena de posts a los que responde, el post y sus respuestas directas.
- **Contador de respuestas** en cada post, junto al de likes.

Las respuestas son posts (mismo límite de 280 caracteres, imagen opcional, likes, borrado), pero no aparecen en "For you", "Following", el perfil ni "Trending on Pulse": se leen en su conversación. Avisar a la autora de que le respondieron es la spec 12 (notificaciones).

El texto visible va en inglés (Pulse es un producto anglo parlante); esta documentación, en español.

## Glosario

- **Respuesta**: post con `replyToId`, el post al que responde (su **padre**).
- **Post raíz**: post sin padre. Es el único que aparece en los feeds.
- **Ancestros**: la cadena de padres de un post, del más lejano al más cercano.
- **Conversación**: un post con sus ancestros y sus respuestas directas.

## Requisitos

### 1. Responder (API)

1. WHEN un usuario autenticado crea un post con `replyToId` THE SYSTEM SHALL crearlo como respuesta a ese post, con las mismas reglas de contenido e imagen que cualquier post.
2. THE SYSTEM SHALL sumar 1 al `replyCount` del padre en la misma transacción en que crea la respuesta.
3. IF `replyToId` no corresponde a un post existente THEN THE SYSTEM SHALL responder 404 con código `TWEET_NOT_FOUND` y no crear nada.
4. IF `replyToId` no es un uuid THEN THE SYSTEM SHALL responder 400 con código `VALIDATION_ERROR`.
5. THE SYSTEM SHALL responder cada post (en cualquier endpoint) con `replyCount` y `replyTo` (`{ id, username }` del autor del padre, o `null` si es un post raíz).

### 2. Borrar en una conversación (API)

1. WHEN la autora borra una respuesta THE SYSTEM SHALL restar 1 al `replyCount` del padre en la misma transacción.
2. WHEN la autora borra un post que tiene respuestas THE SYSTEM SHALL borrar también todas sus respuestas, a cualquier profundidad, y las imágenes de todas ellas.

### 3. Leer una conversación (API)

1. WHEN un usuario autenticado pide `GET /api/tweets/:id` THE SYSTEM SHALL responder el post y sus ancestros (hasta los 20 más cercanos, del más lejano al más cercano).
2. WHEN un usuario autenticado pide `GET /api/tweets/:id/replies?cursor=` THE SYSTEM SHALL responder las respuestas directas del post, de la más vieja a la más nueva, paginadas por cursor `(createdAt, id)` en páginas del tamaño estándar.
3. IF el post no existe THEN THE SYSTEM SHALL responder 404 con código `TWEET_NOT_FOUND`; IF el cursor no es válido THEN 400 con código `INVALID_CURSOR`.

### 4. Feeds sin respuestas

1. THE SYSTEM SHALL dejar afuera las respuestas de "Following", "For you", el perfil (`/api/users/:username/tweets`) y "Trending on Pulse".
2. THE SYSTEM SHALL avisar en vivo (`GET /api/events`) solo los posts raíz.
3. THE SYSTEM SHALL seguir contando las respuestas en `tweetCount` del perfil (son posts de la cuenta).

### 5. Página del post (web)

1. WHEN el usuario abre `/<username>/status/<id>` THE SYSTEM SHALL mostrar los ancestros (unidos por una línea), el post destacado (texto más grande, fecha y hora completas), un compositor "Post your reply" y las respuestas directas con scroll infinito, esqueleto, error con reintento y estado vacío.
2. IF el post no existe THEN THE SYSTEM SHALL mostrar "This post doesn't exist" con un link a la home; IF el `<username>` de la URL no es el del autor THEN THE SYSTEM SHALL reemplazar la URL por la correcta sin recargar.
3. WHEN el usuario toca una tarjeta de post (fuera de links, botones y texto seleccionado) o presiona `Enter` con la tarjeta enfocada THE SYSTEM SHALL abrir su página.
4. THE SYSTEM SHALL mostrar "Replying to @<username>" en las respuestas que se ven fuera de su conversación directa (los ancestros de la página no lo necesitan: la línea ya lo dice).
5. THE SYSTEM SHALL llevar los posts de "Trending on Pulse" a su página (antes iban al perfil del autor).
6. WHEN el post destacado se borra THE SYSTEM SHALL volver a la página anterior (o a la home si se abrió directo).

### 6. Responder (web)

1. THE SYSTEM SHALL mostrar en cada tarjeta un botón de respuesta con el `replyCount` (`data-testid="reply-button"`, etiqueta accesible "Reply, N replies").
2. WHEN el usuario toca el botón THE SYSTEM SHALL abrir el modal de publicar en modo respuesta: muestra el post al que responde (autor y texto) y "Replying to @<username>", con el botón "Reply".
3. WHEN la respuesta se publica (desde el modal o desde la página del post) THE SYSTEM SHALL sumar 1 al contador del padre en todas las vistas y agregarla al final de las respuestas cargadas de esa conversación, sin recargar la página.
4. WHEN el usuario borra una respuesta THE SYSTEM SHALL restar 1 al contador del padre en todas las vistas y sacarla de la lista.
5. THE SYSTEM SHALL abrir el modal en modo respuesta con la tecla `r` sobre el post enfocado (los atajos `j`/`k`/`l` siguen igual) y listarlo en la ayuda de atajos.

### 7. Datos de ejemplo

1. THE SYSTEM SHALL agregar al seed determinístico respuestas entre las cuentas de ejemplo, con algunas conversaciones de más de un nivel, así la página del post tiene contenido apenas se corre `pnpm db:setup`.
