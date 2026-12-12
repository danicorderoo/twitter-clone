---
name: contrato-api
description: Usar después de crear o modificar un endpoint de la API para regenerar el OpenAPI (docs/openapi.json) y los tipos del cliente en apps/web.
---

# Mantener el contrato de la API

Swagger en `/api/docs`. El archivo versionado `docs/openapi.json` es el contrato: lo lee el evaluador y de él salen los tipos del front.

## Pasos

1. Cada endpoint tiene `@ApiTags`, `@ApiOperation`, respuestas tipadas (`@ApiOkResponse({ type })`, `@ApiCreatedResponse`, errores relevantes) y `@ApiCookieAuth('sid')` si requiere sesión.
2. Exportá el spec sin levantar el servidor:
   ```bash
   pnpm --filter api openapi:export   # escribe docs/openapi.json
   ```
3. Regenerá los tipos del cliente:
   ```bash
   pnpm --filter web api:types        # → apps/web/src/lib/api/schema.d.ts
   ```
4. `pnpm typecheck` y corregí lo que cambió en el front.
5. `docs/openapi.json` y `schema.d.ts` van en el mismo commit que el endpoint.

## Cliente en el front

- Client Components: `openapi-fetch` con `baseUrl: ''` (mismo origen, `/api/...` vía rewrites) y `credentials: 'include'`. Interceptor: 401 → `/login`.
- Server Components: `lib/api/server.ts` llama a `${API_URL}/api/...` reenviando `cookies()` como header `cookie`.
- No escribas tipos de respuesta a mano.
