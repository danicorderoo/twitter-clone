# language: es
# Escenarios de aceptación. Cada tag @<spec>-<req> apunta a un requisito de .kiro/specs/.

Característica: Autenticación (01)

  @01-1.1
  Escenario: Registro exitoso deja la sesión abierta
    Dado que no existe una cuenta con el email "nuevo@pulse.test"
    Cuando me registro con email "nuevo@pulse.test", usuario "nuevo" y una contraseña válida
    Entonces quedo con la sesión iniciada
    Y veo mi página de inicio

  @01-1.3 @01-1.4
  Esquema del escenario: Registro con datos ya usados
    Dado que existe la cuenta "ana@pulse.test" con usuario "ana"
    Cuando me registro con email "<email>" y usuario "<usuario>"
    Entonces se me informa que <campo> ya está en uso

    Ejemplos:
      | email              | usuario | campo                 |
      | ana@pulse.test   | otro    | el email              |
      | otro@pulse.test  | ANA     | el nombre de usuario  |

  @01-2.2
  Escenario: Login con credenciales incorrectas no revela cuál falló
    Cuando inicio sesión con un email inexistente
    Y luego con un email existente y una contraseña incorrecta
    Entonces en ambos casos veo el mismo mensaje "Invalid email or password"

  @01-4.2
  Escenario: Después del logout la sesión anterior no sirve
    Dado que inicié sesión
    Cuando cierro sesión
    Y intento usar la sesión anterior
    Entonces se me pide iniciar sesión

  @01-5.2
  Escenario: Las rutas privadas requieren sesión
    Dado que no inicié sesión
    Cuando entro a la página de inicio
    Entonces soy redirigido al login

Característica: Tweets y timeline (02)

  Antecedentes:
    Dado que inicié sesión como "ana"

  @02-1.1 @02-1.2
  Esquema del escenario: Límite de 280 caracteres
    Cuando publico un tweet de <largo> caracteres
    Entonces <resultado>

    Ejemplos:
      | largo | resultado                        |
      | 1     | el tweet aparece en mi timeline  |
      | 280   | el tweet aparece en mi timeline  |
      | 281   | no puedo publicarlo              |
      | 0     | no puedo publicarlo              |

  @02-2.2
  Escenario: No puedo borrar un tweet ajeno
    Dado que "beto" publicó un tweet
    Cuando intento borrar el tweet de "beto"
    Entonces se me informa que no tengo permiso
    Y el tweet sigue existiendo

  @02-3.1
  Escenario: El timeline muestra lo mío y lo de quienes sigo
    Dado que sigo a "beto" y no sigo a "carla"
    Y que "beto", "carla" y yo publicamos un tweet cada uno
    Cuando veo mi timeline
    Entonces veo mi tweet y el de "beto", del más nuevo al más viejo
    Y no veo el tweet de "carla"

  @02-3.4
  Escenario: La paginación no repite ni saltea tweets
    Dado que hay 45 tweets en mi timeline, algunos con la misma hora
    Cuando recorro el timeline hasta el final
    Entonces veo los 45 tweets exactamente una vez

Característica: Grafo social (03)

  Antecedentes:
    Dado que inicié sesión como "ana"

  @03-1.3
  Escenario: Seguir dos veces no duplica
    Dado que "beto" tiene 0 seguidores
    Cuando sigo a "beto" dos veces
    Entonces "beto" tiene 1 seguidor

  @03-1.4
  Escenario: No puedo seguirme a mí misma
    Cuando intento seguir a "ana"
    Entonces se me informa que no puedo seguirme

  @03-2.3
  Escenario: Likes concurrentes mantienen el contador
    Dado que "beto" publicó un tweet con 0 likes
    Cuando doy like al tweet 5 veces al mismo tiempo
    Entonces el tweet tiene 1 like

  @03-4.1
  Escenario: Seguir es instantáneo y se revierte si falla
    Dado que el servidor va a fallar
    Cuando toco "Seguir" en el perfil de "beto"
    Entonces el botón cambia a "Siguiendo" al instante
    Y luego vuelve a "Seguir" con un aviso de error

