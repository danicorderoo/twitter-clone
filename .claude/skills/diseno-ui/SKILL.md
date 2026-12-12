---
name: diseno-ui
description: Usar al diseñar o maquetar cualquier pantalla o componente de apps/web (colores, tipografía, espaciado, layout, estados, responsive, accesibilidad, animación). Define la identidad visual propia de Pulse («grilla de Crouwel») y sus tokens.
---

# Diseño de la UI

Pulse tiene identidad propia: **la grilla de construcción a la vista es el armazón y lo nuevo se construye celda por celda** (mundo «grilla de Crouwel», elegido con la skill `impeccable`). La referencia completa del sistema es `apps/web/DESIGN.md` (+ `apps/web/.impeccable/design.json`); esta skill es el resumen operativo. La estructura sigue siendo la de una red social (navegación, timeline, columna); lo propio está en tipografía, paleta, densidad, esquinas y un único gesto de marca.

Antes de crear un componente, seguí también la skill `frontend-atomico`.

## Tokens (las "partículas")

Viven en `apps/web/src/app/globals.css` (`@theme` de Tailwind). En los componentes **no se escriben colores hex ni valores sueltos**: si falta un token, se agrega ahí.

| Token                     | Claro               | Oscuro       | Uso                                                                        |
| ------------------------- | ------------------- | ------------ | -------------------------------------------------------------------------- |
| `background`              | `#ffffff`           | `#0b0b0c`    | papel                                                                      |
| `foreground`              | `#111111`           | `#f2f2f0`    | tinta                                                                      |
| `muted`                   | `#595c63`           | `#9a9ca3`    | texto secundario (≥ 4.5:1)                                                 |
| `border`                  | `#e3e8f0`           | `#22252b`    | filetes de grilla y separadores                                            |
| `field`                   | `#8a8f98`           | `#5f636d`    | borde de campos (≥ 3:1)                                                    |
| `hover`                   | tinta al 4 %        | tinta al 5 % | fondo de fila al pasar el mouse                                            |
| `accent` / `accent-hover` | `#0047ff`/`#0039cc` | igual        | **el plano ultramar**: relleno de la acción principal y del panel de marca |
| `on-accent`               | `#ffffff`           | igual        | texto sobre `accent`                                                       |
| `accent-ink`              | `#0047ff`           | `#809cff`    | ultramar como tinta: enlaces, foco, caret                                  |
| `accent-grid`             | blanco al 16 %      | igual        | grilla dibujada sobre el plano                                             |
| `like`                    | `#e0245e`           | `#ff5c8a`    | like activo                                                                |
| `danger`                  | `#c8231b`           | `#ff6b5b`    | errores y acciones destructivas                                            |

- **Un solo plano de acento.** El ultramar es la acción principal de cada pantalla y el panel de marca; no se usa para decorar. Como texto, siempre `accent-ink`.
- **Tipografía**: Archivo variable autoalojada (`@fontsource-variable/archivo`, eje de ancho). Títulos en ancho expandido (`font-stretch-expanded`), negrita, tracking −0.01 a −0.02em; texto en ancho normal. Base 15/22, secundario 13/18, títulos de sección 20/24, títulos de acceso `text-display` 32/36. Números tabulares en todo el body.
- **Esquinas rectas** en botones, campos, tarjetas, imágenes y avatares. La grilla no redondea.
- **Elevación**: filetes de 1px; sin sombras de tarjeta ni vidrio. Encabezados fijos con fondo sólido y filete inferior.
- **Espaciado**: múltiplos de 4px. La grilla visible (`.construction-grid`) va **solo sobre el plano ultramar**; el papel es liso. En las pantallas de acceso el formulario igual respeta la celda (`--cell`) desde `lg:`.
- **Superficies del navegador**: selección en ultramar, caret `accent-ink`, scrollbar con `field`, subrayado con offset. Ya están en `globals.css`.

## Logotipo

