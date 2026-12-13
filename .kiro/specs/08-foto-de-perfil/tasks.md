# Tareas — 08 Foto de perfil

Rama `feat/edit-profile`. La primera versión (`65fd62f`) se escribió antes que esta spec; la auditoría encontró huecos (sin límite de tamaño, archivos huérfanos, sin tests) y las tareas 2–4 los cierran.

- [x] 1. Columna, endpoint y diálogo (primera versión)
  - Migración `user_avatar`, `PATCH /api/users/me/avatar`, `avatarUrl` en el perfil, sección "Photo" del diálogo.
  - _Requisitos: 1.1, 2.1_

- [x] 2. API robusta y avatar en todas las respuestas
  - Interceptor compartido con límite de 5 MB, transacción con `FOR UPDATE` y limpieza de archivos, `avatarUrl` en sesión, posts, búsqueda y listas, Swagger. Tests de integración y unitarios.
  - _Requisitos: 1.1–1.6_

- [x] 3. Foto en toda la web
  - `Avatar` con `avatarUrl` en posts, compositor y listas; decorativo. Tests.
  - _Requisitos: 2.6_

- [x] 4. Diálogo: cliente tipado, validación y reintento
  - `uploadAvatar` tipado, validación por tipo y tamaño, `InlineAlert`, reintento sin re-subir, refresco del perfil. Tests.
  - _Requisitos: 2.2–2.5_
