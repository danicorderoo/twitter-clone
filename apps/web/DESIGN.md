---
name: Pulse
description: Red de posts cortos de la comunidad tech, construida sobre una grilla a la vista.
colors:
  paper: '#ffffff'
  paper-night: '#0b0b0c'
  ink: '#111111'
  ink-night: '#f2f2f0'
  graphite: '#595c63'
  graphite-night: '#9a9ca3'
  hairline: '#e3e8f0'
  hairline-night: '#22252b'
  field-rule: '#8a8f98'
  field-rule-night: '#5f636d'
  ink-wash: 'rgb(17 17 17 / 4%)'
  ink-wash-night: 'rgb(242 242 240 / 5%)'
  ultramarine: '#0047ff'
  ultramarine-deep: '#0039cc'
  on-ultramarine: '#ffffff'
  ultramarine-ink: '#0047ff'
  ultramarine-ink-night: '#809cff'
  plane-grid: 'rgb(255 255 255 / 16%)'
  like: '#e0245e'
  like-night: '#ff5c8a'
  signal-red: '#c8231b'
  signal-red-night: '#ff6b5b'
typography:
  display:
    fontFamily: "'Archivo Variable', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: '2rem'
    fontWeight: 700
    lineHeight: '2.25rem'
    letterSpacing: '-0.02em'
    fontVariation: "'wdth' 125"
  headline:
    fontFamily: "'Archivo Variable', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: '1.25rem'
    fontWeight: 700
    lineHeight: '1.5rem'
    letterSpacing: '-0.01em'
    fontVariation: "'wdth' 125"
  lead:
    fontFamily: "'Archivo Variable', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: '1.25rem'
    fontWeight: 500
    lineHeight: '1.5rem'
  body:
    fontFamily: "'Archivo Variable', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: '0.9375rem'
    fontWeight: 400
    lineHeight: '1.375rem'
    fontFeature: "'tnum' 1"
  label:
    fontFamily: "'Archivo Variable', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: '0.8125rem'
    fontWeight: 600
    lineHeight: '1.125rem'
  button:
    fontFamily: "'Archivo Variable', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    fontSize: '0.9375rem'
    fontWeight: 600
    lineHeight: '1.375rem'
    letterSpacing: '0.01em'
rounded:
  none: '0px'
spacing:
  unit: '4px'
  cell: '14px'
  cell-lg: '20px'
  cell-xl: '24px'
  gutter: '16px'
  field-gap: '20px'
components:
  button-primary:
    backgroundColor: '{colors.ultramarine}'
    textColor: '{colors.on-ultramarine}'
    typography: '{typography.button}'
    rounded: '{rounded.none}'
    padding: '0 24px'
    height: '48px'
  button-primary-hover:
    backgroundColor: '{colors.ultramarine-deep}'
  button-contrast:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.paper}'
    typography: '{typography.button}'
    rounded: '{rounded.none}'
    padding: '0 16px'
    height: '44px'
  button-outline:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.button}'
    rounded: '{rounded.none}'
    padding: '0 16px'
    height: '44px'
  button-outline-hover:
    backgroundColor: '{colors.ink-wash}'
  text-input:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.none}'
    padding: '0 12px'
    height: '48px'
  field-label:
    textColor: '{colors.ink}'
    typography: '{typography.label}'
  inline-alert:
    textColor: '{colors.signal-red}'
    typography: '{typography.body}'
    rounded: '{rounded.none}'
    padding: '12px 16px'
  brand-plane:
    backgroundColor: '{colors.ultramarine}'
    textColor: '{colors.on-ultramarine}'
    typography: '{typography.lead}'
    rounded: '{rounded.none}'
---

# Design System: Pulse

## Overview

**Creative North Star: "La Grilla de Crouwel"**

Pulse se arma sobre una grilla de construcción que queda a la vista. Una sola medida, la celda (`--cell`), define el logotipo, los filetes de la grilla y el ritmo del formulario en las pantallas de acceso: la construcción no se esconde, es la marca. La grilla vive solo sobre el plano ultramar; el papel queda limpio. Lo nuevo se construye celda por celda: las celdas del logotipo «pulse» se encienden en orden aleatorio al primer paint, y detrás de él las celdas del plano laten al azar, como toda la comunidad pulsando por una idea.

El mundo es papel y tinta: blanco papel de día, casi negro de noche, tinta casi negra, filetes finos de grilla, y un único plano ultramar que se gana el lugar como relleno de la acción principal y del panel de marca. La tipografía es una grotesk de ancho variable (Archivo): expandida y en negrita para títulos, normal para el texto. Las esquinas son rectas en todo; la profundidad se da con filetes, no con sombras.

