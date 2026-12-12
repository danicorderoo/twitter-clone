# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Gente de la comunidad tech/dev: desarrolladores, diseñadores y makers que comparten lo que están construyendo, aprendiendo o rompiendo, y siguen a otras personas del mismo mundo. Lo usan en ratos cortos (entre tareas, en el celular o en una pestaña al lado del editor) para publicar algo breve y ponerse al día con quienes siguen.

Audiencia secundaria confirmada: el equipo de The Flock, que evalúa Pulse como challenge técnico (72 h) y lo recorre como un usuario típico: registro, publicar, seguir, likear, buscar, en mobile y desktop.

## Product Purpose

Red social de posts cortos (máx. 280 caracteres) para la comunidad tech: publicar, seguir personas, likear y ver en un timeline lo que publican las cuentas que seguís, en orden cronológico. El éxito es que se sienta vivo e inmediato y que cada flujo funcione de punta a punta, también para la evaluación (funcionalidad, testing, calidad, proceso, docs).

## Positioning

**Lo que pasa ahora.** Pulse es el pulso en tiempo real de la conversación tech: lo inmediato, lo que late en este momento entre la gente que seguís. Timeline cronológico (sin algoritmo que reordene) y, si llega el bonus, aviso en vivo de "N posts nuevos" por SSE.

## Operating Context

- Uso mobile-first: < 640 px (navegación inferior), 640–1024 px (barra de íconos), > 1024 px (barra con texto + columna derecha).
- Estructura familiar de red social que el challenge evalúa: navegación, timeline central, columna lateral. Se conserva; lo que cambia es el look.
- Evaluación con un Runbook que levanta todo sin intervención manual y un seed con 10+ usuarios realistas y contenido cruzado.

## Capabilities and Constraints

- Hoy: registro, login, logout y rutas protegidas (auth propia: argon2 + sesión en cookie `sid`). Próximas specs: perfil (username, nombre, bio, avatar placeholder con iniciales), posts (crear, borrar los propios, imagen opcional), timeline con scroll infinito, follow/like con UI optimista, listas de seguidores/seguidos, búsqueda de usuarios.
- Fuera de alcance: share, quote, respuestas, threads, trends, mensajes directos, notificaciones, hashtags, edición de posts, verificación de email, recuperación de contraseña. No aparecen en la UI hasta tener spec.
- Stack existente: Next.js 16 (App Router, Tailwind v4), Motion (`motion/react`) para animación. Tokens en `src/app/globals.css`; componentes por Atomic Design con catálogo en `docs/ui/catalogo-componentes.md`.
- Todo elemento interactivo lleva `data-testid`; los E2E seleccionan por rol y texto.

## Brand Commitments

- Nombre: **Pulse**, con mayúscula inicial. Títulos de página `<Section> / Pulse`.
- Producto anglo parlante: toda la UI en inglés (en-US). Vocabulario propio: Post (no "tweet"), Like, y a futuro Share, Quote, Thread, Trends. Nunca "Twitter", "X" ni "tweet" en pantalla. Detalle en `.kiro/steering/brand.md`.
- La UI elige sus propios textos por `code` de error; nunca muestra el `message` de la API.
- Identidad visual propia de Pulse: reemplaza la estética "inspirada en X" (sin su logo, nombre, tipografía ni íconos), manteniendo la estructura de red social.

## Evidence on Hand

- Marca: el nombre y el logotipo «pulse» armado en celdas de grilla (`src/components/atoms/Logo.tsx`); sistema visual en `DESIGN.md`.
- Contenido: el seed (spec 05) traerá usuarios y posts ficticios realistas. No hay testimonios, métricas, usuarios reales ni prensa: no se inventan.

## Product Principles

1. **Lo vivo primero**: lo más reciente se ve y se siente reciente; el timeline es cronológico y la UI reacciona al instante.
2. **Respuesta inmediata y honesta**: acciones optimistas que siempre terminan reflejando el estado real del servidor; nada se duplica con doble clic o reintentos.
3. **Gente antes que ruido**: el contenido y las personas que seguís mandan; la interfaz acompaña sin competir.
4. **Mobile-first de verdad**: cada pantalla se piensa primero para una mano y una pantalla chica.
5. **Construido para ser verificado**: cada flujo es testeable (roles, textos, `data-testid`) y funciona igual en mobile y desktop.

## Accessibility & Inclusion

Teclado y foco visible en todo; botones de solo ícono con `aria-label`; áreas táctiles de 44 px en mobile; contraste AA en claro y oscuro; animaciones que respetan `prefers-reduced-motion`.
