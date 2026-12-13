# Tareas — 12 Notificaciones

Rama `spec/12-notificaciones`, un commit por tarea (código + tests + esta lista marcada).

- [x] 1. Esquema, migración y seed
  - Modelo `Notification`, enum, `users.notifications_read_at`; migración `notifications` con el índice único `NULLS NOT DISTINCT` y el `INSERT … SELECT` de lo existente (todo leído). Seed con las notificaciones generadas y 5 no leídas para la demo; `seed.e2e-spec.ts` al día.
  - _Requisitos: 1.5, 6.1, 6.2_

- [ ] 2. Crear, borrar y avisar: API
  - `NotificationsService` (crear y borrar dentro del `tx`), llamado desde likes, follows y respuestas; sin propias; `EventsService.notify` después de confirmar y solo si se creó. Tests unitarios e integración.
  - _Requisitos: 1.1–1.6, 3.1–3.2_

- [ ] 3. Leer notificaciones: API
  - `GET /api/notifications` (cursor), `GET /api/notifications/unread-count` y `POST /api/notifications/read`, con Swagger. Contrato regenerado. Tests de integración.
  - _Requisitos: 2.1–2.4_

- [ ] 4. Contador en la navegación: web
  - `useUnreadCount`, evento `notification` en `LiveEventsProvider`, `badge` en `NavItem`, entrada "Notifications" en `AppNav` (mobile a 4 celdas). Tests de integración.
  - _Requisitos: 4.1–4.3_

- [ ] 5. Página de notificaciones: web
  - Ruta `/notifications`, `NotificationList`, `NotificationItem`, marcar leídas al abrir, resaltado durante la visita, nuevas en vivo. Tests de integración; E2E de punta a punta en mobile y desktop.
  - _Requisitos: 5.1–5.5_

- [ ] 6. Documentación
  - README: decisión (tabla propia, leída por fecha, unicidad en la base, lo deshecho se borra), trade-offs (sin agrupar, sin menciones ni push) y conteos. Catálogo de componentes. Escenarios Gherkin `@12-*`.
  - _Requisitos: todos_
