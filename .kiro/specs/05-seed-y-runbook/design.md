# Diseño — 05 Seed, responsive y Runbook

## Seed (`apps/api/prisma/seed.ts`)

- `faker.seed(42)` para datos determinísticos y creíbles (nombres, bios, frases); los ids también salen de faker, así dos corridas dejan exactamente las mismas filas. Locale `en` (no `es`): Pulse es un producto anglo parlante (ver `.kiro/steering/brand.md`) y el contenido se lee en la UI.
- La lógica vive en `src/seed/seed.ts` (`seedDatabase(prisma, { now })`, testeada contra la base de test); `prisma/seed.ts` solo la invoca.
- Orden: truncar tablas → usuarios (hash argon2 de las contraseñas demo; el resto con una contraseña común `Password123` documentada) → tweets con `createdAt` aleatorio en 30 días → follows (sin auto-follow, sin duplicados) → likes (sin duplicados).
- Contadores: recalcular al final con SQL (`UPDATE users SET follower_count = (SELECT count(*) ...)`) para garantizar consistencia.
- El usuario demo sigue a 6 cuentas activas, así su timeline tiene contenido.
- Se ejecuta con `tsx`; la configuración de Prisma apunta al seed (`migrations.seed` en `prisma.config.ts`).

## Layout responsive (`components/templates/AppShell.tsx`)

| Ancho                                                                           | Navegación                                      | Columnas              |
| ------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------- |
| `< sm` (640)                                                                    | Barra inferior fija + botón flotante "New post" | 1                     |
| `sm`–`lg` (640–1024)                                                            | Barra lateral de íconos (88 px)                 | 2                     |
| `> lg` (1024)                                                                   | Barra lateral con texto (275 px)                | 3 (derecha: búsqueda) |
| Clases base para mobile y modificadores `sm:`/`lg:` de Tailwind (mobile-first). |

- `app/(app)/layout.tsx` monta un único `AppShell` para todas las pantallas con sesión, con `AppNav` (navegación) y `AsideSearch` (columna derecha); las páginas solo aportan la columna central.
- La sección activa se lee **en el navegador, al hidratar** (`lib/client-pathname.tsx`): con `cacheComponents`, `usePathname()` en el servidor exige un `<Suspense>`, y para una parte persistente como la navegación eso significa un fallback que se reemplaza (y remonta el modal de "New post") en cada carga. Así la navegación se prerenderiza completa y solo la marca `aria-current` aparece al hidratar.
- En mobile no hay barra lateral: "Log out" vive en el perfil propio (junto a "Edit profile"); desde `sm:`, al pie de la barra lateral.
- "New post" abre un `<dialog>` nativo con el compositor (pantalla completa en mobile, centrado desde `sm:`) que se cierra cuando la API confirma el post; si falla, queda abierto con el texto y el aviso.
- La búsqueda de la columna derecha lleva a `/search?q=…`; `SearchPage` arranca con ese término.

## Runbook (README)

Secciones en este orden: Prerrequisitos (Node 22.x o 24.x, pnpm 12.29.0 vía Corepack, Docker Desktop 4.x / Engine 27+, Git) → Instalación (`git clone`, `corepack enable`, `pnpm install`, `cp .env.example .env`, `pnpm db:setup`) → Desarrollo (`pnpm dev`) → Tests (`pnpm test`, instalar Chromium de Playwright, `pnpm test:e2e`) → Variables de entorno (tabla) → Credenciales → Docker (`docker compose up`) → Decisiones técnicas → Uso de IA → Trade-offs.

Verificación final: clonar en una carpeta nueva y seguir el Runbook al pie de la letra (skill `pre-entrega`).

Resultado (clon limpio de `spec/05-seed-y-runbook`, Windows 11, Node 24.22.3, Docker 29.5.2; con `DB_PORT=5434` y API/web en 3011/3010 porque los puertos por defecto estaban en uso, la alternativa que documenta el Runbook): `corepack enable` + `pnpm install` en 22 s, `pnpm db:setup` en 22 s (4 migraciones + seed), `pnpm test` en verde (shared 5, API 213 con 99.8 %), typecheck y lint limpios; la cuenta demo inicia sesión y su timeline trae posts de 7 cuentas. Único hallazgo: un test de la web fijaba `localhost:3001` en vez de leer `API_URL` y fallaba con otro puerto; corregido.
