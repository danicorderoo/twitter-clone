---
name: pre-entrega
description: Usar antes de entregar el challenge o cuando el usuario pida revisar si el proyecto está listo: verifica Runbook desde un clon limpio, funcionalidades, tests y cobertura, historial de commits y README contra la rúbrica.
---

# Checklist de entrega (según la rúbrica)

Recorré cada punto, corregí lo que puedas y al final reportá una tabla ✅ / ❌ con lo que falta y su peso en la rúbrica.

## 1. Runbook (lo primero que leen; si falla, descuentan de Funcionalidad)

- [ ] Clonar el repo en una carpeta nueva y seguir el README **al pie de la letra**: prerrequisitos → instalación → `.env` → setup/seed → `pnpm dev`. Sin pasos implícitos.
- [ ] La app abre en `http://localhost:3000` y el usuario demo del README ve contenido en su timeline.
- [ ] `pnpm test` y `pnpm test:e2e` corren tal como dice el README.
- [ ] `docker compose up --build` funciona (bonus), si está documentado.

## 2. Funcionalidad (25 %)

Probar a mano en 375 px y 1280 px: registro, login, logout, ruta protegida, editar perfil, avatar placeholder, crear tweet (280 / 281), borrar propio, timeline con scroll infinito, follow/unfollow, like/unlike con contador, listas de seguidores y seguidos, búsqueda por nombre y username.

## 3. Testing (25 %)

- [ ] `pnpm --filter api test:cov` ≥ 85 % (anotar el número para el README).
- [ ] Unitarios de modelos y validaciones, integración de endpoints críticos, E2E de auth.
- [ ] Front: integración de login, crear tweet y follow.
- [ ] Ningún test vacío, con `skip`/`only`, ni que pase con el código roto (revisar aserciones).

## 4. Calidad de código (20 %)

- [ ] `pnpm typecheck` y `pnpm lint` sin errores. Sin `any`, `console.log` de debug ni código muerto.
- [ ] Patrones consistentes entre módulos (mismo estilo de DTOs, servicios, errores, hooks de React).

## 5. Proceso (15 %)

- [ ] `git log --oneline` cuenta la historia: scaffolding → features con sus tests → pulido y docs. Sin commits gigantes ni mensajes vagos.
- [ ] Todo en `main`, pusheado, CI en verde.

## 6. Documentación (10 %)

- [ ] README: Runbook completo, tabla de variables (igual a `.env.example`), credenciales, decisiones (stack, timeline y grafo, auth), trade-offs y limitaciones, uso de IA (Claude Code + skills + hooks + specs de Kiro), cobertura obtenida.
- [ ] `docs/openapi.json` actualizado; `docs/scenarios.feature` cubre los requisitos.

## 7. Seguridad básica

- [ ] Sin secretos en el historial (`git log -p | grep -iE "password=|secret|token="` solo con valores de ejemplo).
- [ ] Ningún endpoint devuelve `passwordHash` ni `tokenHash`.
