'use client';

import { useSyncExternalStore } from 'react';

/** Breakpoint `lg` de Tailwind (64rem): desde acá existe la columna derecha. */
export const DESKTOP_QUERY = '(min-width: 64rem)';

/**
 * Si el viewport cumple la media query, y se actualiza al cambiar. En el servidor, y donde no hay
 * `matchMedia` (jsdom), es `false`: lo que depende de esto no se renderiza ni pide datos de más.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  );
}