La densidad es la de una red social (navegación, timeline, columna lateral se conservan); lo propio está en la grilla, la paleta, las esquinas y los gestos de construcción y pulso. Rechazo confirmado: la red social de píldoras azules sobre blanco con tipografía del sistema.

**Key Characteristics:**

- Grilla de construcción visible solo sobre el plano ultramar, medida desde arriba a la izquierda de la página; el papel no lleva grilla.
- Un único plano ultramar (relleno), separado del ultramar como tinta (enlaces, foco, caret).
- Archivo variable autoalojada: ancho 125 % para títulos, 100 % para texto; números tabulares en todo el body.
- Esquinas a 0 px en todo componente.
- Dos gestos de marca, ambos sobre el plano: el logotipo que se construye al entrar y el campo de celdas que laten de fondo; microinteracciones cortas con ease-out exponencial.
- Claro y oscuro por `prefers-color-scheme`; el plano ultramar no cambia entre modos.

## Colors

Papel, tinta y grafito con un solo color saturado; el ultramar es un plano, no un adorno. Cada neutro tiene su par nocturno (sufijo `-night`) que se activa con `prefers-color-scheme: dark`.

### Primary

- **Plano Ultramar** (`ultramarine`): relleno de la acción principal de cada pantalla y del panel de marca de las pantallas de acceso. Igual en claro y oscuro. Hover y activo en **Ultramar Profundo** (`ultramarine-deep`).
- **Blanco sobre Plano** (`on-ultramarine`): todo texto, logotipo y celda dibujados sobre el plano; las celdas que laten usan este blanco a baja opacidad.
- **Ultramar Tinta** (`ultramarine-ink` / `ultramarine-ink-night`): el ultramar usado como texto o trazo sobre papel: enlaces, anillo de foco, borde de campo enfocado, caret. De noche sube a un azul aclarado para mantener ≥ 4.5:1.
- **Grilla sobre Plano** (`plane-grid`): blanco al 16 % para los filetes de la grilla dibujada sobre el ultramar.

### Neutral

- **Papel** (`paper` / `paper-night`): fondo de página y de campos; también `theme-color` del navegador.
- **Tinta** (`ink` / `ink-night`): texto principal, relleno del botón de contraste, borde del botón outline.
- **Grafito** (`graphite` / `graphite-night`): texto secundario y placeholders (≥ 4.5:1 contra el papel).
- **Filete** (`hairline` / `hairline-night`): separadores entre columnas, filas y pie de formulario.
- **Filete de Campo** (`field-rule` / `field-rule-night`): borde en reposo de los campos y pulgar de la scrollbar; ≥ 3:1 contra el papel (WCAG 1.4.11).
- **Lavado de Tinta** (`ink-wash` / `ink-wash-night`): fondo de hover de filas y del botón outline.

### Semánticos

- **Rojo Señal** (`signal-red` / `signal-red-night`): errores de campo y de formulario, acciones destructivas. La alerta de formulario usa este rojo al 8 % como fondo.
- **Like** (`like` / `like-night`): reservado para el like activo (token definido; el componente llega con la spec de likes).

### Named Rules

**The One Plane Rule.** El ultramar como relleno aparece en un solo plano por pantalla: la acción principal o el panel de marca. No decora, no tiñe tarjetas, no hace degradés.

**The Ink-Not-Plane Rule.** Cuando el ultramar es texto o trazo sobre papel, se usa siempre `ultramarine-ink`, nunca el token de relleno: así el modo oscuro conserva el contraste.

**The Token-Only Rule.** En los componentes no se escriben hex ni valores sueltos; si falta un color, se agrega a `globals.css`.

## Typography

**Display Font:** Archivo Variable, eje de ancho al 125 % (con `system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`)
**Body Font:** Archivo Variable, ancho normal (mismo fallback)

**Character:** Una sola familia variable que cambia de ancho según el rol: expandida y apretada en títulos, como letras de cartel sobre la grilla; normal y tabular en el texto, para que horas y contadores no bailen. Se autoaloja con `@fontsource-variable/archivo/wdth.css`, sin dependencia de Google Fonts.

### Hierarchy

