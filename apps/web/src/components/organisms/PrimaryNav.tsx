import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/atoms/Logo';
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
    <div className="flex h-full sm:flex-col sm:items-center sm:gap-1 sm:px-2 sm:py-3 lg:items-stretch lg:px-3">
      <Link
        href="/home"
        data-testid="nav-logo"
        className="hidden text-foreground hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink sm:flex sm:size-14 sm:items-center sm:justify-center lg:justify-start lg:px-4"
      >
        <Logo variant="mark" className="h-7 w-auto" />
      </Link>
      <ul className="flex flex-1 sm:flex-none sm:flex-col sm:items-center sm:gap-1 lg:items-stretch">
        {items.map((item) => (
          <li key={item.label} className="flex flex-1 sm:flex-none">
            <NavItem {...item} />
          </li>
        ))}
      </ul>
      {action && <div className="sm:mt-3 lg:mt-4">{action}</div>}
      {footer && <div className="hidden sm:mt-auto sm:block lg:w-full">{footer}</div>}
    </div>
  );
}
