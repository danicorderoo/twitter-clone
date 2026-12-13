# Requisitos — 09 "For you", "Following" y posts virales

## Introducción

Hoy `/home` tiene un encabezado "Home" y un solo timeline cronológico (posts propios y de las cuentas seguidas). La spec 07 dejó afuera las pestañas "For you / Following" porque requerían ranking; esta spec agrega ese ranking y lo usa en dos lugares:

- **Pestañas en lugar del encabezado "Home"**: "For you" (posts recientes de toda Pulse, ordenados por interés) y "Following" (el timeline cronológico de siempre).
- **Recuadro de posts virales** en la columna derecha, "Trending on Pulse": los posts que más likes recibieron en las últimas 24 horas. En mobile, donde no hay columna derecha, aparece en `/search` mientras no se escribió nada.

Sin servicios externos ni aprendizaje automático: el ranking es una fórmula sobre los datos que ya existen (likes y antigüedad), calculada en Postgres. Siguen fuera de alcance la página de detalle de un post, el ranking personalizado por intereses y las tendencias por tema o hashtag.

El texto visible va en inglés (Pulse es un producto anglo parlante); esta documentación, en español.

## Glosario

- **Puntaje "For you"**: `(likes + 1) / (horas de antigüedad + 2) ^ 1.5`. Sube con los likes y baja con el tiempo, así un post nuevo sin likes compite con uno viejo con muchos.
- **Instante de referencia (`asOf`)**: el momento en que se pidió la primera página de "For you". Las páginas siguientes calculan el puntaje contra ese mismo instante, así el orden no se mueve mientras se scrollea.
- **Post viral**: post con al menos un like en las últimas 24 horas, ordenado por cuántos likes recibió en esa ventana.

## Requisitos

### 1. Feed "For you" (API)

1. WHEN un usuario autenticado pide `GET /api/feed/for-you` THE SYSTEM SHALL responder los posts de los últimos 7 días de cualquier cuenta (incluidas la propia y las seguidas), ordenados por puntaje "For you" descendente y luego por `id`, en páginas del tamaño estándar.
2. THE SYSTEM SHALL paginar por cursor con el puntaje calculado contra el instante de referencia de la primera página; los posts publicados después de ese instante no aparecen en esa recorrida.
3. THE SYSTEM SHALL responder cada post con el mismo formato del timeline (`likedByMe`, `isMine`, autor con `avatarUrl`).
4. IF el cursor no es válido THEN THE SYSTEM SHALL responder 400 con código `INVALID_CURSOR`, como el resto de los listados paginados.

### 2. Posts virales (API)

1. WHEN un usuario autenticado pide `GET /api/tweets/trending?limit=` THE SYSTEM SHALL responder hasta `limit` posts (por defecto 3, máximo 10) con al menos un like en las últimas 24 horas, ordenados por cantidad de likes recibidos en esa ventana, luego por `likeCount` total y luego por fecha más reciente.
2. THE SYSTEM SHALL incluir en cada post el formato del timeline más `recentLikes`, la cantidad de likes de las últimas 24 horas.
3. IF `limit` no es un entero entre 1 y 10 THEN THE SYSTEM SHALL responder 400 con código `VALIDATION_ERROR`.

### 3. Pestañas en `/home`

1. THE SYSTEM SHALL reemplazar el encabezado "Home" por dos pestañas, "For you" y "Following", fijas arriba del contenido, con la semántica de pestañas (`tablist`, `tab`, `tabpanel`) y el `h1` "Home" solo para lectores de pantalla.
2. WHEN el usuario elige una pestaña THE SYSTEM SHALL mostrar su feed (con scroll infinito, esqueleto, error con reintento y estado vacío propios) y volver al principio de la lista.
3. THE SYSTEM SHALL recordar la última pestaña elegida en ese navegador y abrir "For you" la primera vez.
4. THE SYSTEM SHALL permitir cambiar de pestaña con las flechas izquierda y derecha cuando una pestaña tiene el foco.
5. WHEN el usuario publica desde `/home` THE SYSTEM SHALL mostrar el post nuevo arriba de la pestaña abierta, en cualquiera de las dos.
6. THE SYSTEM SHALL mantener en las dos pestañas los atajos `j`/`k`/`l`, los likes optimistas y el borrado de posts propios.

### 4. Recuadro "Trending on Pulse"

1. WHILE el viewport es desktop (`lg`) THE SYSTEM SHALL mostrar en la columna derecha, entre la búsqueda y "Who to follow", un recuadro "Trending on Pulse" con hasta 3 posts virales: autor, texto en hasta 3 líneas, si tiene imagen y sus likes de las últimas 24 horas.
2. WHEN el usuario toca un post del recuadro THE SYSTEM SHALL llevarlo al perfil de su autor (Pulse no tiene página de detalle de un post).
3. THE SYSTEM SHALL cargar el recuadro con su propia consulta: mientras carga muestra un esqueleto; si falla muestra un error con "Retry" sin afectar al resto de la pantalla; si no hay posts virales no se muestra.
4. WHILE el viewport es mobile THE SYSTEM SHALL no pedir los posts virales desde la columna derecha.
5. WHEN el usuario abre `/search` sin haber escrito nada THE SYSTEM SHALL mostrar los posts virales en la página, en cualquier tamaño de pantalla; al escribir, se reemplazan por los resultados.

### 5. Coherencia

1. WHEN el usuario da like, borra un post o sigue a una cuenta THE SYSTEM SHALL reflejarlo en las dos pestañas y en el recuadro sin recargar (los likes del recuadro cuentan como likes de las últimas 24 horas).
2. THE SYSTEM SHALL no mostrar un mismo post dos veces en "For you" aunque su puntaje cambie entre páginas.

### 6. Datos de ejemplo

1. THE SYSTEM SHALL repartir en el seed las fechas de los likes entre la publicación del post y el momento del seed, así "Trending on Pulse" y "For you" tienen contenido apenas se corre `pnpm db:setup`.
