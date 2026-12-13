import Link from 'next/link';
import type { ReactNode } from 'react';
import { PulsePixel } from '@/components/atoms/PulsePixel';
import { NavItem, type NavItemProps } from '@/components/molecules/NavItem';

export interface PrimaryNavProps {
  items: NavItemProps[];
  /** Acción principal (escribir un post): botón flotante en mobile, en la columna desde `sm:`. */
  action?: ReactNode;
  /** Pie de la barra lateral (p. ej. Log out): solo desde `sm:`. */
  footer?: ReactNode;
}

/**
 * Navegación principal. Mobile: barra inferior con una celda por entrada. Desde `sm:`: columna de
 * íconos con el logotipo arriba; desde `lg:`, con texto. Va dentro del `nav` de `AppShell`.
 */
export function PrimaryNav({ items, action, footer }: PrimaryNavProps) {
  return (
    <div className="flex sm:flex-col sm:items-center lg:items-stretch sm:gap-1 sm:px-2 lg:px-3 sm:py-3 h-full">
      {/* Logo: pixel solo en sm:, pixel + "Pulse" en lg: */}
      <Link
        href="/home"
        data-testid="nav-logo"
        aria-label="Pulse — home"
        className="hidden sm:flex sm:justify-center lg:justify-start sm:items-center lg:gap-4 hover:bg-hover lg:px-4 focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:-outline-offset-2 lg:w-full lg:h-12 sm:size-14 text-foreground transition-colors duration-150"
      >
        <PulsePixel size={20} className="shrink-0" />
        <span className="sr-only lg:not-sr-only font-bold font-stretch-expanded text-xl tracking-[-0.01em]">
          Pulse
        </span>
      </Link>

      <ul className="flex sm:flex-col flex-1 sm:flex-none sm:items-center lg:items-stretch sm:gap-1">
        {items.map((item) => (
          <li key={item.label} className="flex flex-1 sm:flex-none">
            <NavItem {...item} />
          </li>
        ))}
      </ul>
      {action && <div className="sm:mt-3 lg:mt-4">{action}</div>}
      {footer && <div className="hidden sm:block sm:mt-auto lg:w-full">{footer}</div>}
    </div>
  );
}
