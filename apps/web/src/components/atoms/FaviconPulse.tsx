'use client';

import { useEffect } from 'react';

const CYCLE_MS = 2400;

function color(t: number): string {
  const ease = 0.5 - Math.cos(Math.PI * t) / 2;
  const r = Math.round(0x59 + (0x00 - 0x59) * ease);
  const g = Math.round(0x5c + (0x47 - 0x5c) * ease);
  const b = Math.round(0x63 + (0xff - 0x63) * ease);
  return `rgb(${r},${g},${b})`;
}

/**
 * Anima el favicon en Chrome reemplazando el <link> completo cada frame.
 * Actualizar solo el href no es suficiente — Chrome cachea el icono resuelto
 * y no lo re-lee. Crear un nodo nuevo fuerza la re-lectura.
 */
export function FaviconPulse() {
  useEffect(() => {
    const SIZE = 32;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;

    // Elimina cualquier favicon existente.
    document.querySelectorAll('link[rel~="icon"]').forEach((el) => el.remove());

    let current: HTMLLinkElement | null = null;
    let raf: number;
    let start: number | null = null;

    function tick(ts: number) {
      if (start === null) start = ts;
      const t = ((ts - start) % CYCLE_MS) / CYCLE_MS;

      ctx.fillStyle = color(t);
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Nodo nuevo cada frame — único método que Chrome respeta.
      const next = document.createElement('link');
      next.rel = 'icon';
      next.type = 'image/png';
      next.href = canvas.toDataURL('image/png');
      document.head.appendChild(next);
      current?.remove();
      current = next;

      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      current?.remove();
    };
  }, []);

  return null;
}
