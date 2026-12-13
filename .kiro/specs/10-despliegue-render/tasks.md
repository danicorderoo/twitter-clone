# Tareas — 10 Despliegue en Render

Rama `spec/10-despliegue-render`, un commit por tarea (código + tests + esta lista marcada).

- [x] 1. `API_HOST` en la configuración
  - Variable opcional en `env.ts` (zod) con sus tests; `main.ts` escucha en `API_HOST` si está; `.env.example` y tabla del README. (`STORAGE_DRIVER` pasa a la tarea 2, junto con el driver que la usa.)
  - _Requisitos: 1.1_

- [x] 2. Imágenes en Postgres
  - Variable `STORAGE_DRIVER` (`disk` | `db`) con sus tests, `.env.example` y README. Modelo `StoredFile` + migración `stored_files`; `DbStorage`; `open` devuelve `Readable`; provider elegido por `STORAGE_DRIVER`. Tests de contrato para los dos drivers e integración de imagen y avatar con `db`.
  - _Requisitos: 3.1–3.3_

- [x] 3. Seed solo si la base está vacía
  - `seed-if-empty.ts` reutilizando la función del seed; tests con base vacía y con usuarios.
  - _Requisitos: 2.2_

- [x] 4. Contenedor único
  - `docker/render.Dockerfile` y `docker/render-start.mjs` (migraciones, seed inicial, dos procesos, señales). Tests del launcher; build y run local; suite E2E contra el contenedor; medir memoria.
  - _Requisitos: 1.1–1.4, 2.1, 2.3, 5.1_

- [x] 5. Blueprint
  - `render.yaml` con el web service y la base; test que lo valida contra el repo (`docker/render-yaml.test.mjs`, en `pnpm test:docker`).
  - _Requisitos: 4.1, 4.2_

- [x] 6. Despliegue y verificación en Render (con la persona usuaria: crear la cuenta y aplicar el Blueprint es suyo)
  - Primer deploy, cuenta demo con contenido, post con imagen que sobrevive a un redeploy, IP real en el rate limit del login (ajustar `TRUST_PROXY` si hace falta).
  - Resultado (13/12/2026, https://pulse-7ik4.onrender.com, Blueprint aplicado desde esta rama): desde afuera, health con base `ok`, `/home` sin sesión → `/login`, `/api/auth/me` → 401, Swagger y manifest 200, imagen inexistente → 404. La persona usuaria verificó a mano: la cuenta demo entra y ve contenido; una imagen sigue después de un redeploy manual; tras 6 intentos fallidos el login queda limitado y desde otra red (datos móviles) entra igual, así que el límite cuenta por IP real y `TRUST_PROXY=loopback,uniquelocal` alcanza.
  - _Requisitos: 1.4, 2.1, 2.2, 3.1_

- [ ] 7. Documentación
  - README: sección "Despliegue en Render" (pasos, URL pública, credenciales, limitaciones del plan gratuito), trade-offs (imágenes en la base, arranque en frío, base que vence a los 30 días), decisiones.
  - _Requisitos: 4.3_
