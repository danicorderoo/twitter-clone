# Requisitos — 03 Grafo social

## 1. Seguir y dejar de seguir

1. WHEN un usuario envía `PUT /api/users/:username/follow` THE SYSTEM SHALL crear el follow (si no existía), actualizar `followingCount` del seguidor y `followerCount` del seguido, y responder 200 con `{ following: true, followerCount }`.
2. WHEN un usuario envía `DELETE /api/users/:username/follow` THE SYSTEM SHALL borrar el follow (si existía), actualizar ambos contadores y responder 200 con `{ following: false, followerCount }`.
3. WHEN la misma operación se repite o llega en paralelo THE SYSTEM SHALL dejar un único follow y los contadores sin desfasar (idempotencia).
4. IF el usuario intenta seguirse a sí mismo THEN THE SYSTEM SHALL responder 400 con código `CANNOT_FOLLOW_SELF`.
5. IF el usuario objetivo no existe THEN THE SYSTEM SHALL responder 404.

## 2. Like y quitar like

1. WHEN un usuario envía `PUT /api/tweets/:id/like` THE SYSTEM SHALL registrar el like (si no existía), incrementar `likeCount` y responder 200 con `{ liked: true, likeCount }`.
2. WHEN un usuario envía `DELETE /api/tweets/:id/like` THE SYSTEM SHALL quitar el like (si existía), decrementar `likeCount` y responder 200 con `{ liked: false, likeCount }`.
3. WHEN la misma operación se repite o llega en paralelo THE SYSTEM SHALL mantener un único like por usuario y tweet y el contador consistente.
4. IF el tweet no existe THEN THE SYSTEM SHALL responder 404.

## 3. Listas

1. WHEN se pide `GET /api/users/:username/followers?cursor=` THE SYSTEM SHALL responder los seguidores del usuario, del follow más reciente al más antiguo, paginados, con `followedByMe` en cada uno.
2. WHEN se pide `GET /api/users/:username/following?cursor=` THE SYSTEM SHALL responder las cuentas que sigue, con el mismo formato.

## 4. Web

1. WHEN el usuario toca "Seguir" o "Siguiendo" THE SYSTEM SHALL cambiar el botón y el contador al instante (optimista) y revertirlos con un aviso si la API falla.
2. WHEN el usuario toca el corazón de un tweet THE SYSTEM SHALL cambiar su estado y el contador al instante, revirtiendo si falla.
3. WHILE una operación de follow o like está en curso THE SYSTEM SHALL ignorar toques repetidos sobre el mismo botón.
4. WHEN el usuario toca los contadores de seguidores o seguidos en un perfil THE SYSTEM SHALL mostrar la lista correspondiente con scroll infinito.
5. WHEN el usuario sigue a alguien THE SYSTEM SHALL incluir sus tweets en el timeline la próxima vez que se cargue.
