# Diseño — 08 Foto de perfil

## API

- Columna `users.avatar_path` (nullable, migración `user_avatar`): nombre del archivo (`uuid.ext`) en el `StorageService` de `06`, servido por `/api/media/:file`. `mediaUrl(name)` arma la URL pública para posts y avatares.
- `createImageUploadInterceptor(field)` (en `media/`) es el interceptor de multer con el límite de 5 MB y la traducción del 413 a 400 `IMAGE_TOO_LARGE`; lo usan los posts (`image`) y el avatar (`avatar`).
- `UsersService.updateAvatar(userId, buffer)`: valida el tipo por _magic bytes_, guarda el archivo y en una transacción bloquea la fila del usuario (`SELECT … FOR UPDATE`) para leer el avatar anterior y escribir el nuevo. Si la transacción falla, borra el archivo nuevo; si sale bien, el anterior. El bloqueo evita que dos subidas simultáneas lean el mismo "anterior" y dejen un huérfano.
- `avatarUrl: string | null` en `UserProfileResponse`, `CurrentUserResponse`, `UserSummaryResponse` y `TweetAuthorResponse`. Siempre presente (no opcional) para que el cliente no tenga que distinguir "ausente" de "sin foto".

## Web

- `uploadAvatar(file)` en `profiles-api.ts` con el cliente tipado (pasa por el middleware de 401) y `bodySerializer` con `FormData`.
- `EditProfileDialog`: sección "Photo" con vista previa (`URL.createObjectURL`, liberada al cambiar o cerrar); valida contra `LIMITS.imageMimeTypes` y `LIMITS.imageMaxBytes`; errores en `InlineAlert`. La foto se sube antes del texto; al subirla se descarta el archivo pendiente, así un reintento solo guarda el texto. Al terminar, `router.refresh()` (la cabecera del perfil es SSR) e invalidación de las queries.
- `Avatar` recibe `avatarUrl`: con foto renderiza la imagen recortada al mismo tamaño; sin foto, las iniciales. Es decorativo en ambos casos (`alt=""`, `aria-hidden`) porque el nombre siempre está al lado.

## Testing

| Área     | Tests                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Endpoint | Integración: subir, reemplazar (borra el anterior), sin archivo, tipo falso, más de 5 MB, campo equivocado, 401; `avatarUrl` en perfil, sesión, timeline, posts del perfil, búsqueda y listas |
| Servicio | Unitario: falla de la base borra el nuevo y conserva el anterior; falla al borrar el anterior no rompe; tipo inválido no guarda                                                               |
| Avatar   | Unitario: foto, `null` e iniciales; decorativo                                                                                                                                                |
| Diálogo  | Integración (MSW): vista previa y subida, SVG y más de 5 MB rechazados antes de subir, error de la API, reintento sin re-subir                                                                |
| Timeline | Integración: foto del autor y fallback a iniciales                                                                                                                                            |
