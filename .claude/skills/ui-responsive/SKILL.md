---
name: ui-responsive
description: Usar al crear o modificar pantallas y componentes de apps/web: enfoque mobile-first con los breakpoints del challenge, data-testid, accesibilidad, estados de carga/vacío/error y UI optimista.
---

# UI mobile-first

Complementa a `frontend-atomico` (dónde va cada componente y si ya existe) y a `diseno-ui` (tokens y estética). Esta skill cubre breakpoints, testabilidad, accesibilidad y estados.

## Breakpoints (Tailwind por defecto)

| Rango                                                                                                              | Prefijo | Layout                                                                 |
| ------------------------------------------------------------------------------------------------------------------ | ------- | ---------------------------------------------------------------------- |
| < 640 px                                                                                                           | (base)  | 1 columna, navegación inferior fija, botón flotante para twittear      |
| 640–1024 px                                                                                                        | `sm:`   | barra lateral de íconos + columna central                              |
| > 1024 px                                                                                                          | `lg:`   | barra lateral con texto + columna central (≈ 600 px) + columna derecha |
| Escribí primero las clases para mobile y agregá `sm:`/`lg:` para escalar. Nunca diseñes para desktop y "achiques". |

## Reglas

- `data-testid` en todo elemento interactivo o verificable (`tweet-card`, `like-button`, `follow-button`, `tweet-composer-input`…), en kebab-case.
- Áreas táctiles ≥ 44 px en mobile; foco visible; botones con `aria-label` cuando solo tienen ícono; `aria-pressed` en like y follow.
- Cada lista o consulta tiene sus estados: cargando (skeleton), vacío (mensaje + acción), error (mensaje + reintentar).
- Mutaciones con TanStack Query: `onMutate` optimista, `onError` rollback + aviso, `onSettled` invalidación. Botón deshabilitado mientras `isPending`.
- Textos de la UI en inglés (en-US), tono neutro, con el vocabulario de Pulse (`.kiro/steering/brand.md`). Fechas relativas cortas ("3m", "2h", "Dec 12").
- Server Components para datos iniciales (perfil), Client Components solo donde hay interacción.
- Componentes reutilizables en `src/components/<nivel>/` según `frontend-atomico`; lo específico de una feature en `src/features/<feature>/`. Colores y espaciados solo con los tokens de `diseno-ui`.

## Revisión visual antes de cerrar la tarea

Revisá la pantalla en 375 px, 768 px y 1280 px de ancho (DevTools o Playwright `page.setViewportSize`): nada se corta, nada desborda horizontalmente, la navegación correcta en cada rango.
