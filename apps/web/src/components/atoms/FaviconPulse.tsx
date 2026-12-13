'use client';

import { useEffect } from 'react';

const CYCLE_MS = 2400;

/** Interpola entre dos colores hex al 50% del ciclo con ease sinusoidal. */
function color(t: number): string {
  // t: 0→1 en un ciclo. ease: 0 en los extremos, 1 en el centro.
  const ease = 0.5 - Math.cos(Math.PI * t) / 2;
  // grafito #595c63 → ultramar #0047ff
  const r = Math.round(0x59 + (0x00 - 0x59) * ease);
  const g = Math.round(0x5c + (0x47 - 0x5c) * ease);
  const b = Math.round(0x63 + (0xff - 0x63) * ease);
  return `rgb(${r},${g},${b})`;
}

/**
 * Anima el favicon con canvas + requestAnimationFrame: gris grafito → ultramar → gris en loop.
 * Funciona en Chrome, Firefox y Edge. No renderiza nada visible.
 */
export function FaviconPulse() {
  useEffect(() => {
    const SIZE = 32;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;

    // Crea o reutiliza el <link> dedicado a esta animación.
    let link = document.querySelector<HTMLLinkElement>('link[data-pulse-favicon]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      link.setAttribute('data-pulse-favicon', '');
      link.setAttribute('sizes', '32x32');
      // Precede al primer <link rel="icon"> para tener mayor precedencia.
      const first = document.querySelector('link[rel="icon"]');
      first ? document.head.insertBefore(link, first) : document.head.appendChild(link);
    }

    let raf: number;
    let start: number | null = null;

    function tick(ts: number) {
      if (start === null) start = ts;
      const t = ((ts - start) % CYCLE_MS) / CYCLE_MS;
      ctx.fillStyle = color(t);
      ctx.fillRect(0, 0, SIZE, SIZE);
      link!.href = canvas.toDataURL();
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return null;
}
