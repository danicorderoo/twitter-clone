# Tareas — 04 Perfiles y búsqueda

- [ ] 1. Perfil público
  - `GET /api/users/:username` con contadores, `isMe`, `followedByMe`; tests de integración.
  - _Requisitos: 1.1–1.3_

- [ ] 2. Edición del perfil propio
  - `PATCH /api/users/me`; tests de integración (válido, inválido, propiedades prohibidas).
  - _Requisitos: 2.1–2.3_

- [ ] 3. Búsqueda
  - Migración `search_trigram`; `GET /api/users/search`; tests de orden, acentos, validación y `followedByMe`.
  - _Requisitos: 4.1–4.4_

- [ ] 4. Avatar y página de perfil
  - `Avatar` con test de determinismo; página `/:username` mobile-first; diálogo de edición. Test de integración del front.
  - _Requisitos: 3.1, 5.1, 5.2_

- [ ] 5. Página de búsqueda
  - `/search` con debounce y estados; test de integración del front con MSW.
  - _Requisitos: 5.3_
