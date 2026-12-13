# Requisitos — 08 Foto de perfil

Extiende el avatar con iniciales de `04` (requisito 3.1) con una foto subida por la persona. El avatar con iniciales sigue siendo el valor por defecto. Reusa el almacenamiento y la validación de imágenes de `06`.

## 1. Subir la foto (API)

1. WHEN un usuario con sesión envía `PATCH /api/users/me/avatar` (multipart, campo `avatar`) con un JPEG, PNG, WebP o GIF de hasta 5 MB THE SYSTEM SHALL guardarlo y responder 200 con su perfil y `avatarUrl`.
2. IF falta el archivo o su tipo real (bytes iniciales) no es una imagen permitida THEN THE SYSTEM SHALL responder 400 `INVALID_IMAGE` sin guardar nada.
3. IF el archivo supera 5 MB THEN THE SYSTEM SHALL responder 400 `IMAGE_TOO_LARGE` sin leerlo entero en memoria.
4. WHEN el usuario reemplaza su foto THE SYSTEM SHALL borrar el archivo anterior.
5. IF falla la escritura en la base THEN THE SYSTEM SHALL borrar el archivo recién guardado.
6. THE SYSTEM SHALL incluir `avatarUrl` (`null` si no subió foto) en toda respuesta que muestre una cuenta: perfil, sesión, autor de los posts, búsqueda y listas de seguidores.

## 2. Foto en la web

1. WHEN el usuario elige una foto en "Edit profile" THE SYSTEM SHALL mostrar una vista previa y subirla recién al guardar.
2. IF la foto no es JPEG, PNG, WebP o GIF, o supera 5 MB, THEN THE SYSTEM SHALL avisarlo junto al campo, antes de subir, de forma que lo anuncie un lector de pantalla.
3. IF la API rechaza la foto THEN THE SYSTEM SHALL mostrar el motivo, no guardar el resto del formulario y mantener el diálogo abierto.
4. IF la foto se subió pero falla el guardado del nombre o la bio THEN THE SYSTEM SHALL no volver a subir la foto al reintentar.
5. WHEN se guarda THE SYSTEM SHALL mostrar la foto nueva en el perfil sin recargar la página.
6. WHERE una cuenta tiene foto THE SYSTEM SHALL mostrarla en lugar de las iniciales en el perfil, los posts, el compositor, la búsqueda y las listas.
