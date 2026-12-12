---
name: diseno-ui
description: Usar al diseñar o maquetar cualquier pantalla o componente de apps/web (colores, tipografía, espaciado, layout, estados, responsive, accesibilidad). Define la estética inspirada en X y sus tokens.
---

# Diseño de la UI

Estética **inspirada en X**: densa, plana, centrada en el contenido. No usamos su logo, su nombre, su tipografía (Chirp) ni sus archivos de íconos.

Antes de crear un componente, seguí también la skill `frontend-atomico`.

## Tokens (las "partículas")

Viven en `apps/web/src/app/globals.css` (`@theme` de Tailwind). En los componentes **no se escriben colores hex ni valores sueltos**: si falta un token, se agrega ahí.

Los valores son una aproximación a X:

| Token                      | Claro             | Oscuro                  |
| -------------------------- | ----------------- | ----------------------- |
| `background`               | `#ffffff`         | `#000000`               |
| `foreground`               | `#0f1419`         | `#e7e9ea`               |
| `muted` (texto secundario) | `#536471`         | `#71767b`               |
| `border`                   | `#eff3f4`         | `#2f3336`               |
| `hover` (fondo de fila)    | `rgb(0 0 0 / 3%)` | `rgb(255 255 255 / 3%)` |
| `accent`                   | `#1d9bf0`         | `#1d9bf0`               |
| `like`                     | `#f91880`         | `#f91880`               |
| `danger`                   | `#f4212e`         | `#f4212e`               |

- Tipografía: stack del sistema. Base 15px / 20px; secundario 13px; títulos 20px en negrita.
- Espaciado: múltiplos de 4px.
- Radios: `full` para botones, inputs de búsqueda y avatares; 16px para tarjetas, modales e imágenes.
- Sin sombras en el timeline: se separa con bordes de 1px.

## Layout

| Ancho       | Navegación izquierda | Columna central    | Columna derecha |
| ----------- | -------------------- | ------------------ | --------------- |
| ≥ 1265px    | 275px con texto      | 600px              | 350px           |
| 1005–1264px | 88px solo íconos     | 600px              | 290px           |
| 500–1004px  | 88px solo íconos     | fluida, máx. 600px | oculta          |
| < 500px     | barra inferior       | 100%               | oculta          |

El encabezado de la columna central es fijo, con fondo translúcido y desenfoque.

## Patrones de componentes

- **Botón primario**: píldora, negrita, alto 36px (52px el de publicar en la navegación). Publicar usa `accent`; Seguir usa `foreground` sobre `background`.
- **Seguir / Siguiendo**: "Siguiendo" es con borde; al pasar el mouse dice "Dejar de seguir" en `danger`.
- **Tweet**: avatar de 40px a la izquierda; a la derecha nombre, `@usuario · tiempo`, texto, imagen y acciones. Toda la fila tiene hover.
- **Acciones**: ícono + contador en `muted`; al hover toman su color con un círculo de fondo al 10%.
- **Composer**: textarea sin borde que crece; contador circular que avisa a los 20 caracteres del límite. El límite sale de `LIMITS` en `@tc/shared`.
- **Íconos**: un solo set (`lucide-react`), 20px en acciones y 26px en la navegación.

## Obligatorio en cada pantalla

- Estados de carga (skeleton), vacío, error con reintento y éxito.
- Likes y follows optimistas, con reversión si la API falla.
- Claro y oscuro.
- Teclado y foco visible; botones de solo ícono con `aria-label`; áreas táctiles de 44px como mínimo en móvil.
- Textos de la UI en inglés (en-US) con el vocabulario de Pulse (`.kiro/steering/brand.md`): "Post", "Share", "Like".

## Verificar

Mirá la pantalla en el navegador a 375px y 1280px, en claro y oscuro, antes de dar la tarea por terminada.
