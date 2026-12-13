# Requisitos — 10 Despliegue en Render

## Introducción

Hoy Pulse corre en local (`pnpm dev`) o con `docker compose up --build`: tres contenedores (Postgres, API y web) y un volumen para las imágenes. Esta spec la publica en [Render](https://render.com) para que los evaluadores puedan usarla sin clonar el repo, sin cambiar cómo se desarrolla ni cómo se corre en local.

Restricciones del plan gratuito de Render (docs consultadas el 13/12/2026) que guían el diseño:

- Un web service gratuito **se duerme tras 15 minutos sin tráfico** y tarda cerca de un minuto en despertar. **No recibe tráfico de la red privada** (sí puede enviarlo), **no tiene pre-deploy command** y **no admite discos persistentes**: su sistema de archivos se pierde en cada deploy y cada vez que se duerme.
- Postgres gratuito: **1 GB**, uno por workspace, **vence a los 30 días** de creado.
- 750 horas de instancia gratuitas por mes y por workspace.

El objetivo es que todo funcione en el plan gratuito y que pasar a un plan pago sea solo cambiar el `plan` en el Blueprint.

## Glosario

- **Blueprint**: archivo `render.yaml` en la raíz del repo que describe los servicios y la base; Render los crea y los mantiene sincronizados con él.
- **Contenedor único**: una sola imagen Docker que corre la API y la web juntas. Next atiende el puerto público y reenvía `/api/*` a la API por `localhost`.
- **Seed inicial**: carga de los datos de ejemplo que se hace solo si la base está vacía.

## Requisitos

### 1. Contenedor único

1. THE SYSTEM SHALL construirse en una sola imagen Docker (`docker/render.Dockerfile`) que corre la API y la web, con la web escuchando en `0.0.0.0:$PORT` (10000 por defecto en Render) y la API solo en `localhost`.
2. WHEN cualquiera de los dos procesos termina THE SYSTEM SHALL terminar el contenedor con error, para que Render lo reinicie en lugar de dejar una mitad caída.
3. WHEN el contenedor recibe `SIGTERM` THE SYSTEM SHALL reenviarlo a los dos procesos y esperar a que cierren.
4. THE SYSTEM SHALL mantener el mismo origen para el navegador (la cookie `sid` sigue siendo de primera parte) y la IP real del cliente para el rate limit del login.

### 2. Base de datos y arranque

1. WHEN el contenedor arranca THE SYSTEM SHALL aplicar las migraciones pendientes (`prisma migrate deploy`) antes de aceptar tráfico.
2. WHEN la base no tiene usuarios THE SYSTEM SHALL cargar el seed de ejemplo; IF ya tiene usuarios THEN THE SYSTEM SHALL dejarla intacta (nunca borrar datos de una base en uso).
3. THE SYSTEM SHALL tomar la conexión de la variable `DATABASE_URL` que Render inyecta desde la base del Blueprint.

### 3. Imágenes sin disco persistente

1. WHERE `STORAGE_DRIVER=db` THE SYSTEM SHALL guardar las imágenes de posts y fotos de perfil en Postgres, de modo que sobrevivan a deploys y reinicios.
2. WHERE `STORAGE_DRIVER=disk` (valor por defecto) THE SYSTEM SHALL seguir usando la carpeta `UPLOADS_DIR`, como hoy.
3. THE SYSTEM SHALL servir, borrar y validar las imágenes igual con los dos drivers (mismos límites de tamaño y tipo, mismos endpoints, mismas respuestas).

### 4. Blueprint y operación

1. THE SYSTEM SHALL incluir un `render.yaml` con un web service Docker (plan `free`, health check `/api/health`) y una base Postgres 17 (plan `free`), con las variables ya resueltas: `DATABASE_URL` desde la base, `COOKIE_SECURE=true`, `STORAGE_DRIVER=db`.
2. WHEN se hace push a `main` THE SYSTEM SHALL redeployar solo si la CI pasó (`autoDeployTrigger: checksPass`).
3. THE SYSTEM SHALL documentar en el README cómo desplegar (pasos exactos en el panel de Render), la URL pública, las credenciales demo y las limitaciones del plan gratuito (arranque en frío, vencimiento de la base).

### 5. Sin regresiones

1. THE SYSTEM SHALL mantener `pnpm dev`, `docker compose up --build`, la CI y todos los tests actuales funcionando sin cambios en su uso.