Característica: Perfiles y búsqueda (04)

  Antecedentes:
    Dado que inicié sesión como "ana"

  @04-2.2
  Escenario: Bio demasiado larga
    Cuando edito mi bio con 161 caracteres
    Entonces se me informa que la bio es demasiado larga

  @04-4.1 @04-4.2
  Escenario: Buscar usuarios por nombre o usuario
    Dado que existen "martina" (Martina López), "tinchoo" (Martín Pérez) y "carla" (Carla Ruiz)
    Cuando busco "mart"
    Entonces veo primero a "martina" y luego a "tinchoo"
    Y no veo a "carla"

Característica: Seed (05)

  @05-1.3
  Escenario: El usuario demo ve contenido apenas entra
    Dado que corrí el seed
    Cuando inicio sesión con "demo@pulse.test" y "Demo12345"
    Entonces mi timeline tiene tweets

  @05-1.4
  Escenario: Correr el seed dos veces deja la misma base
    Dado que corrí el seed
    Cuando lo corro de nuevo
    Entonces la base tiene exactamente los mismos usuarios, posts, follows y likes

Característica: Navegación responsive (05)

  @05-2.1
  Escenario: En mobile la navegación está abajo y se publica con el botón flotante
    Dado que inicié sesión en una pantalla de 375 px de ancho
    Cuando toco el botón flotante "New post"
    Y escribo "Hello from my phone" y toco "Post"
    Entonces el modal se cierra
    Y el post aparece primero en mi timeline
    Y la barra inferior tiene Home, Search y Profile, cada una de al menos 44 px de alto

  @05-2.2
  Escenario: En tablet la navegación es una columna de íconos
    Dado que inicié sesión en una pantalla de 768 px de ancho
    Entonces veo la navegación como una columna de íconos de 88 px
    Y no veo la columna derecha

  @05-2.3
  Escenario: En desktop la búsqueda vive en la columna derecha
    Dado que inicié sesión en una pantalla de 1280 px de ancho
    Cuando escribo "nav tester" en la búsqueda de la columna derecha y presiono Enter
    Entonces estoy en "/search?q=nav%20tester" con el término ya buscado

Característica: Imágenes en posts (06)

  @06-2.1 @06-2.6
  Escenario: Publicar un post con imagen
    Dado que inicié sesión
    Cuando adjunto "pixel.png" en el compositor
    Entonces veo la vista previa y puedo publicar aunque no escriba texto
    Cuando toco "Post"
    Entonces el post aparece primero en mi timeline con la imagen

  @06-2.2
  Escenario: Un archivo que no es una imagen se rechaza
    Dado que inicié sesión
    Cuando publico un archivo de texto renombrado como "evil.png"
    Entonces la API responde 400 "INVALID_IMAGE" y no se crea el post

  @06-2.4
  Escenario: Borrar un post borra su imagen
    Dado que publiqué un post con imagen
    Cuando lo borro
    Entonces su imagen ya no está en "/api/media"

Característica: Posts nuevos en vivo (06)

  @06-3.2 @06-3.3 @06-3.5
  Escenario: Llega un post de una cuenta que sigo
    Dado que sigo a "ana" y tengo abierta la pestaña "Following"
    Cuando "ana" publica un post
    Entonces sin recargar veo arriba el botón "Show 1 post"
    Y un lector de pantalla anuncia "1 new post"
    Cuando toco "Show 1 post"
    Entonces el post de "ana" aparece primero y el botón desaparece

  @06-3.2
  Escenario: Un post de alguien que no sigo no llega
    Dado que no sigo a "beto" y tengo abierta la pestaña "Following"
    Cuando "beto" publica un post
    Entonces no aparece ningún botón de posts nuevos

  @06-3.4
  Escenario: En "For you", la pestaña "Following" lleva la cuenta
    Dado que sigo a "ana" y tengo abierta la pestaña "For you"
    Cuando "ana" publica dos posts
    Entonces la pestaña "Following" muestra "2"
    Cuando abro "Following"
    Entonces los dos posts ya están en el timeline y la cuenta desaparece

  @06-3.1
  Escenario: Sin sesión no hay eventos en vivo
    Cuando pido "GET /api/events" sin sesión
    Entonces la API responde 401 "UNAUTHORIZED"

