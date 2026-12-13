---
inclusion: always
---

# Producto

**Pulse**: clon funcional de Twitter/X para el challenge técnico de The Flock (plazo: 72 horas). Nombre, jerga e idioma de la UI en `brand.md`; enunciado completo en `docs/challenge.md`.

Demo pública: https://pulse-7ik4.onrender.com (plan gratuito de Render, spec 10).

## Qué evalúan (rúbrica)

| Criterio          | Peso | Implicancia para nosotros                                                                                     |
| ----------------- | ---- | ------------------------------------------------------------------------------------------------------------- |
| Funcionalidad     | 25%  | Todo lo requerido funciona de punta a punta. **El Runbook tiene que andar sin intervención manual.**          |
| Calidad de código | 20%  | Patrones consistentes, nombres claros, estructura por módulos.                                                |
| Testing           | 25%  | Cobertura de backend **≥ 85%**, tests de integración reales, E2E, tests del front que validan lógica.         |
| Proceso           | 15%  | Historial coherente y progresivo: una rama por spec, un commit por tarea, sin squash, tests con cada feature. |
| Documentación     | 10%  | README con Runbook operativo, decisiones de arquitectura y trade-offs.                                        |
| Bonus             | 5%   | Features opcionales bien implementadas; suman la complejidad y la calidad.                                    |

## Alcance requerido

1. **Auth propia**: registro (email + contraseña), login, logout, rutas protegidas. Prohibido Firebase Auth, Supabase Auth o similares.
2. **Perfil**: username único, nombre visible, bio, avatar (iniciales por defecto; foto subida, spec 08).
3. **Posts**: crear (máx. 280 caracteres), borrar los propios.
4. **Timeline**: posts de las cuentas que sigo, orden cronológico inverso, scroll infinito.
5. **Social**: seguir / dejar de seguir, like / quitar like, contador de likes visible, listas de seguidores y seguidos en el perfil.
6. **Búsqueda**: usuarios por nombre o username.
7. **Responsive mobile-first**: < 640 px, 640–1024 px, > 1024 px.
8. **Seed**: 10+ usuarios realistas con posts, follows y likes cruzados; contenido visible apenas se corre.

## Bonus implementados

El enunciado pide uno o dos; están los cinco que propone.

1. **Docker** (spec 06): `docker compose up --build` levanta base, API y web.
2. **Imágenes en posts** (spec 06): una imagen opcional por post; en disco local o en Postgres (`STORAGE_DRIVER=db`, en Render).
3. **Tiempo real con SSE** (spec 06): aviso de "N posts nuevos" en "Following" por un solo stream por sesión (`GET /api/events`).
4. **Respuestas en hilo** (spec 11): las respuestas son posts, forman un árbol y se leen en la página del post (`/:username/status/:id`).
5. **Notificaciones** (spec 12): like, respuesta y seguidor nuevo, con contador de no leídas en vivo por el mismo stream SSE.

Además, fuera de los bonus del enunciado: pulido de accesibilidad, atajos de teclado y PWA instalable (spec 07), pestañas "For you" / "Following" y "Trending on Pulse" (spec 09), y despliegue en Render (spec 10).

## Fuera de alcance

Share (repost), quote, mensajes directos, menciones (`@usuario`), hashtags y tendencias por tema, notificaciones agrupadas, push o por email, edición de posts, verificación de email, recuperación de contraseña, ranking personalizado y funcionamiento offline.

## Decisiones de producto (documentadas en el README)

- El timeline **incluye los posts propios** además de los de las cuentas seguidas. Sin seguidos, muestra un estado vacío con sugerencias.
- No se puede seguirse a uno mismo.
- Borrar un post es definitivo: elimina sus likes, sus imágenes y **su conversación entera** (no quedan respuestas huérfanas).
- Los feeds ("For you", "Following", el perfil, "Trending on Pulse") muestran solo posts raíz; las respuestas se leen en su conversación.
- "For you" ordena por likes y antigüedad, igual para todos; "Trending on Pulse" son los posts con más likes en las últimas 24 horas.
- Lo propio no se notifica, y lo que se deshace (unlike, unfollow, borrar) se lleva su notificación.
- Búsqueda: coincidencia parcial sin distinguir mayúsculas ni acentos en username y nombre visible; primero las coincidencias por prefijo de username.

## Principios

- Operaciones repetidas (doble clic, reintentos) no duplican datos ni desajustan contadores.
- Nadie puede modificar recursos de otro usuario.
- La UI responde al instante (optimista) y refleja siempre el estado real del servidor.
