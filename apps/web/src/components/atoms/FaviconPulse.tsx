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

export function FaviconPulse() {
  useEffect(() => {
    const SIZE = 32;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;

    // Elimina todos los <link rel="icon"> existentes y deja solo el nuestro.
    document
      .querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]')
      .forEach((el) => el.remove());

    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/png';
    document.head.appendChild(link);

    let raf: number;
    let start: number | null = null;

    function tick(ts: number) {
      if (start === null) start = ts;
      const t = ((ts - start) % CYCLE_MS) / CYCLE_MS;
      ctx.fillStyle = color(t);
      ctx.fillRect(0, 0, SIZE, SIZE);
      link.href = canvas.toDataURL('image/png');
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      link.remove();
    };
  }, []);

  return null;
}