Característica: Pulido inspirado en X (07)

  @07-1.1
  Escenario: El like se anuncia con su contador
    Dado que veo un post con 2 likes que no likeé
    Entonces su botón de like se llama "Like post, 2 likes"
    Cuando le doy like
    Entonces el botón se llama "Unlike post, 3 likes"

  @07-2.1
  Escenario: Saltar al contenido con el teclado
    Dado que inicié sesión y estoy en "/home"
    Cuando presiono Tab por primera vez
    Entonces veo el link "Skip to content"
    Cuando lo activo
    Entonces el foco queda en el contenido principal

  @07-3.2
  Escenario: En mobile con notch la navegación no queda debajo del indicador de inicio
    Dado que uso Pulse en un teléfono con notch
    Entonces la barra inferior y el botón de publicar se separan del borde por la safe area
    Y el contenido termina por encima de la barra

  @07-4.2 @07-4.3 @07-4.4
  Escenario: Las acciones confirmadas se anuncian sin mover el foco
    Dado que uso un lector de pantalla
    Cuando publico un post y la API lo confirma
    Entonces se anuncia "Your post was sent."
    Cuando lo borro y la API lo confirma
    Entonces se anuncia "Post deleted."
    Cuando sigo a "@ana" y la API lo confirma
    Entonces se anuncia "You followed @ana."

  @07-5.1 @07-5.4 @07-5.6
  Escenario: Sugerencias de cuentas para seguir
    Dado que inicié sesión en una pantalla de 1280 px de ancho
    Y no sigo a "@ana", que es la cuenta con más seguidores
    Entonces la columna derecha muestra "Who to follow" con "@ana" primera
    Y no me muestra a mí ni a cuentas que ya sigo
    Cuando toco "Follow" en "@ana"
    Entonces su fila muestra "Following" y sus posts llegan a mi timeline

  @07-5.3
  Escenario: Un límite de sugerencias inválido se rechaza
    Cuando pido "/api/users/suggestions?limit=11"
    Entonces responde 400 con código "VALIDATION_ERROR" en el campo "limit"

  @07-5.5
  Escenario: Si fallan las sugerencias, el resto de la pantalla sigue andando
    Dado que la API de sugerencias responde con error
    Entonces el módulo "Who to follow" muestra un error con "Retry"
    Y el timeline y la búsqueda funcionan normalmente

  @07-6.1 @07-6.2
  Escenario: Recorrer el timeline con el teclado
    Dado que estoy en "/home" con posts en el timeline
    Cuando presiono "j" dos veces
    Entonces el segundo post tiene el foco y está a la vista
    Cuando presiono "l"
    Entonces ese post queda con like

  @07-6.3 @07-6.4
  Escenario: Publicar y buscar con el teclado
    Dado que estoy en "/home" en una pantalla de 1280 px de ancho
    Cuando presiono "n"
    Entonces se abre el diálogo "New post"
    Cuando lo cierro y presiono "/"
    Entonces el foco queda en la búsqueda de la columna derecha

  @07-6.5 @07-6.6
  Escenario: Ayuda de atajos y atajos ignorados al escribir
    Dado que estoy en "/home"
    Cuando presiono "?"
    Entonces se abre el diálogo "Keyboard shortcuts"
    Cuando lo cierro y escribo "j" en el compositor
    Entonces el compositor contiene "j" y el foco no se mueve

  @07-7.1
  Escenario: Pulse se puede instalar
    Cuando pido "/manifest.webmanifest"
    Entonces responde con nombre "Pulse", start_url "/home" e íconos de 192 y 512 px

  @07-7.2
  Escenario: Pulse no registra un Service Worker
    Dado que abrí Pulse en el navegador
    Entonces no hay ningún Service Worker registrado

  @07-8.1 @07-8.2
  Escenario: No se puede registrar un username reservado
    Dado que estoy en "/register"
    Cuando completo el formulario con el username "Search"
    Entonces veo "This username is reserved." junto al campo username
    Y no se crea la cuenta

