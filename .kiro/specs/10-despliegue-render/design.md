# Diseño — 10 Despliegue en Render

Cada sección referencia los requisitos que cubre. No cambia ningún endpoint ni pantalla: es empaquetado, arranque y almacenamiento.

## 0. Decisiones

| Decisión         | Elegido                                                        | Alternativa descartada y por qué                                                                                                                                                                                                  |
| ---------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Servicios        | **Un web service con API + web**                               | Dos web services: en el plan gratuito la API no puede recibir tráfico privado, así que la web tendría que llamarla por su URL pública; además serían dos arranques en frío encadenados (~2 min) y el doble de horas de instancia. |
| Imágenes         | **Tabla en Postgres** (`STORAGE_DRIVER=db`)                    | Disco persistente: no existe en el plan gratuito. Bucket externo (S3, R2): suma una cuenta y credenciales de un tercero solo para la demo. La abstracción `StorageService` ya permite cambiarlo después.                          |
| Migraciones      | **Al arrancar el contenedor** (como el `CMD` actual de la API) | `preDeployCommand`: no está en el plan gratuito.                                                                                                                                                                                  |
| Datos de ejemplo | **Seed solo si la base está vacía**                            | Seed en cada deploy: borraría lo que crearon los evaluadores. Seed manual por Shell: Render no da Shell en el plan gratuito y sería un paso implícito.                                                                            |
| Redeploy         | `autoDeployTrigger: checksPass`                                | `commit`: publicaría aunque la CI falle.                                                                                                                                                                                          |

## 1. Contenedor único (req. 1)

`docker/render.Dockerfile`, en etapas como los Dockerfiles actuales (reutiliza sus pasos de build):

1. **build**: `pnpm install --frozen-lockfile`, `prisma generate`, build de `@tc/shared`, API y web. La web se compila con `API_URL=http://127.0.0.1:3001` (los rewrites de Next se fijan al compilar).
2. **runtime**: `pnpm deploy --prod` de `api` y de `web` en `/app/api` y `/app/web`, más `docker/render-start.mjs`. Usuario `node`.

`docker/render-start.mjs` (Node puro, sin dependencias):

1. Corre `prisma migrate deploy` y después `node dist/scripts/seed-if-empty.js` en `/app/api`; si alguno falla, sale con código ≠ 0.
2. Lanza la API (`API_HOST=127.0.0.1`, `API_PORT=3001`) y la web (`next start -H 0.0.0.0 -p $PORT`).
3. Si un hijo termina, mata al otro y sale con el código del que terminó (req. 1.2). Reenvía `SIGTERM`/`SIGINT` a los dos y espera su salida (req. 1.3).

**`API_HOST`**: variable nueva (opcional, por defecto todas las interfaces, como hoy). En Render la API escucha solo en `127.0.0.1`, así el único puerto abierto hacia afuera es el de la web y Render no puede detectar el equivocado.

**IP real del cliente (req. 1.4)**: el balanceador de Render termina TLS y reenvía a la web; Next reenvía a la API agregando su propio salto. Con `TRUST_PROXY=loopback` la API vería la IP interna del balanceador y el rate limit del login sería uno solo para todo el mundo. En Render se usa `TRUST_PROXY=loopback,uniquelocal` (Next y la red interna de Render). Se **verifica en el despliegue** (tarea 6) que `req.ip` sea la IP pública y que un `X-Forwarded-For` inventado por el cliente no la reemplace. Si Render no sobrescribe ese encabezado, se pasa a un número de saltos (`TRUST_PROXY=2`).

**Memoria**: la instancia gratuita tiene 512 MB para los dos procesos de Node. Se mide en el contenedor local con `docker stats` y, si hace falta, se limita el heap con `NODE_OPTIONS=--max-old-space-size`.

## 2. Arranque y seed (req. 2)

- `apps/api/src/scripts/seed-if-empty.ts`: `prisma.user.count()`; si es 0, llama a la misma función del seed actual (se exporta desde `prisma/seed.ts` sin cambiar su comportamiento); si no, imprime "seed omitido" y sale con 0.
- `DATABASE_URL` llega del Blueprint (`fromDatabase.property: connectionString`, la URL interna de la base). Render inyecta las variables en el build y en el runtime; ninguna se lee en el Dockerfile, que no debe usar secretos como build args.

## 3. Imágenes en Postgres (req. 3)

- Modelo `StoredFile { name String @id (uuid.ext); data Bytes; createdAt }`, tabla `stored_files`, migración `stored_files`. El tipo MIME no se guarda: sale de la extensión del nombre, igual que con disco.
- `DbStorage extends StorageService`: `save` inserta, `remove` borra con `deleteMany` (idempotente), `open` devuelve `Readable.from(data)` o `null`. Valida el nombre con `mediaFileExt`, igual que `LocalDiskStorage`.
- `StorageService.open` pasa a devolver `Readable` (de `node:stream`) en lugar de `ReadStream`; el controller ya hace pipe y no cambia.
- `media.module.ts` elige el provider por `STORAGE_DRIVER` (`disk` | `db`, zod, por defecto `disk`).
- Tests: la batería actual de `StorageService` pasa a ser un contrato que corre contra los dos drivers; la integración de subida de imagen y avatar corre también con `STORAGE_DRIVER=db`.
- Capacidad: 1 GB de base gratuita; con el límite de tamaño por imagen actual alcanza para la demo. Queda en trade-offs.

## 4. Blueprint (req. 4)

`render.yaml`:

```yaml
databases:
  - name: pulse-db
    plan: free
    region: oregon
    postgresMajorVersion: '17'
    databaseName: pulse
    user: pulse

services:
  - type: web
    name: pulse
    runtime: docker
    plan: free
    region: oregon # misma región que la base (red privada)
    dockerfilePath: ./docker/render.Dockerfile
    dockerContext: .
    healthCheckPath: /api/health
    autoDeployTrigger: checksPass
    envVars:
      - key: DATABASE_URL
        fromDatabase: { name: pulse-db, property: connectionString }
      - key: COOKIE_SECURE
        value: 'true'
      - key: STORAGE_DRIVER
        value: db
      - key: TRUST_PROXY
        value: loopback,uniquelocal
      - key: SESSION_TTL_DAYS
        value: '7'
```

`healthCheckPath` pasa por la web y el rewrite, así comprueba los dos procesos y la base. El README explica el paso manual: en Render, **New → Blueprint**, elegir el repo, aplicar.

## 5. Verificación

- Unit e integración: `API_HOST`, `STORAGE_DRIVER`, `DbStorage` (contrato), `seed-if-empty` (base vacía → carga; con usuarios → no toca nada) y `render-start.mjs` (un hijo que muere termina el contenedor; `SIGTERM` llega a los dos).
- Contenedor local: `docker build -f docker/render.Dockerfile` + `docker run` contra el Postgres del compose, y la suite de Playwright apuntando a ese contenedor (`E2E_BASE_URL`).
- Despliegue: login con la cuenta demo, publicar con imagen, redeploy y la imagen sigue, el rate limit del login cuenta por IP.
