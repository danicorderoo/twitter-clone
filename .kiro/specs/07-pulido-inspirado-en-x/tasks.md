# Tareas — 07 Pulido inspirado en X

Rama `spec/07-pulido-inspirado-en-x`, un commit por tarea (código + tests + esta lista marcada). Ordenadas de menor a mayor costo: las primeras ya mejoran Calidad y accesibilidad aunque las últimas no lleguen.

- [x] 1. Accesibilidad de los posts
  - `likeLabel(liked, count)` y `aria-label` del like con acción y contador; contador visible `aria-hidden`; `decoding="async"` en la imagen del post. Actualizar los tests que buscan el botón por nombre.
  - _Requisitos: 1.1, 1.2_

- [x] 2. Skip link, h2 del timeline y safe area
  - Link "Skip to content" en `AppShell` y `main` enfocable; `h2` `sr-only` "Your timeline"; `viewportFit: 'cover'`, token `--spacing-safe-bottom` en la barra inferior, el `main` y el botón flotante. Tests de `AppShell` y `Timeline`; e2e de navegación sigue en verde.
  - _Requisitos: 2.1, 2.2, 3.1, 3.2_

- [x] 3. Anunciador para lectores de pantalla
  - `AnnouncerProvider` + `useAnnounce` en `components/atoms/LiveAnnouncer.tsx`, montado en `providers.tsx`; anuncios al confirmar publicar, borrar, seguir y dejar de seguir. Tests de integración.
  - _Requisitos: 4.1–4.5_

- [x] 4. Usernames reservados
  - `RESERVED_USERNAMES` y `refine` en el esquema de `@tc/shared`; validación en el DTO de registro; mensaje en el formulario. Tests: unitario del esquema, integración de la API y del formulario.
  - _Requisitos: 8.1, 8.2_

- [x] 5. Sugerencias: API
  - `GET /api/users/suggestions?limit=` antes de `:username`, `SuggestionsQueryDto`, `UsersService.suggestions`; Swagger y contrato regenerado (`contrato-api`). Tests de integración (exclusiones, orden, límites, 400, 401). Cobertura ≥ 85 %.
  - _Requisitos: 5.1–5.3_

- [x] 6. Sugerencias: módulo "Who to follow"
  - `WhoToFollow` en la columna derecha con query propia, esqueleto, error con Retry, oculto si está vacío y follow optimista. Tests con MSW; registrar en el catálogo y `check:ui`.
  - _Requisitos: 5.4–5.6_

- [ ] 7. Atajos de teclado
  - `KeyboardShortcuts` global, contexto `PostNavigation` en `Timeline` y `ProfileTweetFeed` (con `scrollToIndex`), `TweetCard` con `tabIndex={-1}`, `ComposeContext` para `n`, `/` a la búsqueda y `ShortcutsDialog` con `?`. Tests de integración (incluidos los casos ignorados) y un e2e `j` `j` `l`.
  - _Requisitos: 6.1–6.7_

- [ ] 8. Instalable (PWA)
  - `app/manifest.ts`, `scripts/generate-icons.mjs` e íconos 192/512/maskable en `public/icons/`, `apple-touch-icon`. E2E del manifest y sus íconos.
  - _Requisitos: 7.1, 7.2_

- [ ] 9. Documentación
  - README: decisiones (anunciador, atajos, sugerencias sin cursor, safe area), atajos de teclado para quien evalúa, trade-offs (sin Service Worker; respuestas, reposts, bookmarks y notificaciones fuera de alcance). Escenarios Gherkin al día.
  - _Requisitos: todos_