Característica: Foto de perfil (08)

  @08-1.1 @08-2.1 @08-2.5
  Escenario: Subir una foto de perfil
    Dado que estoy en mi perfil
    Cuando abro "Edit profile", elijo una foto PNG y guardo
    Entonces veo mi foto en la cabecera del perfil sin recargar
    Y mis posts muestran la foto en lugar de las iniciales

  @08-1.4
  Escenario: Reemplazar la foto borra la anterior
    Dado que ya tengo una foto de perfil
    Cuando subo otra
    Entonces la anterior ya no está en "/api/media"

  @08-2.2
  Escenario: Una foto inválida se avisa antes de subir
    Dado que abrí "Edit profile"
    Cuando elijo un archivo SVG
    Entonces veo "Choose a JPEG, PNG, GIF or WebP image."
    Y no se sube nada

  @08-2.4
  Escenario: Reintentar después de un error no vuelve a subir la foto
    Dado que elegí una foto y el guardado del nombre falló
    Cuando vuelvo a tocar "Save"
    Entonces se guarda el nombre y la foto se subió una sola vez

Característica: For you, Following y posts virales (09)

  @09-1.1 @09-3.1 @09-3.3
  Escenario: "For you" es la pestaña inicial
    Dado que inicié sesión por primera vez en este navegador
    Cuando entro a "/home"
    Entonces veo las pestañas "For you" y "Following" en lugar del título "Home"
    Y "For you" está elegida y muestra posts de cuentas que no sigo

  @09-3.2 @09-3.3
  Escenario: Cambiar a "Following" y que se recuerde
    Dado que estoy en "/home" con "For you" elegida
    Cuando elijo "Following"
    Entonces veo solo mis posts y los de las cuentas que sigo, del más nuevo al más viejo
    Cuando recargo la página
    Entonces "Following" sigue elegida

  @09-3.4
  Escenario: Cambiar de pestaña con el teclado
    Dado que la pestaña "For you" tiene el foco
    Cuando presiono la flecha derecha
    Entonces "Following" queda elegida y con el foco

  @09-1.2 @09-5.2
  Escenario: El orden de "For you" no cambia mientras scrolleo
    Dado que estoy en "For you" y alguien publica un post nuevo
    Cuando scrolleo hasta la página siguiente
    Entonces ese post no aparece en medio de la lista
    Y ningún post aparece dos veces

  @09-3.5
  Escenario: Mi post nuevo aparece en la pestaña abierta
    Dado que estoy en "/home" con "For you" elegida
    Cuando publico "Hola Pulse"
    Entonces "Hola Pulse" aparece primero en "For you"

  @09-2.1 @09-4.1
  Escenario: Posts virales en la columna derecha
    Dado que inicié sesión en una pantalla de 1280 px de ancho
    Y el post de "@ana" recibió 5 likes en las últimas 24 horas
    Entonces la columna derecha muestra "Trending on Pulse" con el post de "@ana" primero y "5 likes today"

  @09-4.2
  Escenario: Un post viral lleva al perfil de su autor
    Dado que veo "Trending on Pulse"
    Cuando toco el post de "@ana"
    Entonces estoy en "/ana"

  @09-4.3
  Escenario: Si fallan los posts virales, el resto sigue andando
    Dado que la API de posts virales responde con error
    Entonces "Trending on Pulse" muestra un error con "Retry"
    Y las pestañas y "Who to follow" funcionan normalmente

  @09-4.4 @09-4.5
  Escenario: En mobile, los posts virales están en la búsqueda
    Dado que inicié sesión en una pantalla de 375 px de ancho
    Cuando abro "/search" sin escribir nada
    Entonces veo "Trending on Pulse"
    Cuando escribo "ana"
    Entonces veo los resultados de la búsqueda en lugar de los posts virales

  @09-2.3
  Escenario: Un límite de posts virales inválido se rechaza
    Cuando pido "/api/tweets/trending?limit=0"
    Entonces responde 400 con código "VALIDATION_ERROR" en el campo "limit"

  @09-5.1
  Escenario: Un like se ve en todos lados
    Dado que el post de "@ana" está en "For you" y en "Trending on Pulse"
    Cuando le doy like en "For you"
    Entonces el recuadro muestra un like más hoy para ese post
    Y al elegir "Following" el post aparece con like si sigo a "@ana"

  @09-5.1
  Escenario: Borrar un post viral lo saca del recuadro
    Dado que mi post está en "For you" y en "Trending on Pulse"
    Cuando lo borro
    Entonces desaparece de "For you" y del recuadro sin recargar
    Y el recuadro se completa con el siguiente post viral

  @09-5.2
  Escenario: "For you" no repite un post entre páginas
    Dado que un post ganó likes entre la primera y la segunda página
    Cuando la segunda página lo vuelve a traer
    Entonces aparece una sola vez

  @09-6.1
  Escenario: Hay posts virales apenas se corre el seed
    Dado que corrí "pnpm db:setup"
    Cuando inicio sesión como "demo"
    Entonces "Trending on Pulse" tiene posts

