# Requisitos — 04 Perfiles y búsqueda

## 1. Ver perfil

1. WHEN un usuario autenticado pide `GET /api/users/:username` THE SYSTEM SHALL responder 200 con `username`, `displayName`, `bio`, `createdAt`, contadores (`followerCount`, `followingCount`, `tweetCount`), `isMe` y `followedByMe`.
2. THE SYSTEM SHALL resolver `:username` sin distinguir mayúsculas.
3. IF el usuario no existe THEN THE SYSTEM SHALL responder 404 con código `USER_NOT_FOUND`.
4. WHEN se pide `GET /api/users/:username/tweets?cursor=` THE SYSTEM SHALL responder los tweets de ese usuario en orden cronológico inverso, paginados por cursor.

## 2. Editar perfil propio

1. WHEN un usuario envía `PATCH /api/users/me` con `displayName` y/o `bio` válidos THE SYSTEM SHALL actualizarlos y responder 200 con el perfil.
2. IF `bio` supera 160 caracteres o `displayName` está vacío o supera 50 THEN THE SYSTEM SHALL responder 400.
3. THE SYSTEM SHALL ignorar cualquier intento de cambiar `username`, `email` o contadores por este endpoint (400 por propiedad no permitida).

## 3. Avatar placeholder

1. THE SYSTEM SHALL mostrar para cada usuario un avatar con sus iniciales y un color de fondo determinístico derivado de su `id`, igual en todas las pantallas.

## 4. Búsqueda de usuarios

1. WHEN un usuario pide `GET /api/users/search?q=<texto>&cursor=` con al menos 1 carácter THE SYSTEM SHALL responder usuarios cuyo `username` o `displayName` contenga el texto sin distinguir mayúsculas ni acentos básicos.
2. THE SYSTEM SHALL ordenar primero las coincidencias por prefijo de `username`, luego el resto por `username`.
3. IF `q` está vacío o solo tiene espacios THEN THE SYSTEM SHALL responder 400.
4. THE SYSTEM SHALL incluir en cada resultado `followedByMe` para poder seguir desde la lista.

## 5. Web

1. WHEN se entra a `/:username` THE SYSTEM SHALL mostrar cabecera de perfil (avatar, nombre, @username, bio, contadores, botón Seguir o Editar perfil) y sus tweets con scroll infinito.
2. WHEN el usuario edita su perfil THE SYSTEM SHALL reflejar los cambios sin recargar la página.
3. WHEN se escribe en la búsqueda (`/search`) THE SYSTEM SHALL mostrar resultados tras 300 ms sin escribir, con estados de cargando, vacío y error.
