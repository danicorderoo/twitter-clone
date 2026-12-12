import { clsx } from 'clsx';
import type { CSSProperties } from 'react';

/**
 * Letras de Pulse construidas sobre una grilla de celdas (mundo «grilla de Crouwel»).
 * Filas 0–1: ascendente · 2–6: altura de x · 7–8: descendente. `#` = celda llena.
 */
const GLYPHS: Record<string, { top: number; rows: string[] }> = {
  p: { top: 2, rows: ['####', '#..#', '#..#', '#..#', '####', '#...', '#...'] },
  u: { top: 2, rows: ['#..#', '#..#', '#..#', '#..#', '####'] },
  l: { top: 0, rows: ['#', '#', '#', '#', '#', '#', '#'] },
  s: { top: 2, rows: ['####', '#...', '####', '...#', '####'] },
  e: { top: 2, rows: ['####', '#..#', '####', '#...', '####'] },
};

const ROWS = 9;

interface Cell {
  x: number;
  y: number;
}

/** Celdas de una palabra, en orden de lectura (letra por letra, fila por fila). */
function cellsOf(word: string): { cells: Cell[]; width: number } {
  const cells: Cell[] = [];
  let x = 0;
  for (const char of word) {
    const glyph = GLYPHS[char]!;
    glyph.rows.forEach((row, rowIndex) => {
      [...row].forEach((mark, col) => {
        if (mark === '#') cells.push({ x: x + col, y: glyph.top + rowIndex });
      });
    });
    x += glyph.rows[0]!.length + 1;
  }
  return { cells, width: x - 1 };
}

const WORDMARK = cellsOf('pulse');
const MARK = cellsOf('p');

/** Cuánto tarda en encenderse todo el logotipo (la última celda arranca acá). */
const LIGHT_UP_SPREAD_MS = 1100;

/**
 * Orden de encendido: una permutación al azar con semilla fija (mulberry32 + Fisher–Yates).
 * Parece aleatorio, pero es igual en el servidor y en el cliente, así no rompe la hidratación.
 */
function lightUpDelays(count: number, seed = 0x9e3779b9): number[] {
  let state = seed;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: count }, (_, index) => index);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const delays = new Array<number>(count);
  order.forEach((cell, rank) => {
    delays[cell] = Math.round((rank / Math.max(1, count - 1)) * LIGHT_UP_SPREAD_MS);
  });
  return delays;
}

const WORDMARK_DELAYS = lightUpDelays(WORDMARK.cells.length);
const MARK_DELAYS = lightUpDelays(MARK.cells.length);

export interface LogoProps {
  /** `mark`: solo la «p». `wordmark`: «pulse» completo. */
  variant?: 'mark' | 'wordmark';
  /** Enciende las celdas del logotipo en orden aleatorio al aparecer (respeta `prefers-reduced-motion`). */
  animated?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Logotipo de Pulse armado en celdas. Las celdas dejan ver sus juntas: la construcción es la marca.
 * Toma el color de `currentColor`. Nombre accesible "Pulse".
 */
export function Logo({ variant = 'mark', animated = false, className, style }: LogoProps) {
  const { cells, width } = variant === 'wordmark' ? WORDMARK : MARK;
  const delays = variant === 'wordmark' ? WORDMARK_DELAYS : MARK_DELAYS;
  // La «p» sola no usa la fila de ascendentes: se recorta el viewBox a sus 7 filas.
  const top = variant === 'wordmark' ? 0 : 2;
  const height = ROWS - top;
  return (
    <svg
      role="img"
      aria-label="Pulse"
      viewBox={`0 ${top} ${width} ${height}`}
      className={clsx('block', className)}
      style={style}
      fill="currentColor"
    >
      {cells.map(({ x, y }, index) => (
        <rect
          key={`${x}-${y}`}
          x={x + 0.06}
          y={y + 0.06}
          width={0.88}
          height={0.88}
          className={animated ? 'logo-cell' : undefined}
          style={animated ? ({ '--delay': `${delays[index]}ms` } as CSSProperties) : undefined}
        />
      ))}
    </svg>
  );
}