Característica: Respuestas en hilo (11)

  @11-1.1 @11-1.2 @11-6.1 @11-6.2 @11-6.3
  Escenario: Responder desde una tarjeta
    Dado que inicié sesión y veo el post de "ana" en su perfil con 0 respuestas
    Cuando toco el botón de respuesta del post
    Entonces se abre el modal con el post de "ana" y "Replying to @ana"
    Cuando escribo "Agreed!" y toco "Reply"
    Entonces el modal se cierra y el botón dice "Reply, 1 reply"
    Y la respuesta no aparece en el perfil ni en mis feeds

  @11-1.3 @11-1.4
  Escenario: Responder a un post que ya no existe
    Dado que inicié sesión
    Cuando creo un post con un replyToId que no existe
    Entonces la API responde 404 "TWEET_NOT_FOUND" y no se crea nada
    Cuando el replyToId no es un uuid
    Entonces la API responde 400 "VALIDATION_ERROR"

  @11-3.1 @11-5.1 @11-6.3
  Escenario: Responder desde la página del post
    Dado que abro "/ana/status/<id>" de un post que ya tiene una respuesta
    Entonces veo el post destacado con fecha y hora completas, el compositor "Post your reply" y la respuesta
    Cuando escribo "Me too" en el compositor de la página y toco "Reply"
    Entonces "Me too" aparece al final de las respuestas y el contador dice "Reply, 2 replies"

  @11-2.1 @11-6.4
  Escenario: Borrar una respuesta propia
    Dado que respondí al post de "ana" y estoy en su página
    Cuando borro mi respuesta y confirmo
    Entonces sale de la lista y el contador del post baja 1, también al recargar

  @11-2.2 @11-4.3
  Escenario: Borrar un post borra su conversación
    Dado que publiqué un post y "beto" le respondió, y "ana" respondió a "beto"
    Cuando borro mi post
    Entonces las dos respuestas también se borran y el contador de posts de "beto" y de "ana" baja 1

  @11-3.1 @11-5.4
  Escenario: La página muestra los ancestros unidos por una línea
    Dado que "beto" respondió al post de "ana" y yo respondí a "beto"
    Cuando abro la página de mi respuesta
    Entonces veo arriba el post de "ana" y el de "beto", unidos por una línea, y debajo mi respuesta destacada

  @11-5.2
  Escenario: Un post que no existe y una URL con otro username
    Cuando abro la página de un post que no existe
    Entonces veo "This post doesn't exist" y un link a la home
    Cuando abro "/otro/status/<id>" de un post de "ana"
    Entonces la URL se corrige a "/ana/status/<id>" sin recargar

  @11-3.2 @11-3.3
  Escenario: Las respuestas se leen de la más vieja a la más nueva
    Dado que un post tiene 25 respuestas
    Cuando abro su página y bajo hasta el final
    Entonces veo las 25 en orden de llegada, en dos páginas
    Y un cursor inválido en "/api/tweets/<id>/replies" responde 400 "INVALID_CURSOR"

  @11-5.6
  Escenario: Borrar el post destacado vuelve atrás
    Dado que abrí la página de mi post desde mi perfil
    Cuando lo borro y confirmo
    Entonces vuelvo a mi perfil y el post ya no está

  @11-5.3 @11-5.5
  Escenario: Abrir un post desde su tarjeta o desde "Trending on Pulse"
    Dado que inicié sesión en una pantalla de 1280 px de ancho
    Cuando toco un post de "Trending on Pulse"
    Entonces estoy en la página de ese post
    Cuando vuelvo y toco el texto de una tarjeta del timeline
    Entonces estoy en la página de ese post

  @11-6.5
  Escenario: Responder con el teclado
    Dado que inicié sesión y enfoqué un post con "j"
    Cuando presiono "r"
    Entonces se abre el modal en modo respuesta para ese post
    Y "?" lista "Reply to the focused post"

  @11-4.1 @11-4.2
  Escenario: Las respuestas no entran a los feeds ni al aviso en vivo
    Dado que sigo a "ana" y tengo abierta la pestaña "Following"
    Cuando "ana" responde a un post
    Entonces no aparece el botón "Show 1 post" y la respuesta no está en "Following", "For you" ni en su perfil

  @11-7.1
  Escenario: Hay conversaciones apenas se corre el seed
    Dado que corrí "pnpm db:setup"
    Entonces hay 60 respuestas y algunas conversaciones tienen más de un nivel

