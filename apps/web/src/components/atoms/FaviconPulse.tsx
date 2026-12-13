'use client';

import { useEffect } from 'react';

/** Duración de un ciclo completo gris → azul → gris, en ms. Igual que la animación CSS. */
const CYCLE_MS = 2400;

/** Gris grafito (#595c63 en claro, pero el favicon es independiente del modo). */
const COLOR_REST = '#595c63';
/** Ultramar (#0047ff). */
const COLOR_PEAK = '#0047ff';

/** Interpola entre dos colores hex en el intervalo [0, 1]. */
function lerp(a: string, b: string, t: number): string {
  const hex = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  const r = (s: string) => [hex(s, 1), hex(s, 3), hex(s, 5)] as const;
  const [ar, ag, ab] = r(a);
  const [br, bg, bb] = r(b);
  const ch = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${ch(ar + (br - ar) * t)}${ch(ag + (bg - ag) * t)}${ch(ab + (bb - ab) * t)}`;
}

/** ease simétrico: sube y baja igual, como cubic-bezier(0.45, 0, 0.55, 1). */
function eased(t: number): number {
  // sin suave equivalente
  return 0.5 - Math.cos(Math.PI * t) / 2;
}

/**
 * Actualiza el favicon con un pixel que late de gris a azul ultramar en loop.
 * No renderiza nada visible; solo manipula el <link rel="icon"> del head.
 */
export function FaviconPulse() {
  useEffect(() => {
    const SIZE = 32;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;

    // Busca o crea el <link rel="icon"> que podemos actualizar.
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-pulse]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      link.setAttribute('data-pulse', '');
      // Inserta antes del primer <link rel="icon"> existente para tener precedencia,
      // o al final del <head> si no hay ninguno.
      const existing = document.querySelector('link[rel="icon"]');
      if (existing) {
        document.head.insertBefore(link, existing);
      } else {
        document.head.appendChild(link);
      }
    }

    let raf: number;
    let startTime: number | null = null;

    function draw(ts: number) {
      if (startTime === null) startTime = ts;
      const elapsed = (ts - startTime) % CYCLE_MS;
      const t = elapsed / CYCLE_MS; // 0 → 1 en un ciclo
      const color = lerp(COLOR_REST, COLOR_PEAK, eased(t));

      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, SIZE, SIZE);

      link!.href = canvas.toDataURL('image/png');
      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return null;
}
