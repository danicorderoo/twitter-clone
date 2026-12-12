---
name: implementar-tarea
description: Usar para implementar la siguiente tarea pendiente de .kiro/specs/*/tasks.md (o la que indique el usuario). Ciclo escenario → test → código → verificación → commit, una tarea por vez.
---

# Implementar una tarea de la spec

## 1. Elegir la tarea

- Si el usuario nombró una, usá esa. Si no, la primera `- [ ]` recorriendo las specs en orden (`00-fundaciones`, `01-auth`, …).
- Leé los requisitos que referencia (`_Requisitos: 1.2_`) en `requirements.md` y la sección de `design.md`.
- Si la tarea es ambigua o contradice el diseño, **pará y preguntá**. No inventes requisitos.
- **Rama de la spec**: cada spec vive en `spec/<nn-feature>` (p. ej. `spec/01-auth`). Si no existe, creala desde `main` actualizado (`git switch main && git pull && git switch -c spec/<nn-feature>`); si existe, `git switch spec/<nn-feature>`. Nunca se commitea en `main` (lo bloquea el hook).

## 2. Escenario

- Si agrega comportamiento visible, verificá que exista en `docs/scenarios.feature` (skill `escenarios-gherkin`).

## 3. Test primero

- API: unitarios para la lógica (`*.spec.ts`) e integración contra la base de test para cada endpoint (`test/*.e2e-spec.ts`). Skill `test-integracion`.
- Web: test de integración con Vitest + MSW para flujos y lógica no trivial. No testees markup estático.
- Corré el test y confirmá que **falla por la razón correcta**.

## 4. Implementar

- Lo mínimo para que pase, respetando `CLAUDE.md` y `.kiro/steering/`.
- Endpoint o módulo de Nest → skill `modulo-nest`. Cambio de esquema → `cambio-de-esquema`. UI → `ui-responsive`. Endpoint nuevo o modificado → al final, `contrato-api`.

## 5. Verificar

```bash
pnpm typecheck
pnpm --filter api test:cov        # si tocaste la API: cobertura ≥ 85 %
pnpm --filter api test:e2e        # si tocaste endpoints
pnpm --filter web test            # si tocaste la web
```

Todo en verde antes de seguir. Si la cobertura bajó del umbral, agregá tests que validen lógica (no tests vacíos).

## 6. Cerrar

- Marcá la tarea como `- [x]` en `tasks.md`.
- Commit convencional en español con **solo** los archivos de esta tarea (código + tests + spec marcada + contrato si cambió):
  `git add <archivos> && git commit -m "feat(<módulo>): <qué hace>"`
- **Un commit por tarea** en la rama de la spec. Solo si la tarea es grande, partila en 2–3 commits coherentes (p. ej. `feat(api)` y `feat(web)`), cada uno con sus tests; un bug ajeno encontrado en el camino va en su propio `fix(...)`.
- Al cerrar la última tarea de la spec: push de la rama y PR a `main` (título `<nn-feature>: …`, cuerpo con las tareas y cómo se probó). Se integra con **merge commit**, nunca squash ni rebase, para que cada tarea quede visible en el historial.
- Respondé en 2–3 líneas: qué se hizo, cómo se probó, próxima tarea. No hagas push salvo que el usuario lo pida.
