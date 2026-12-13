# Requisitos — 07 Pulido inspirado en X

## Introducción

Mejoras tomadas del relevamiento técnico del cliente web de X (`Specs técnicas de X Web para proyecto educativo`), filtradas por lo que Pulse todavía no tiene y por su aporte a la rúbrica. Pulse ya cubre la lista virtualizada, la paginación por cursor, Tailwind 4, la barra lateral compacta, los skeletons, los headers sticky, `prefers-reduced-motion` y el zoom sin bloquear.

Se toman ideas de arquitectura, accesibilidad y experiencia, **no la identidad visual de X** (colores, tipografía Chirp, formas): Pulse mantiene la suya (`DESIGN.md`). Quedan fuera, como trade-off documentado: respuestas, reposts, bookmarks, notificaciones en tiempo real, tabs "For you / Following" (requiere ranking), GraphQL y Sentry (servicio externo).

El texto visible va en inglés (Pulse es un producto anglo parlante); esta documentación, en español.

## Glosario

- **Post enfocado**: la tarjeta de post (`<article>`) que tiene el foco del teclado; los atajos actúan sobre ella.
- **Región viva (live region)**: elemento `aria-live` que los lectores de pantalla leen cuando cambia su texto, sin mover el foco.
- **Safe area**: márgenes que el sistema reserva en pantallas con notch o indicador de inicio (`env(safe-area-inset-*)`).
- **Sugerencias ("Who to follow")**: cuentas que el usuario todavía no sigue, ordenadas por cantidad de seguidores.

## Requisitos

### 1. Accesibilidad de los posts

1. THE SYSTEM SHALL dar al botón de like un nombre accesible que incluya la acción y el contador, p. ej. "Like post, 2 likes" o "Unlike post, 1 like", actualizado con cada cambio.
2. THE SYSTEM SHALL decodificar las imágenes de los posts de forma asíncrona (`decoding="async"`), manteniendo `loading="lazy"`.

### 2. Navegación por teclado y estructura

1. THE SYSTEM SHALL ofrecer como primer elemento enfocable de cada pantalla con sesión un link "Skip to content" que lleva el foco al contenido principal; visible solo al recibir foco.
2. THE SYSTEM SHALL titular el timeline con un `h2` "Your timeline" solo para lectores de pantalla.

### 3. Mobile con notch

1. THE SYSTEM SHALL extender el layout a toda la pantalla (`viewport-fit=cover`) sin bloquear el zoom.
2. WHILE el viewport es mobile THE SYSTEM SHALL separar la barra inferior y el botón flotante de publicar del indicador de inicio del sistema (safe area inferior), y el contenido no SHALL quedar tapado por la barra.

### 4. Anuncios para lectores de pantalla

1. THE SYSTEM SHALL tener una región viva educada (`role="status"`, `aria-live="polite"`) única por pantalla.
2. WHEN la API confirma un post nuevo THE SYSTEM SHALL anunciar "Your post was sent."
3. WHEN la API confirma el borrado de un post THE SYSTEM SHALL anunciar "Post deleted."
4. WHEN la API confirma un follow o unfollow THE SYSTEM SHALL anunciar "You followed @usuario." o "You unfollowed @usuario."
5. THE SYSTEM SHALL mantener los errores como alertas (`role="alert"`) donde ocurren, como hasta ahora.

### 5. Sugerencias de cuentas ("Who to follow")

1. WHEN un usuario autenticado pide `GET /api/users/suggestions?limit=` THE SYSTEM SHALL responder hasta `limit` cuentas (por defecto 3, máximo 10) que no son la propia ni están seguidas, ordenadas por cantidad de seguidores de mayor a menor y luego por `username`.
2. THE SYSTEM SHALL incluir en cada sugerencia `id`, `username`, `displayName`, `bio`, `followedByMe` (`false`) e `isMe` (`false`).
3. IF `limit` no es un entero entre 1 y 10 THEN THE SYSTEM SHALL responder 400 con código `VALIDATION_ERROR`.
4. WHILE el viewport es desktop (`lg`) THE SYSTEM SHALL mostrar en la columna derecha, debajo de la búsqueda, el módulo "Who to follow" con las sugerencias y un botón Follow en cada una.
5. THE SYSTEM SHALL cargar el módulo con su propia consulta: mientras carga muestra un esqueleto; si falla muestra un error con "Retry" sin afectar al resto de la pantalla; sin sugerencias, no se muestra.
6. WHEN el usuario sigue una cuenta sugerida THE SYSTEM SHALL marcarla como "Following" en el módulo (optimista, con rollback) y actualizar el timeline.

### 6. Atajos de teclado

1. WHEN el usuario presiona `j` o `k` en el timeline o en un perfil THE SYSTEM SHALL enfocar el post siguiente o anterior, desplazándolo a la vista (incluidos los que la lista virtualizada todavía no renderizó).
2. WHEN el usuario presiona `l` con un post enfocado THE SYSTEM SHALL darle o quitarle el like.
3. WHEN el usuario presiona `n` THE SYSTEM SHALL abrir el compositor de un post nuevo.
4. WHEN el usuario presiona `/` THE SYSTEM SHALL llevar el foco a la búsqueda (la de la columna derecha en desktop; en mobile, la página `/search`).
5. WHEN el usuario presiona `?` THE SYSTEM SHALL abrir un diálogo "Keyboard shortcuts" con la lista de atajos, que se cierra con `Escape`.
6. WHILE el foco está en un campo de texto o hay un diálogo abierto, o se presiona con `Ctrl`, `Meta` o `Alt`, THE SYSTEM SHALL ignorar los atajos.
7. THE SYSTEM SHALL hacer los posts enfocables por programa (`tabindex="-1"`) sin agregar paradas al recorrido con `Tab`.

### 7. Instalable (PWA)

1. THE SYSTEM SHALL publicar un Web App Manifest con nombre "Pulse", `start_url` `/home`, `display: standalone`, colores de la identidad de Pulse e íconos de 192 y 512 px (uno `maskable`).
2. THE SYSTEM SHALL no registrar un Service Worker: Pulse muestra contenido autenticado y siempre fresco, y cachearlo sin estrategia de invalidación sería un riesgo (trade-off documentado).

### 8. Usernames reservados

1. IF alguien intenta registrarse con un username que coincide con una ruta de la app o de la API (`home`, `search`, `login`, `register`, `logout`, `settings`, `explore`, `notifications`, `compose`, `api`, `me`, `suggestions`, `followers`, `following`), sin distinguir mayúsculas, THEN THE SYSTEM SHALL responder 400 `VALIDATION_ERROR` con el error en el campo `username`.
2. THE SYSTEM SHALL validar la misma lista en el formulario de registro antes de enviarlo, con el mensaje "This username is reserved."
