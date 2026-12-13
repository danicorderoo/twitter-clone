# Diseño — 07 Pulido inspirado en X

Cada sección referencia los requisitos que cubre. Todo componente nuevo pasa por `frontend-atomico` (buscar antes de crear, registrar en `docs/ui/catalogo-componentes.md`) y usa los tokens de `DESIGN.md`; nada copia la estética de X.

## 1. Accesibilidad de los posts (req. 1)

- `LikeButton`: el `aria-label` sale de una función pura `likeLabel(liked, count)` → `"Like post, 2 likes"` / `"Unlike post, 1 like"` (singular y plural). Se mantiene `aria-pressed`. El contador visible queda `aria-hidden` para que no se lea dos veces.
- `TweetCard`: la imagen agrega `decoding="async"` (ya tiene `loading="lazy"`).

## 2. Skip link y estructura (req. 2)

- `AppShell` agrega como primer hijo `<a href="#main-content">Skip to content</a>` con `sr-only` y `focus:not-sr-only` (se ve al enfocarlo, arriba a la izquierda, con los estilos de foco del sistema). El `<main>` recibe `id="main-content"` y `tabIndex={-1}` para poder recibir el foco.
- `Timeline`: `h2` "Your timeline" con `sr-only`, antes de la lista. El estado vacío conserva su `h2` visible.

## 3. Safe area (req. 3)

- `viewport` en `app/layout.tsx`: `viewportFit: 'cover'`. No se agregan `maximumScale` ni `userScalable`.
- Token nuevo en `globals.css`: `--spacing-safe-bottom: env(safe-area-inset-bottom, 0px)`.
- Barra inferior: alto `calc(var(--spacing-bottom-nav) + var(--spacing-safe-bottom))` con `padding-bottom` igual a la safe area, así los íconos quedan arriba del indicador de inicio. `main` reserva la misma suma con `padding-bottom`. El botón flotante de `ComposeDialog` suma la safe area a su `bottom`.
- Sin notch, `env()` vale 0 y el layout no cambia.

## 4. Anunciador (req. 4)

- `components/atoms/LiveAnnouncer.tsx`: `AnnouncerProvider` (contexto) que renderiza una sola región `<div role="status" aria-live="polite" class="sr-only" data-testid="live-announcer">`, y el hook `useAnnounce()` que devuelve `announce(message)`.
- Para que un mensaje repetido se vuelva a leer, `announce` vacía la región y escribe el texto en el siguiente frame.
- El provider va en `app/providers.tsx`. Usos:
  - `useCreateTweet` → `onSuccess`: "Your post was sent."
  - `useDeleteTweet` → `onSuccess`: "Post deleted."
  - `useFollow` → `onSuccess`: "You followed @x." / "You unfollowed @x."
- Los errores siguen con `InlineAlert` (`role="alert"`) donde ocurren.

## 5. Sugerencias (req. 5)

### API

- `GET /api/users/suggestions?limit=` en `UsersController`, declarado **antes** de `GET /api/users/:username`.
- `SuggestionsQueryDto`: `limit?: number` con `@Type(() => Number) @IsInt() @Min(1) @Max(10)`, por defecto 3.
- `UsersService.suggestions(meId, limit)`: una consulta Prisma, `where: { id: { not: meId }, followers: { none: { followerId: meId } } }`, `orderBy: [{ followerCount: 'desc' }, { username: 'asc' }]`, `take: limit`. Usa el contador desnormalizado (sin `COUNT`) y el índice existente de follows. No es paginada: es una lista corta y fija (top N), no un listado que se recorre, así que no aplica la regla del cursor.
- Respuesta `{ users: UserSummary[] }`, el mismo shape que la búsqueda (`followedByMe: false`, `isMe: false`). Swagger completo y contrato regenerado (`contrato-api`).

### Web

- `features/social/WhoToFollow.tsx` (organismo conectado), en la columna derecha debajo de `AsideSearch`: `<section aria-labelledby>` con `h2` "Who to follow" y hasta 3 `UserRow` con `FollowButton`.
- Query propia `['users', 'suggestions']` con `staleTime` de 60 s: carga y falla sola. Mientras carga, 3 filas esqueleto; si falla, `InlineAlert` con un botón "Retry" (`data-testid="who-to-follow-retry"`); sin sugerencias, el módulo no se renderiza.
- Seguir desde el módulo usa el `useFollow` existente (optimista, con rollback y que invalida el timeline). La fila queda con "Following" hasta la próxima carga del módulo, para que no desaparezca bajo el cursor.
- `data-testid`: `who-to-follow`, `who-to-follow-loading`, `who-to-follow-retry`; las filas reusan `user-row` y `follow-button`.

