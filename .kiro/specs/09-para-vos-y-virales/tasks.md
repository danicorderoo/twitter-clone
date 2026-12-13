# Tareas — 09 "For you", "Following" y posts virales

Rama `spec/09-para-vos-y-virales`, un commit por tarea (código + tests + esta lista marcada). **Antes de la tarea 1, mergear `main` con la spec 07 (PR #16)**: esta spec usa la columna derecha, `useMediaQuery`, `usePostNavigator` y el anunciador.

- [x] 1. Seed con likes repartidos en el tiempo
  - Fechas de los likes entre la publicación y el seed; `seed.e2e-spec.ts` al día.
  - _Requisitos: 6.1_

- [x] 2. Feed "For you": API
  - Módulo `feed`, `GET /api/feed/for-you`, puntaje en SQL, cursor `{ asOf, score, id }` con su codec, Swagger y contrato regenerado. Tests de integración y unitario del cursor.
  - _Requisitos: 1.1–1.4_

- [x] 3. Posts virales: API
  - `GET /api/tweets/trending`, `TrendingQuery`, `recentLikes`, migración `likes_created_at_index`, Swagger y contrato. Tests de integración.
  - _Requisitos: 2.1–2.3_

- [x] 4. `TweetFeed` y pestañas en `/home`
  - Generalizar `Timeline` en `TweetFeed`; `ForYouFeed`; `HomeTabs` con tablist, flechas, persistencia y scroll al principio; post nuevo en las dos cachés; ids repetidos descartados. Tests de integración; E2E de pestañas.
  - _Requisitos: 3.1–3.6, 5.2_

- [ ] 5. Recuadro "Trending on Pulse"
  - `TrendingPosts` en la columna derecha (desktop) y en `/search` vacío; link al perfil. Tests de integración; E2E en desktop y mobile.
  - _Requisitos: 4.1–4.5_

- [ ] 6. Coherencia entre pestañas y recuadro
  - Like, borrado y follow aplicados a `TIMELINE_KEY`, `FOR_YOU_KEY` y `TRENDING_KEY` (con `recentLikes`), con rollback. Tests de integración.
  - _Requisitos: 5.1_

- [ ] 7. Documentación
  - README: ranking "For you" (fórmula, `asOf`, ventana de 7 días), virales, trade-offs (puntaje calculado por request, posts que pueden saltearse entre páginas, sin detalle de post, sin personalización). Catálogo de componentes. Escenarios Gherkin al día.
  - _Requisitos: todos_
