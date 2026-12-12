---
inclusion: always
---

# Marca: Pulse

El producto se llama **Pulse**. Es la referencia para todo el branding: nombre, jerga, textos de la interfaz, títulos, metadatos, README e identidad visual.

## Idioma

**Pulse es un producto anglo parlante: todo lo que ve la persona usuaria está en inglés (en-US).** Eso incluye textos de la UI, `aria-label`, títulos y metadatos de página, placeholders, mensajes de error y de estado vacío, y fechas (`3m`, `2h`, `Dec 12`). `<html lang="en">`.

Lo interno del equipo sigue en español: specs, steering, skills, documentación técnica, commits, comentarios del código y nombres de los tests.

## Nombre

- Siempre **Pulse**, con mayúscula inicial. En títulos de página: `<Section> / Pulse` (la portada solo `Pulse`).
- En la interfaz no aparecen "Twitter" ni "X", ni sus términos de marca ("tweet", "retweet"). "Clon de Twitter/X" solo se usa para explicar el challenge (README, docs técnicas).

## Vocabulario e identidad

La identidad gira en torno a estas formas de participar. La columna "Pulse (UI)" es la que va en pantalla; la de X es solo de referencia y la de docs es cómo lo nombramos en specs y documentación.

| Concepto en X | Pulse (UI, inglés)         | En docs (español) | Ejemplos de texto en la UI       |
| ------------- | -------------------------- | ----------------- | -------------------------------- |
| Twittear      | **Post** (verbo)           | postear           | botón "Post", "Posting…"         |
| Tweet         | **Post** (sustantivo)      | publicación       | "Post deleted", "No posts yet"   |
| Retweet       | **Share**                  | compartir         | "Share", "Shared by Ana"         |
| Quote Tweet   | **Quote**                  | citar             | "Quote", "Quoted post"           |
| Likes         | **Like**                   | likes             | "Like" / "Unlike", "12 likes"    |
| Hilos         | **Thread**                 | hilos             | "Show thread", "Continue thread" |
| Tendencias    | **Trends** (interacciones) | tendencias        | "Trends", "Trending on Pulse"    |

## Reglas de uso

- **Código, API y base usan los nombres del dominio en inglés** (`Tweet`, `/api/tweets`, `like`, `follow`): coinciden con la rúbrica y las specs. El vocabulario de Pulse es para lo que lee la persona usuaria.
- La UI no muestra el `message` de los errores de la API: elige su propio texto en inglés según el `code` (`USERNAME_TAKEN` → "That username is taken").
- En los escenarios Gherkin (en español), los textos de la UI citados entre comillas van en inglés, tal como aparecen en pantalla.
- **Alcance**: share, quote, threads y trends son parte de la identidad pero hoy están fuera del alcance del challenge (ver `product.md`). No se construyen sin una spec; mientras tanto no aparecen en la UI.
- **Identidad visual propia** («grilla de Crouwel»): la grilla de construcción a la vista, un único plano ultramar, Archivo expandida en títulos y el logotipo «pulse» armado en celdas. Referencia: `apps/web/DESIGN.md`; reglas operativas en la skill `diseno-ui`. No usamos logo, tipografía, íconos ni colores de X.
