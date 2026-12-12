# Requisitos — 01 Autenticación

Auth propia (sin proveedores externos): registro, login, logout y protección de rutas.

## 1. Registro

**Historia:** como visitante, quiero crear una cuenta con email y contraseña para usar la app.

1. WHEN un visitante envía `POST /api/auth/register` con email, username, nombre visible y contraseña válidos THE SYSTEM SHALL crear el usuario, abrir una sesión y responder 201 con el usuario (sin hash de contraseña) y la cookie de sesión.
2. THE SYSTEM SHALL guardar email y username en minúsculas y la contraseña solo como hash argon2id.
3. IF el email ya está registrado THEN THE SYSTEM SHALL responder 409 con código `EMAIL_TAKEN`.
4. IF el username ya está en uso (sin distinguir mayúsculas) THEN THE SYSTEM SHALL responder 409 con código `USERNAME_TAKEN`.
5. IF algún campo es inválido (email mal formado, username fuera de 3–15 caracteres alfanuméricos o `_`, contraseña de menos de 8 caracteres, nombre vacío o de más de 50) THEN THE SYSTEM SHALL responder 400 indicando los campos.

## 2. Login

1. WHEN un visitante envía `POST /api/auth/login` con credenciales correctas THE SYSTEM SHALL abrir una sesión nueva y responder 200 con el usuario y la cookie.
2. IF el email no existe o la contraseña es incorrecta THEN THE SYSTEM SHALL responder 401 con el mismo código `INVALID_CREDENTIALS` en ambos casos.
3. IF una misma IP supera 5 intentos de login por minuto THEN THE SYSTEM SHALL responder 429.

## 3. Sesión

1. THE SYSTEM SHALL emitir la sesión como cookie `sid` `httpOnly`, `SameSite=Lax`, con vencimiento de `SESSION_TTL_DAYS` días, guardando en la base solo el hash del token.
2. WHEN se pide `GET /api/auth/me` con una sesión válida THE SYSTEM SHALL responder 200 con el usuario actual.
3. IF la cookie falta, no corresponde a una sesión o la sesión venció THEN THE SYSTEM SHALL responder 401 en cualquier endpoint protegido.
4. WHERE un endpoint está marcado como público THE SYSTEM SHALL atenderlo sin sesión.

## 4. Logout

1. WHEN un usuario autenticado envía `POST /api/auth/logout` THE SYSTEM SHALL borrar la sesión de la base, expirar la cookie y responder 204.
2. WHEN se reutiliza el token de una sesión cerrada THE SYSTEM SHALL responder 401.

## 5. Web

1. WHEN un visitante se registra o inicia sesión desde `/register` o `/login` THE SYSTEM SHALL redirigirlo a `/home`.
2. WHEN un visitante sin sesión entra a una ruta privada THE SYSTEM SHALL redirigirlo a `/login`.
3. WHEN un usuario con sesión entra a `/login` o `/register` THE SYSTEM SHALL redirigirlo a `/home`.
4. WHEN la API responde 401 a una acción del usuario THE SYSTEM SHALL redirigirlo a `/login`.
5. THE SYSTEM SHALL mostrar los errores de validación y de credenciales junto al formulario, sin perder lo escrito.
