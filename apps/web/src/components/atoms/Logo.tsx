import { clsx } from 'clsx';

export interface LogoProps {
  /** Muestra el nombre "Pulse" junto al ícono. */
  withWordmark?: boolean;
  className?: string;
}

/** Marca de Pulse: una línea de pulso en `accent`. Nombre accesible "Pulse". */
export function Logo({ withWordmark = false, className }: LogoProps) {
  return (
    <span
      role="img"
      aria-label="Pulse"
      className={clsx('inline-flex items-center gap-2', className)}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-9 text-accent"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 12h4l3-8 5 16 3-8h5" />
      </svg>
      {withWordmark && <span className="text-xl font-bold text-foreground">Pulse</span>}
    </span>
  );
}