Característica: Notificaciones (12)

  @12-1.1 @12-1.3 @12-3.1 @12-4.2 @12-4.3 @12-5.1 @12-5.2 @12-5.4
  Escenario: Me siguen, me dan like y me responden
    Dado que inicié sesión como "beto" y tengo abierta la home
    Cuando "ana" me sigue, le da like a mi post y le responde
    Entonces sin recargar la campana de la navegación muestra "3" y se anuncia "Notifications, 3 unread"
    Cuando toco "Notifications"
    Entonces veo "Ana Bello replied to your post", "Ana Bello liked your post" y "Ana Bello followed you", resaltadas
    Y la campana ya no muestra número

  @12-1.2
  Escenario: Una respuesta avisa a la autora del post
    Dado que "beto" publicó un post
    Cuando "ana" le responde "Agreed!"
    Entonces "beto" tiene una notificación "replied to your post" con el texto "Agreed!"

  @12-1.4
  Escenario: Lo propio no se notifica
    Dado que inicié sesión como "ana"
    Cuando le doy like a un post mío y le respondo
    Entonces no tengo notificaciones nuevas

  @12-1.5 @12-3.2
  Escenario: Repetir un like o un follow no duplica la notificación
    Dado que "ana" ya le dio like al post de "beto"
    Cuando vuelve a darle like
    Entonces "beto" sigue teniendo una sola notificación de ese like y no recibe otro aviso en vivo

  @12-1.6
  Escenario: Lo que se deshace se borra
    Dado que "ana" siguió a "beto" y le dio like a su post
    Cuando "ana" deja de seguirlo y quita el like
    Entonces "beto" ya no tiene esas notificaciones
    Cuando "beto" borra un post que tenía likes y respuestas
    Entonces sus notificaciones también se borran

  @12-2.1 @12-2.4
  Escenario: Leer notificaciones por la API
    Dado que tengo 25 notificaciones
    Cuando pido "GET /api/notifications"
    Entonces recibo las 20 más nuevas con actora, post y si están leídas, y un cursor para las otras 5
    Y un cursor inválido responde 400 "INVALID_CURSOR"

  @12-2.2 @12-2.3
  Escenario: Contar y marcar leídas por la API
    Dado que tengo 2 notificaciones posteriores a la última lectura
    Cuando pido "GET /api/notifications/unread-count"
    Entonces recibo { count: 2 }
    Cuando pido "POST /api/notifications/read"
    Entonces responde 204 y el contador queda en 0

  @12-4.1
  Escenario: La campana está en la navegación
    Dado que inicié sesión en una pantalla de 320 px de ancho
    Entonces la barra inferior tiene Home, Search, Notifications y Profile, cada uno de al menos 44 px de alto
    Y desde 1280 px "Notifications" aparece con texto en la columna izquierda

  @12-5.3
  Escenario: Cada notificación lleva a lo suyo
    Dado que estoy en "/notifications"
    Cuando toco un like
    Entonces estoy en la página de mi post
    Cuando vuelvo y toco una respuesta
    Entonces estoy en la página de esa respuesta
    Cuando vuelvo y toco un follow
    Entonces estoy en el perfil de quien me siguió

  @12-5.5
  Escenario: Una notificación nueva con la página abierta
    Dado que estoy en "/notifications"
    Cuando "ana" me sigue
    Entonces "Ana Bello followed you" aparece arriba resaltada y la campana sigue sin número

  @12-5.1
  Escenario: Todavía no tengo notificaciones
    Dado que acabo de registrarme
    Cuando abro "/notifications"
    Entonces veo "No notifications yet"

  @12-6.1 @12-6.2
  Escenario: Hay notificaciones apenas se corre el seed
    Dado que corrí "pnpm db:setup"
    Cuando inicio sesión como "demo"
    Entonces la campana muestra "5" y "/notifications" tiene likes, respuestas y follows
