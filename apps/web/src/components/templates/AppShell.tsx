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
      {/* Primer elemento enfocable: salta la navegación. Visible solo al enfocarlo. */}
      <a
        href="#main-content"
        data-testid="skip-to-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-background focus:px-4 focus:py-2 focus:font-semibold focus:outline-2 focus:outline-accent-ink focus:outline-offset-2"
      >
        Skip to content
      </a>
      {nav && (
        <nav
          aria-label="Primary"
          data-testid="app-shell-nav"
          className="fixed inset-x-0 bottom-0 z-10 h-bottom-nav-safe pb-safe-bottom border-t border-border bg-background sm:sticky sm:top-0 sm:h-dvh sm:pb-0 sm:w-nav-compact sm:shrink-0 sm:border-t-0 lg:w-nav"
        >
          {nav}
        </nav>
      )}
      <main
        id="main-content"
        tabIndex={-1}
        data-testid="app-shell-main"
        className={clsx(
          'min-h-dvh w-full min-w-0 focus:outline-none sm:max-w-timeline sm:border-x sm:border-border',
          nav && 'pb-bottom-nav-safe sm:pb-0',
        )}
      >
        {children}
      </main>
      {aside && (
        <aside
          aria-label="Suggestions"
          data-testid="app-shell-aside"
          className="hidden lg:block lg:w-aside lg:shrink-0 lg:pl-8"
        >
          <div className="sticky top-0">{aside}</div>
        </aside>
      )}
    </div>
  );
}