- **Display** (700, 32/36 px, −0.02em, ancho 125 %): títulos de las pantallas de acceso ("Log in to Pulse"). Desde `lg:` se mide en celdas: 1.75 celdas de cuerpo sobre 2 celdas de interlínea (35/40 px a 1024 px, 42/48 px a 1280 px).
- **Headline** (700, 20/24 px, −0.01em, ancho 125 %): títulos de sección en encabezados fijos ("Home").
- **Lead** (500, 15 px en mobile, 20 px desde `lg:`, interlínea en celdas): la frase del panel de marca, máximo 22ch, `text-balance`.
- **Body** (400, 15/22 px, tabular): texto general, campos, enlaces.
- **Label** (600, 13/18 px): etiquetas de campo. El mismo tamaño en 400 sirve para errores de campo y metadatos.
- **Button** (600, 15/22 px, +0.01em): texto de botones.

### Named Rules

**The Two Widths Rule.** Ancho expandido solo para títulos (display y headline); todo lo demás en ancho normal. El contraste de ancho, no de familia, arma la jerarquía.

**The Tabular Body Rule.** `font-variant-numeric: tabular-nums` vive en el body; no se desactiva por componente.

## Layout

**La celda.** `--cell` vale 14 px en mobile, 20 px desde 1024 px y 24 px desde 1280 px. La grilla visible se dibuja solo sobre el plano ultramar, medida desde arriba a la izquierda de la página. La celda sigue rigiendo el ritmo del formulario de acceso desde `lg:` aunque el papel no muestre la grilla: márgenes, columnas, interlíneas y separaciones en celdas enteras. Fuera de eso, el espaciado es múltiplo de 4 px.

**Pantallas de acceso.** Mobile: banda ultramar arriba (padding de 2 celdas arriba, 1 a los lados y abajo) con la frase y el logotipo; formulario debajo, ancho máximo 384 px, centrado, padding 16 px (32 px desde `sm:`), separación entre campos de 20 px. Desde `lg:` (1024 px): dos columnas; el plano mide 24 celdas de ancho y el alto de la ventana (sticky), con el padding inferior ajustado para que la base del logotipo caiga sobre una línea de la grilla; el formulario se coloca a 4 celdas del borde, mide 20 celdas de ancho y separa campos, título, botón y pie por una celda. El papel no lleva grilla en ningún ancho.

**Pantallas con sesión.** Estructura de red social con anchos fijos: navegación 275 px con texto (≥ 1265 px) u 88 px solo íconos, timeline de 600 px con filetes laterales, columna derecha de 350 px desde `lg:`, barra inferior de 56 px en mobile. Hoy `/home` es un shell provisional con encabezado; el timeline llega con su spec.

### Named Rules

**The Whole Cells Rule.** Donde rige la celda, nada se coloca a media celda: márgenes, anchos e interlíneas son múltiplos de `--cell`.

**The Plane-Only Grid Rule.** La grilla de construcción se dibuja solo sobre el plano ultramar. El papel es liso: se separa con filetes, nunca con una trama.

## Elevation & Depth

Plano por completo. No hay sombras de tarjeta, vidrio ni degradés; la profundidad se expresa con filetes de 1 px (`hairline`) y con el cambio de material entre papel y plano ultramar. La única "sombra" del sistema es un filete interior de 1 px (`box-shadow: inset 0 0 0 1px`) que engrosa el borde de un campo a 2 px en foco o error; es trazo, no elevación. Los encabezados fijos llevan filete inferior.

### Named Rules

**The Hairline Rule.** Si algo necesita separarse, se le da un filete de 1 px, no una sombra.

## Shapes

Esquinas rectas (0 px) en botones, campos, alertas, paneles, imágenes y avatares: la grilla no redondea. La forma recurrente es la celda cuadrada: el logotipo es una matriz de celdas de 9 filas (2 de ascendentes, 5 de altura de x, 2 de descendentes) con juntas visibles (cada celda ocupa el 88 % de su módulo), y la grilla del plano repite ese mismo módulo.

## Components

### Buttons

Rectangulares, firmes, sin adorno; se hunden apenas al presionar.

- **Shape:** esquinas rectas (0 px).
- **Primary:** plano ultramar con texto blanco. Tamaño `lg` 48 px de alto, 24 px de padding horizontal, ancho completo en formularios; una por pantalla.
- **Contrast:** tinta sobre papel (texto en color papel); hover al 85 % de la tinta. Para acciones fuertes secundarias (p. ej. Follow).
- **Outline:** filete de 1 px en tinta, texto en tinta, hover con lavado de tinta. Para acciones secundarias (Log out, Following).
- **Tamaños:** `md` 44 px de alto en mobile (táctil) y 36 px desde `sm:`, padding 16 px; `lg` 48 px siempre.
- **Hover / Focus / Active:** transición de fondo y transform de 150 ms ease-out; foco visible con outline de 2 px en `ultramarine-ink`, offset 2 px; `active` escala a 0.985. Deshabilitado al 50 % de opacidad, sin hundimiento.

