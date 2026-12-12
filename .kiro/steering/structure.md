---
inclusion: always
---

# Estructura del repositorio

```
twitter-clone/
├─ apps/
│  ├─ web/                        Next.js
│  │  ├─ e2e/                     Playwright (auth)
│  │  └─ src/
│  │     ├─ app/                  rutas (App Router): (auth)/login, (auth)/register, (app)/home, (app)/[username], (app)/search
│  │     ├─ components/           Atomic Design: atoms/, molecules/, organisms/, templates/ (catálogo en docs/ui/)
│  │     ├─ features/<x>/         componentes + hooks por feature (auth, tweets, profiles, social, search)
│  │     ├─ lib/api/              client.ts (openapi-fetch), server.ts (fetch con cookie), schema.d.ts (generado)
│  │     └─ test/                 setup de Vitest, handlers de MSW, utilidades de render
│  └─ api/                        NestJS
│     ├─ prisma/                  schema.prisma, migrations/, seed.ts
│     ├─ src/
│     │  ├─ scripts/              export-openapi.ts (compilado con tsc: necesita la metadata de decoradores)
│     │  ├─ auth/                 controller, service, SessionGuard, @Public, @CurrentUser
│     │  ├─ users/                perfil, búsqueda, listas de seguidores/seguidos
│     │  ├─ tweets/               crear, borrar, timeline
│     │  ├─ social/               follow, like
│     │  ├─ media/                (bonus) subida de imágenes
│     │  ├─ prisma/               PrismaService (módulo global)
│     │  └─ common/               filtro de errores, cursor, pipes
│     └─ test/                    integración (*.e2e-spec.ts), factories, helpers (resetDb, loginAs)
├─ packages/shared/               límites de dominio y esquemas zod (@tc/shared)
├─ docker/                        init de Postgres (y Dockerfiles en 06-bonus)
├─ docs/                          scenarios.feature, openapi.json, ui/catalogo-componentes.md
├─ .kiro/steering/ · .kiro/specs/<nn-feature>/   requirements.md (EARS), design.md, tasks.md
├─ .claude/                       skills, hooks y settings de Claude Code
├─ .github/workflows/ci.yml
├─ docker-compose.yml · .env.example · README.md (Runbook)
```

## Convenciones

- Código, rutas, modelos y archivos en inglés. Textos de la UI en inglés (producto anglo parlante, ver `brand.md`). Documentación, commits y comentarios en español.
- Archivos en `kebab-case`; componentes React en `PascalCase.tsx`.
- Todo elemento interactivo o verificable en tests lleva `data-testid` (`tweet-composer-input`, `tweet-card`, `like-button`, `follow-button`…).
- Commits convencionales con scope de módulo: `feat(tweets): …`, `test(auth): …`, `docs(readme): …`.
- Specs numeradas por orden de implementación: `00-fundaciones` … `06-bonus`.
