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

export interface LogoProps {
  /** `mark`: solo la «p». `wordmark`: «pulse» completo. */
  variant?: 'mark' | 'wordmark';
  /** Construye el logotipo celda por celda al aparecer (respeta `prefers-reduced-motion`). */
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
          style={animated ? ({ '--i': index } as CSSProperties) : undefined}
        />
      ))}
    </svg>
  );
}
