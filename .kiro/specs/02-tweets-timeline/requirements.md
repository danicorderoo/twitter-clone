# Requisitos — 02 Tweets y timeline

## 1. Crear tweet

1. WHEN un usuario envía `POST /api/tweets` con `content` de 1 a 280 caracteres (tras recortar espacios) THE SYSTEM SHALL crear el tweet, incrementar su `tweetCount` y responder 201 con el tweet.
2. IF `content` está vacío o supera 280 caracteres THEN THE SYSTEM SHALL responder 400.
3. THE SYSTEM SHALL contar caracteres como los ve el usuario (un emoji cuenta como uno).

## 2. Borrar tweet

1. WHEN el autor envía `DELETE /api/tweets/:id` THE SYSTEM SHALL borrar el tweet y sus likes, decrementar su `tweetCount` y responder 204.
2. IF el tweet es de otro usuario THEN THE SYSTEM SHALL responder 403 con código `NOT_TWEET_OWNER` sin borrarlo.
3. IF el tweet no existe THEN THE SYSTEM SHALL responder 404.

## 3. Timeline

1. WHEN un usuario pide `GET /api/timeline?cursor=` THE SYSTEM SHALL responder sus tweets y los de las cuentas que sigue, ordenados del más nuevo al más viejo, de a 20.
2. THE SYSTEM SHALL incluir en cada tweet `author` (`id`, `username`, `displayName`), `likeCount`, `likedByMe` y `isMine`.
3. WHEN la respuesta tiene más tweets disponibles THE SYSTEM SHALL incluir un `nextCursor`; si no, `null`.
4. WHILE se pagina THE SYSTEM SHALL no repetir ni saltear tweets aunque haya tweets con el mismo `createdAt`.
5. WHEN se crea un tweet nuevo mientras el usuario pagina THE SYSTEM SHALL no alterar las páginas siguientes de su recorrido actual.
6. IF el cursor es inválido THEN THE SYSTEM SHALL responder 400.

## 4. Web

1. WHEN se entra a `/home` THE SYSTEM SHALL mostrar el compositor arriba y el timeline con scroll infinito virtualizado.
2. WHILE el usuario escribe THE SYSTEM SHALL mostrar los caracteres restantes y deshabilitar el envío si el texto está vacío o supera 280.
3. WHEN se publica un tweet THE SYSTEM SHALL mostrarlo primero en el timeline sin recargar y limpiar el compositor.
4. WHEN el autor borra un tweet (con confirmación) THE SYSTEM SHALL quitarlo de la lista.
5. WHEN el timeline está vacío THE SYSTEM SHALL mostrar un estado vacío con un enlace a la búsqueda.
