'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';

const subscribeNever = () => () => {};

/** `false` en el servidor y durante la hidratación; `true` una vez montado en el navegador. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

/** Lee la URL y la informa. Solo se monta en el navegador (ver `useClientPathname`). */
function PathnameProbe({ onChange }: { onChange: (pathname: string) => void }) {
  const pathname = usePathname();
  useEffect(() => onChange(pathname), [pathname, onChange]);
  return null;
}

/**
 * La ruta actual, solo en el navegador: `null` en el servidor y hasta hidratar.
 *
 * Con cacheComponents, `usePathname()` en el servidor obliga a envolver el componente en un
 * `<Suspense>` (la URL de las rutas dinámicas se conoce recién al pedir la página). Para partes
 * persistentes como la navegación eso implica un fallback que se reemplaza (y se remonta) en cada
 * carga. Acá el componente se prerenderiza completo y solo lo que depende de la URL (la sección
 * activa) aparece al hidratar. Devuelve el valor y un `probe` que hay que renderizar.
 */
export function useClientPathname(): { pathname: string | null; probe: React.ReactNode } {
  const hydrated = useHydrated();
  const [pathname, setPathname] = useState<string | null>(null);
  return {
    pathname: hydrated ? pathname : null,
    probe: hydrated ? <PathnameProbe onChange={setPathname} /> : null,
  };
}