## 6. Atajos de teclado (req. 6)

- `features/navigation/KeyboardShortcuts.tsx` (cliente), montado una vez en `app/(app)/layout.tsx`: un solo listener de `keydown` en `document`.
- Filtro: se ignora el evento si tiene `ctrlKey`, `metaKey` o `altKey`; si el foco está en `input`, `textarea`, `select` o `[contenteditable]`; o si hay un `<dialog open>`.
- **Navegación entre posts (`j`/`k`)**: las listas virtualizadas (`Timeline`, `ProfileTweetFeed`) registran un navegador en un contexto `PostNavigation` con `move(delta)`.
  - El índice actual sale del post enfocado (`data-index` de la fila). Sin post enfocado, `j` toma el primer post visible.
  - Para ir a un post no renderizado: `virtualizer.scrollToIndex(i, { align: 'start' })` y, en el siguiente frame, foco en el `article` de esa fila. Si es el último cargado y hay más páginas, se pide la siguiente.
  - `TweetCard` recibe `tabIndex={-1}`: enfocable por programa, fuera del recorrido con `Tab`. El anillo de foco usa los tokens existentes.
- **`l`**: si el foco está dentro de un `article`, se hace clic en su `like-button` (misma lógica optimista).
- **`n`**: abre el diálogo de nuevo post. El estado `open` de `ComposeDialog` sube a un contexto chico `ComposeContext` (`openCompose()`), así lo abren tanto el botón como el atajo.
- **`/`**: si la búsqueda de la columna derecha está visible (`lg`), foco en `aside-search-input`; si no, `router.push('/search')` (su input ya tiene `autoFocus`).
- **`?`**: abre `ShortcutsDialog` (`<dialog>` nativo, como `ComposeDialog`) con una tabla `kbd` de los atajos; se cierra con `Escape` o con el botón "Close". `data-testid`: `shortcuts-dialog`, `shortcuts-close`.
- Se llama `preventDefault()` solo en los atajos manejados, para no romper el scroll con espacio ni la búsqueda del navegador.

## 7. PWA (req. 7)

- `app/manifest.ts` (`MetadataRoute.Manifest`), servido por Next en `/manifest.webmanifest`: `name` y `short_name` "Pulse", `start_url: '/home'`, `display: 'standalone'`, `background_color` y `theme_color` de los tokens de fondo de Pulse, íconos `/icons/icon-192.png`, `/icons/icon-512.png` y `/icons/icon-maskable-512.png` (`purpose: 'maskable'`, con margen de seguridad del 20 %).
- Los PNG se generan una vez desde el `Logo` de Pulse con `scripts/generate-icons.mjs` (`sharp`, que ya viene con Next) y se versionan en `apps/web/public/icons/`. `apple-touch-icon` se declara en `metadata.icons`.
- Sin Service Worker (req. 7.2): queda como trade-off en el README.

## 8. Usernames reservados (req. 8)

- `@tc/shared` exporta `RESERVED_USERNAMES` y el esquema de username agrega un `refine` que la rechaza sin distinguir mayúsculas ("This username is reserved."). Como el registro de la web y el DTO de la API usan el mismo esquema/lista, el error aparece en el campo antes de enviar y la API lo valida igual (`VALIDATION_ERROR`, `fields.username`).
- Las cuentas del seed no usan nombres reservados.

## Testing

| Área                 | Tests                                                                                                                                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Like accesible       | Unitario de `likeLabel`; integración de `LikeButton` (nombre accesible cambia con el like optimista)                                                                                                                   |
| Skip link / h2       | Integración de `AppShell` (primer enfocable, apunta a `#main-content`) y `Timeline` (`h2` accesible)                                                                                                                   |
| Anunciador           | Integración: publicar, borrar y seguir anuncian en `live-announcer`; un mensaje repetido se vuelve a anunciar                                                                                                          |
| Sugerencias API      | Integración: excluye propia y seguidas, orden por seguidores y username, `limit` por defecto y máximo, 400 con `limit` inválido, 401 sin sesión                                                                        |
| Who to follow        | Integración (MSW): carga, error con Retry, vacío oculto, seguir marca "Following"                                                                                                                                      |
| Atajos               | Integración: `j`/`k` mueven el foco, `l` da like, `n` abre el diálogo, `/` va a la búsqueda, `?` abre la ayuda; se ignoran en inputs, con modificadores y con un diálogo abierto. E2E: `j` `j` `l` en el timeline real |
| PWA                  | E2E: `/manifest.webmanifest` responde con nombre, `start_url` e íconos existentes                                                                                                                                      |
| Usernames reservados | Unitario del esquema compartido; integración de la API (400 en el campo); integración del formulario                                                                                                                   |
