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

## 3. (Opcional) Tiempo real

1. WHILE el usuario está en `/home` THE SYSTEM SHALL recibir por SSE (`GET /api/timeline/stream`) avisos de tweets nuevos de las cuentas que sigue y mostrar un botón "Ver N tweets nuevos" que los carga sin perder la posición.
