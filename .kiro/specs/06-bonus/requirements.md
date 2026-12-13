# Requisitos — 06 Bonus

## 1. Docker de todo el stack

1. WHEN se ejecuta `docker compose up --build` en un clon limpio con `.env` copiado del ejemplo THE SYSTEM SHALL levantar base, API (con migraciones aplicadas) y web, accesibles en `http://localhost:3000`.
2. WHEN se ejecuta `docker compose run --rm api pnpm db:seed` THE SYSTEM SHALL cargar los datos de ejemplo.

## 2. Imágenes en tweets

1. WHEN un usuario crea un tweet con una imagen (multipart, campo `image`) JPEG, PNG, WebP o GIF de hasta 5 MB THE SYSTEM SHALL guardarla y devolver el tweet con `imageUrl`.
2. IF el archivo supera 5 MB o su tipo real (bytes iniciales) no es una imagen permitida THEN THE SYSTEM SHALL responder 400 sin crear el tweet.
3. THE SYSTEM SHALL permitir tweets con imagen y texto vacío solo si hay imagen; sin imagen, el texto sigue siendo obligatorio.
4. WHEN se borra un tweet con imagen THE SYSTEM SHALL borrar también el archivo.
5. THE SYSTEM SHALL servir las imágenes en `/api/media/:file` con cabeceras de caché largas.
6. WHEN el usuario adjunta una imagen en el compositor THE SYSTEM SHALL mostrar una vista previa con opción de quitarla antes de publicar.

## 3. (Opcional) Tiempo real: posts nuevos en vivo

1. WHILE hay una sesión abierta en la web THE SYSTEM SHALL mantener una conexión SSE con `GET /api/events`; sin sesión, el endpoint responde 401.
2. WHEN una cuenta publica un post THE SYSTEM SHALL enviar un evento `post` (`{ id, authorId }`) a sus seguidores conectados, y a nadie más (ni al autor ni a quien no la sigue).
3. WHILE la pestaña "Following" está abierta y llegaron posts que todavía no están en el timeline THE SYSTEM SHALL mostrar arriba un botón "Show N posts" (N = posts distintos); al tocarlo, carga el timeline desde el principio, vuelve arriba y el botón desaparece.
4. WHILE la pestaña activa es "For you" THE SYSTEM SHALL mostrar en la pestaña "Following" la cantidad de posts nuevos.
5. THE SYSTEM SHALL anunciar la llegada de posts nuevos a los lectores de pantalla sin mover el foco.
6. THE SYSTEM SHALL enviar un latido cada 25 s para que los proxies no corten la conexión, y la web SHALL reconectarse sola si se corta. Los eventos ocurridos mientras estaba desconectada no se recuperan: el timeline se pone al día al recargar o al volver a la pestaña.
