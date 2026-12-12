# Requisitos — 00 Fundaciones

Base técnica: base de datos, configuración, errores, contrato, salud y CI. Formato EARS.

## 1. Entorno reproducible

1. WHEN se ejecuta `pnpm db:up` THE SYSTEM SHALL levantar PostgreSQL con las bases `twitter` y `twitter_test` y esperar a que estén sanas.
2. WHEN se ejecutan `pnpm db:migrate` THE SYSTEM SHALL aplicar todas las migraciones sin pasos manuales.
3. THE SYSTEM SHALL leer toda su configuración desde el `.env` de la raíz, y IF falta una variable requerida THEN THE SYSTEM SHALL fallar al arrancar con un mensaje que la nombre.

## 2. Salud

1. WHEN se recibe `GET /api/health` THE SYSTEM SHALL responder 200 con `{ status: "ok", db: "ok" }` sin autenticación.
2. IF la base no responde THEN THE SYSTEM SHALL responder 503 con `{ status: "error", db: "down" }`.

## 3. Comportamiento transversal de la API

1. THE SYSTEM SHALL rechazar con 400 los cuerpos con propiedades no declaradas o inválidas, indicando los campos con error.
2. THE SYSTEM SHALL devolver todos los errores con el formato `{ statusCode, code, message }`.
3. THE SYSTEM SHALL publicar la documentación OpenAPI en `/api/docs`, y el contrato versionado en `docs/openapi.json`.

## 4. Web conectada a la API

1. WHEN la web pide `/api/*` THE SYSTEM SHALL reenviar la request a la API conservando cookies (mismo origen).

## 5. Calidad continua

1. WHEN se hace push a `main` THE SYSTEM SHALL ejecutar en CI typecheck, lint y tests con el umbral de cobertura de la API.
