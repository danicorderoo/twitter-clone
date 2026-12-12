# Diseño — 01 Autenticación

## Modelo

`User` y `Session` según `.kiro/steering/tech.md`. Migración `init_users_sessions`.

## Componentes de la API

| Pieza                      | Responsabilidad                                                                                                                                    |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PasswordService`          | `hash()` y `verify()` con `@node-rs/argon2` (argon2id).                                                                                            |
| `SessionsService`          | `create(userId)` → genera token (`randomBytes(32)`), guarda `sha256(token)` y `expiresAt`, devuelve el token; `findValid(token)`; `revoke(token)`. |
| `AuthService`              | `register`, `login`, `logout`; normaliza email/username; traduce `P2002` según el campo (`EMAIL_TAKEN` / `USERNAME_TAKEN`).                        |
| `AuthController`           | Setea y limpia la cookie `sid`; `@Throttle` en login.                                                                                              |
| `SessionGuard` (APP_GUARD) | Lee `req.cookies.sid`, valida con `SessionsService`, adjunta `req.user`; respeta `@Public()`.                                                      |
| `@CurrentUser()`           | Decorador de parámetro con `AuthUser { id, username }`.                                                                                            |

## Secuencia: login

```mermaid
sequenceDiagram
  participant W as Web
  participant A as API
  participant DB as Postgres
  W->>A: POST /api/auth/login {email, password}
  A->>DB: SELECT user WHERE email
  A->>A: argon2.verify(hash, password)
  alt credenciales inválidas
    A-->>W: 401 INVALID_CREDENTIALS
  else ok
    A->>DB: INSERT session(token_hash, expires_at)
    A-->>W: 200 user + Set-Cookie sid=<token>; HttpOnly; SameSite=Lax
  end
```

Para no revelar si el email existe por tiempo de respuesta, cuando el usuario no existe se verifica igual contra un hash ficticio.

## Web

- Páginas `(auth)/login` y `(auth)/register` con formularios controlados, validación con los esquemas de `@tc/shared` y errores del servidor por campo.
- `src/proxy.ts` (Next 16 renombró `middleware.ts` a `proxy.ts`): rutas privadas = todo lo que no sea `/login`, `/register`, assets; sin cookie `sid` → `/login`; con cookie en `/login|/register|/` → `/home`. Si la API recibe una cookie inválida o vencida, el 401 la expira, así el proxy no la toma por una sesión.
- `useLogout()` → `POST /api/auth/logout` + limpiar caché de TanStack Query + `router.replace('/login')`.
- Interceptor de `openapi-fetch`: ante 401 → `/login`.
- `data-testid`: `login-email`, `login-password`, `login-submit`, `register-*`, `logout-button`, `form-error`.

## Tests

- Unit: `PasswordService`, `SessionsService` (hash, vencimiento), validaciones de los DTOs.
- Integración: todos los criterios de 1–4 (incluye 409 por campo, 401 genérico, 429, sesión vencida, token reutilizado tras logout).
- Front (Vitest + MSW): login exitoso redirige; error de credenciales se muestra; validación de registro.
- E2E (Playwright): registro → `/home` → logout → `/login` → login → `/home`.
