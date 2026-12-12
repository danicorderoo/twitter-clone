# Tareas — 01 Autenticación

- [x] 1. Modelos `User` y `Session`
  - Skill `cambio-de-esquema`; migración `init_users_sessions`; factories de test.
  - _Requisitos: 1.2, 3.1_

- [x] 2. Hash de contraseñas y sesiones
  - `PasswordService` y `SessionsService` con tests unitarios.
  - _Requisitos: 1.2, 3.1_

- [x] 3. Registro
  - DTO con validaciones, `AuthService.register`, cookie de sesión; tests de integración de 1.1–1.5.
  - _Requisitos: 1.1–1.5_

- [x] 4. Login con rate limit
  - `AuthService.login` con verificación ficticia para emails inexistentes; `@nestjs/throttler`; tests 2.1–2.3.
  - _Requisitos: 2.1–2.3_

- [x] 5. Guard, `me` y logout
  - `SessionGuard` global, `@Public()`, `@CurrentUser()`; `GET /me`; `POST /logout`; marcar `/health` como público; tests 3.2–3.4 y 4.1–4.2.
  - _Requisitos: 3.2–3.4, 4.1, 4.2_

- [x] 6. Pantallas de login y registro
  - Formularios mobile-first con errores por campo, `proxy.ts` (ex `middleware.ts`), logout, manejo de 401. Tests de integración con Vitest + MSW.
  - _Requisitos: 5.1–5.5_

- [ ] 7. E2E del flujo de auth
  - Playwright: registro → home → logout → login. Usuario único por corrida.
  - _Requisitos: 5.1, 5.2_
