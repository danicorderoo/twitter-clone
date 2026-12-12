---
name: frontend-atomico
description: Usar antes de crear, modificar o maquetar cualquier componente de apps/web. Aplica Atomic Design, obliga a buscar si ya existe antes de crear y define las convenciones del front.
---

# Frontend con Atomic Design

## 1. Antes de maquetar (siempre)

1. Descomponé la pantalla en piezas y listalas.
2. Buscá cada una en `docs/ui/catalogo-componentes.md` y en `apps/web/src/components/` (por nombre **y** por función: un `Chip` puede ser el `Badge` que ya existe).
3. Decidí para cada pieza, en este orden: **reusar** → **extender** con una prop o variante → **componer** con piezas existentes → **crear**.
4. Antes de escribir código, mostrá la tabla: pieza · nivel · decisión · componente.

## 2. Niveles

| Nivel        | Qué es                               | Ejemplos                                       | Puede importar         |
| ------------ | ------------------------------------ | ---------------------------------------------- | ---------------------- |
| Partículas   | tokens de diseño (skill `diseno-ui`) | color, espaciado, radio                        | —                      |
| `atoms/`     | elemento indivisible                 | `Button`, `Avatar`, `Input`, `Icon`, `Spinner` | partículas             |
| `molecules/` | pocos átomos con una función         | `UserInfo`, `TweetAction`, `FormField`         | átomos                 |
| `organisms/` | sección completa de la interfaz      | `TweetCard`, `TweetComposer`, `SideNav`        | moléculas, átomos      |
| `templates/` | estructura de página sin datos       | `AppShell`, `AuthLayout`                       | organismos hacia abajo |
| páginas      | `src/app/**`                         | rutas                                          | templates y features   |

Las dependencias van solo hacia abajo. Un átomo que necesita una molécula está mal clasificado.

## 3. Dónde va cada cosa

- `src/components/<nivel>/`: presentación pura. Recibe datos y callbacks por props; no llama a la API ni usa TanStack Query.
- `src/features/<x>/`: hooks y contenedores que conectan datos con esos componentes.
- `src/lib/`: clientes de la API (`lib/api/client.ts` y `server.ts`) y utilidades sin UI.

## 4. Convenciones

- Un componente por archivo, `PascalCase.tsx`, export nombrado.
- Props tipadas, sin `any`. Tipos de la API desde `schema.d.ts`; límites y esquemas desde `@tc/shared`.
- Variantes con props (`variant`, `size`), no con componentes duplicados (`BlueButton`).
- `"use client"` solo en el componente que lo necesita.
- Solo tokens para estilos.
- Imágenes con `next/image`.
- Elementos semánticos y nombres accesibles: los pasos de Playwright seleccionan por rol y texto, no por clases.
- Sin abstracciones por las dudas: se generaliza cuando aparece el segundo uso.

## 5. Al terminar

- Agregá o actualizá la fila en `docs/ui/catalogo-componentes.md`, en el mismo commit.
- Si reemplazaste un componente, borrá el anterior y su fila.
- `pnpm check:ui` (catálogo y capas; la columna Ruta va completa, desde `apps/web/`) y `pnpm typecheck`.
