import { clsx } from 'clsx';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';

/**
 * Clases de una entrada de navegación, compartidas con las acciones de la barra (p. ej. Log out):
 * celda completa de la barra inferior en mobile, cuadrado de 56 px desde `sm:` y fila con texto
 * desde `lg:`. Siempre ≥ 44 px de alto táctil.
 */
export function navItemClass(active = false): string {
  return clsx(
    'flex h-full min-h-11 w-full items-center justify-center gap-4 text-foreground transition-colors duration-150',
    'hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink',
    'sm:size-14 lg:h-12 lg:w-full lg:justify-start lg:px-4',
    active && 'font-bold',
  );
}

export interface NavItemProps {
  label: string;
  icon: LucideIcon;
  /** Sin destino (p. ej. el perfil mientras carga la sesión) ocupa su lugar sin ser interactivo. */
  href?: string;
  active?: boolean;
  'data-testid'?: string;
}

/** Entrada de la navegación principal: ícono siempre, texto solo desde `lg:` (antes, nombre accesible). */
export function NavItem({ label, icon: Icon, href, active = false, ...rest }: NavItemProps) {
  const content = (
    <>
      <Icon aria-hidden="true" size={26} strokeWidth={active ? 2.5 : 1.75} className="shrink-0" />
      <span className="sr-only text-xl tracking-[-0.01em] font-stretch-expanded lg:not-sr-only">
        {label}
      </span>
    </>
  );

  if (!href) {
    return (
      <span
        aria-disabled="true"
        className={clsx(navItemClass(), 'opacity-40 hover:bg-transparent')}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      data-testid={rest['data-testid']}
      className={navItemClass(active)}
    >
      {content}
    </Link>
  );
}
