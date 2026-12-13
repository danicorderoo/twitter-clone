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
      <Link
        href="/home"
        data-testid="nav-logo"
        className="hidden sm:flex sm:justify-center lg:justify-start sm:items-center hover:bg-hover lg:px-4 focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:-outline-offset-2 sm:size-14 text-foreground"
      >
        <PulsePixel size={12} />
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
