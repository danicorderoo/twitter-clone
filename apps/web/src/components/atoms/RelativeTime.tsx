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
    setLabel(relativeTime(iso));
    // Actualiza cada minuto para que "Xm" avance con el tiempo.
    const id = setInterval(() => setLabel(relativeTime(iso)), 60_000);
    return () => clearInterval(id);
  }, [iso]);

  return (
    <time
      dateTime={iso}
      title={new Date(iso).toLocaleString('en-US')}
      className={className}
    >
      {label ?? iso}
    </time>
  );
}
