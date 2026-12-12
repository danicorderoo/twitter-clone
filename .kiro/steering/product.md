---
inclusion: always
---

# Producto

Clon funcional de Twitter/X para el challenge técnico de The Flock (plazo: 72 horas).

## Qué evalúan (rúbrica)

| Criterio          | Peso | Implicancia para nosotros                                                                            |
| ----------------- | ---- | ---------------------------------------------------------------------------------------------------- |
| Funcionalidad     | 25%  | Todo lo requerido funciona de punta a punta. **El Runbook tiene que andar sin intervención manual.** |
| Calidad de código | 20%  | Patrones consistentes, nombres claros, estructura por módulos.                                       |
| Testing           | 25%  | Cobertura de backend **≥ 85%**, tests de integración reales, E2E de auth, integración del front.     |
| Proceso           | 15%  | Commits chicos y coherentes, sin squash, tests junto a cada feature.                                 |
| Documentación     | 10%  | README con Runbook operativo y decisiones técnicas.                                                  |
| Bonus             | 5%   | Docker de todo el stack + imágenes en tweets (+ SSE si sobra tiempo).                                |

## Alcance requerido

1. **Auth propia**: registro (email + contraseña), login, logout, rutas protegidas. Prohibido Firebase Auth, Supabase Auth o similares.
2. **Perfil**: username único, nombre visible, bio, avatar placeholder.
3. **Tweets**: crear (máx. 280 caracteres), borrar los propios.
4. **Timeline**: tweets de las cuentas que sigo, orden cronológico inverso, scroll infinito.
5. **Social**: seguir / dejar de seguir, like / quitar like, contador de likes visible, listas de seguidores y seguidos en el perfil.
6. **Búsqueda**: usuarios por nombre o username.
7. **Responsive mobile-first**: < 640 px, 640–1024 px, > 1024 px.
8. **Seed**: 10+ usuarios realistas con tweets, follows y likes cruzados; contenido visible apenas se corre.

## Bonus elegidos

1. **Docker**: `docker compose up` levanta base, API y web.
2. **Imágenes en tweets**: una imagen opcional por tweet, guardada en disco local.
3. _(Si sobra tiempo)_ **Tiempo real con SSE**: aviso de "N tweets nuevos" en el timeline.

## Fuera de alcance

Retweets, citas, respuestas, mensajes directos, notificaciones, hashtags, edición de tweets, verificación de email, recuperación de contraseña.

## Decisiones de producto (documentar en el README)

- El timeline **incluye los tweets propios** además de los de las cuentas seguidas (como Twitter). Sin seguidos, muestra un estado vacío con sugerencias de búsqueda.
- No se puede seguirse a uno mismo.
- Borrar un tweet es definitivo y elimina sus likes.
- Búsqueda: coincidencia parcial sin distinguir mayúsculas en username y nombre visible; primero las coincidencias por prefijo de username.

## Principios

- Operaciones repetidas (doble clic, reintentos) no duplican datos ni desajustan contadores.
- Nadie puede modificar recursos de otro usuario.
- La UI responde al instante (optimista) y refleja siempre el estado real del servidor.