`Logo` (atom) dibuja «pulse» o la «p» con celdas de una grilla de 9 filas (`variant` wordmark · mark). Toma `currentColor`. Sobre el plano ultramar con `.construction-grid`, la clase `logotype` lo alinea exactamente a las líneas.

## Movimiento (Motion)

- Librería: `motion` (`import { motion } from 'motion/react'`). `MotionConfig reducedMotion="user"` envuelve la app en `providers.tsx`; las animaciones CSS llevan su `@media (prefers-reduced-motion: reduce)`.
- **Gesto de marca**: las celdas del logotipo se encienden en orden aleatorio al entrar (`animated`, CSS `cell-light`, orden con semilla fija) y, detrás, las celdas del plano laten al azar (`PulseField`): toda la comunidad pulsando por una idea. Es el único movimiento continuo de la app; no se repite en otras superficies.
- Microinteracciones: ≤ 240 ms, ease-out exponencial `[0.16, 1, 0.3, 1]`, partiendo de un estado ya visible. Botones se hunden a 0.985 al presionar; errores se trazan de izquierda a derecha (`clip-path`); errores de campo bajan 4px con fade.
- Lo nuevo en el timeline entra como una celda que se arma (escala/clip desde su borde), nunca con rebotes.

## Layout

| Ancho       | Navegación izquierda | Columna central    | Columna derecha |
| ----------- | -------------------- | ------------------ | --------------- |
| ≥ 1265px    | 275px con texto      | 600px              | 350px           |
| 1005–1264px | 88px solo íconos     | 600px              | 290px           |
| 500–1004px  | 88px solo íconos     | fluida, máx. 600px | oculta          |
| < 500px     | barra inferior       | 100%               | oculta          |

Las columnas se separan con filetes `border` que funcionan como la grilla real de la página.

Pantallas de acceso (`AuthLayout`): plano ultramar con grilla, celdas que laten (`PulseField`) y logotipo (banda arriba en mobile, columna fija desde `lg:`) + formulario de ancho máximo `sm`.

## Patrones de componentes

- **Botón** (`Button`): rectangular, semibold. `primary` = plano ultramar (una por pantalla), `contrast` = tinta sobre papel (p. ej. Follow), `outline` = filete de tinta (p. ej. Following; al hover dice "Unfollow" en `danger`). Alto 44px en mobile, 36px desde `sm:` (`md`) o 48px (`lg`).
- **Campo** (`TextInput`/`FormField`): rectangular, 48px, borde `field`; el foco engrosa el filete a 2px en `accent-ink`; inválido en `danger`.
- **Post**: avatar cuadrado de 40px a la izquierda; nombre en negrita, `@username · time` en `muted` con números tabulares; texto; acciones. Toda la fila tiene hover; filas separadas por filete.
- **Acciones**: ícono + contador en `muted`; al activarse toman su color (`like`, `accent-ink`).
- **Composer**: textarea sin borde que crece; contador que avisa a los 20 caracteres del límite (`LIMITS` de `@tc/shared`).
- **Íconos**: un solo set (`lucide-react`), trazo 1.75, 20px en acciones y 26px en la navegación.

## Obligatorio en cada pantalla

- Estados de carga (skeleton de celdas rectas), vacío, error con reintento y éxito.
- Likes y follows optimistas, con reversión si la API falla.
- Claro y oscuro.
- Teclado y foco visible (`outline` 2px `accent-ink` con offset); botones de solo ícono con `aria-label`; áreas táctiles de 44px como mínimo en móvil.
- Textos de la UI en inglés (en-US) con el vocabulario de Pulse (`.kiro/steering/brand.md`): "Post", "Share", "Like".

## Verificar

Mirá la pantalla en el navegador a 375px y 1280px, en claro y oscuro, antes de dar la tarea por terminada. Para una revisión de diseño: `node apps/web/.impeccable/capture.mjs <ruta…>` (capturas en `.impeccable/review/`) y `impeccable detect --json src` desde `apps/web`.