### Inputs / Fields

- **Style:** rectángulo de 48 px de alto, fondo papel, borde de 1 px en `field-rule`, padding horizontal 12 px, placeholder en grafito.
- **Focus:** sin outline; el borde pasa a `ultramarine-ink` y un filete interior lo engrosa a 2 px (150 ms ease-out).
- **Error:** borde y filete interior en rojo señal, `aria-invalid`; el mensaje aparece debajo en 13 px rojo señal, bajando 4 px con fade (180 ms) y asociado por `aria-describedby`.
- **Label:** encima, 13 px semibold en tinta, a 6 px del campo.

### Inline Alert

Error de formulario con `role="alert"`: filete de 1 px en rojo señal, fondo rojo señal al 8 %, texto 15 px medium en rojo señal, padding 12 × 16 px. Entra trazándose de izquierda a derecha (`clip-path`, 240 ms, `[0.16, 1, 0.3, 1]`), como una línea sobre la grilla.

### Navigation

Enlaces de texto en `ultramarine-ink`, medium, subrayado al hover (offset 0.2em, 1 px). La navegación principal (barra inferior en mobile, columna en desktop) existe como estructura en `AppShell`, pero su contenido llega con la spec del timeline.

### Logotipo de celdas (Signature)

`Logo` dibuja «pulse» (`wordmark`) o la «p» (`mark`) como celdas SVG en `currentColor`, con nombre accesible "Pulse". Sobre el plano con grilla mide 9 celdas de alto, así cada letra cae exactamente sobre las líneas. Con `animated`, cada celda se enciende con un parpadeo de 420 ms (opacidad 0 → 1 → 0.45 → 1, `cubic-bezier(0.33, 1, 0.68, 1)`) en un orden aleatorio repartido en 1,1 s tras 120 ms. El orden sale de una permutación con semilla fija, así el servidor y el cliente coinciden; con `prefers-reduced-motion` aparece completa.

### Brand Plane (Signature)

Panel ultramar de las pantallas de acceso: grilla de `plane-grid` en el módulo `--cell`, campo de pulsos de fondo, frase de marca arriba (lead, 22ch) y logotipo monumental abajo, márgenes en celdas enteras. Es la única superficie con grilla.

### Campo de pulsos (Signature)

`PulseField` enciende celdas al azar de la grilla del plano: hasta 22 a la vez, cada una un relleno blanco a baja opacidad (pico entre 0.14 y 0.42) inset 1 px dentro de los filetes, que aparece y se apaga en 1.6–3.4 s y luego salta a otra celda al azar con un ritmo nuevo. Arranques escalonados al azar (0–3 s). Corre continuamente detrás del logotipo, es decorativo (`aria-hidden`, sin eventos de puntero) y no anima con `prefers-reduced-motion`. Alude a toda la comunidad latiendo por una misma idea.

## Do's and Don'ts

### Do:

- **Do** medir en celdas (`--cell`: 14 / 20 / 24 px) el plano y el formulario de acceso, y en múltiplos de 4 px lo demás.
- **Do** dibujar la grilla de construcción solo sobre el plano ultramar.
- **Do** usar el ultramar como relleno en un solo plano por pantalla, y `ultramarine-ink` siempre que sea texto, foco o trazo.
- **Do** títulos en Archivo al 125 % de ancho, negrita, tracking −0.01 a −0.02em; texto en ancho normal.
- **Do** separar con filetes de 1 px (`hairline`) y mantener las esquinas a 0 px.
- **Do** dar foco visible con outline de 2 px en `ultramarine-ink` y offset de 2 px; áreas táctiles de 44 px en mobile.
- **Do** animar microinteracciones en ≤ 240 ms con `[0.16, 1, 0.3, 1]`, partiendo de un estado ya visible, y respetar `prefers-reduced-motion` (Motion con `reducedMotion="user"`, CSS con su media query).
- **Do** vestir las superficies del navegador: selección en ultramar con texto blanco, caret `ultramarine-ink`, scrollbar en `field-rule`.

### Don't:

- **Don't** redondear esquinas ni usar formas de píldora.
- **Don't** usar sombras de elevación, vidrio (`backdrop-blur` con fondo translúcido) ni degradés.
- **Don't** animar nada más en el primer viewport además del logotipo que se construye y el campo de pulsos del plano.
- **Don't** dibujar la grilla sobre el papel.
- **Don't** usar rebotes ni easing elástico.
- **Don't** escribir hex o valores sueltos en componentes; los colores salen de los tokens de `globals.css`.
- **Don't** usar tipografía del sistema como fuente de títulos ni mezclar otra familia con Archivo.
