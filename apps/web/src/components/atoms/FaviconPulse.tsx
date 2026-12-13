'use client';

import { useEffect } from 'react';

/**
 * Garantiza que el favicon apunte al SVG animado.
 * Chrome y Firefox animan CSS dentro de SVG favicon; Safari usa el PNG estático (icon.tsx).
 * Next.js emite el <link rel="icon"> del PNG por defecto; este componente lo precede con el SVG.
 */
export function FaviconPulse() {
  useEffect(() => {
    if (document.querySelector('link[rel="icon"][data-pulse-svg]')) return;

    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    link.href = '/icon.svg';
    link.setAttribute('data-pulse-svg', '');

    // Precede al <link rel="icon"> que emitió Next.js para tener mayor precedencia.
    const existing = document.querySelector('link[rel="icon"]');
    if (existing) {
      document.head.insertBefore(link, existing);
    } else {
      document.head.appendChild(link);
    }
  }, []);

  return null;
}
