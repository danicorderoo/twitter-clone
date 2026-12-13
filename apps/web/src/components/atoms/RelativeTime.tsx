'use client';

import { useEffect, useState } from 'react';
import { relativeTime } from '@/lib/format';

interface RelativeTimeProps {
  iso: string;
  className?: string;
}

/**
 * Muestra una fecha relativa ("3m", "2h", "Dec 12") actualizada en el cliente.
 * Renderiza la fecha ISO como texto en el servidor (evita `new Date()` durante
 * el prerender de Next.js) y la reemplaza por el valor relativo después de montar.
 */
export function RelativeTime({ iso, className }: RelativeTimeProps) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    // Primer tick inmediato para reemplazar el ISO del servidor; luego cada minuto.
    const tick = () => setLabel(relativeTime(iso));
    const id = setInterval(tick, 60_000);
    // setTimeout 0 difiere el setState al siguiente microtask, fuera del body del efecto.
    const init = setTimeout(tick, 0);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, [iso]);

  return (
    <time dateTime={iso} title={new Date(iso).toLocaleString('en-US')} className={className}>
      {label ?? iso}
    </time>
  );
}
