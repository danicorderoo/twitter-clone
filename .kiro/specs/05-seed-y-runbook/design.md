# Diseño — 05 Seed, responsive y Runbook

## Seed (`apps/api/prisma/seed.ts`)

- `faker.seed(42)` para datos determinísticos y creíbles (nombres, bios, frases); los ids también salen de faker, así dos corridas dejan exactamente las mismas filas. Locale `en` (no `es`): Pulse es un producto anglo parlante (ver `.kiro/steering/brand.md`) y el contenido se lee en la UI.
- La lógica vive en `src/seed/seed.ts` (`seedDatabase(prisma, { now })`, testeada contra la base de test); `prisma/seed.ts` solo la invoca.
- Orden: truncar tablas → usuarios (hash argon2 de las contraseñas demo; el resto con una contraseña común `Password123` documentada) → tweets con `createdAt` aleatorio en 30 días → follows (sin auto-follow, sin duplicados) → likes (sin duplicados).
- Contadores: recalcular al final con SQL (`UPDATE users SET follower_count = (SELECT count(*) ...)`) para garantizar consistencia.
- El usuario demo sigue a 6 cuentas activas, así su timeline tiene contenido.
- Se ejecuta con `tsx`; la configuración de Prisma apunta al seed (`migrations.seed` en `prisma.config.ts`).

## Layout responsive (`components/AppShell.tsx`)

| Ancho                                                                           | Navegación                                      | Columnas              |
| ------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------- |
| `< sm` (640)                                                                    | Barra inferior fija + botón flotante "Twittear" | 1                     |
| `sm`–`lg` (640–1024)                                                            | Barra lateral de íconos (72 px)                 | 2                     |
| `> lg` (1024)                                                                   | Barra lateral con texto (≈ 260 px)              | 3 (derecha: búsqueda) |
| Clases base para mobile y modificadores `sm:`/`lg:` de Tailwind (mobile-first). |

## Runbook (README)

Secciones en este orden: Prerrequisitos (Node 22.x, pnpm 10.x, Docker Desktop 4.x / Engine 27+, Git) → Instalación (`git clone`, `pnpm install`, `cp .env.example .env`, `pnpm db:setup`) → Desarrollo (`pnpm dev`) → Tests (`pnpm test`, `pnpm test:e2e`) → Variables de entorno (tabla) → Credenciales → Docker (`docker compose up`) → Decisiones técnicas → Uso de IA → Trade-offs.

Verificación final: clonar en una carpeta nueva y seguir el Runbook al pie de la letra (skill `pre-entrega`).
