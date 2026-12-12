import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface AppShellProps {
  /** Navegación: barra inferior en mobile, columna de íconos en `sm:` y con texto en `lg:`. */
  nav?: ReactNode;
  /** Columna derecha (búsqueda, sugerencias): solo desde `lg:`. */
  aside?: ReactNode;
  /** Columna central (timeline, perfil). */
  children: ReactNode;
}

/** Estructura de las pantallas con sesión. No conoce datos: recibe cada región por props. */
export function AppShell({ nav, aside, children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh w-full justify-center">
      {nav && (
        <nav
          aria-label="Principal"
          data-testid="app-shell-nav"
          className="fixed inset-x-0 bottom-0 z-10 h-bottom-nav border-t border-border bg-background sm:sticky sm:top-0 sm:h-dvh sm:w-nav-compact sm:shrink-0 sm:border-t-0 lg:w-nav"
        >
          {nav}
        </nav>
      )}
      <main
        data-testid="app-shell-main"
        className={clsx(
          'min-h-dvh w-full min-w-0 sm:max-w-timeline sm:border-x sm:border-border',
          nav && 'pb-bottom-nav sm:pb-0',
        )}
      >
        {children}
      </main>
      {aside && (
        <aside
          aria-label="Sugerencias"
          data-testid="app-shell-aside"
          className="hidden lg:block lg:w-aside lg:shrink-0 lg:pl-8"
        >
          <div className="sticky top-0">{aside}</div>
        </aside>
      )}
    </div>
  );
}
