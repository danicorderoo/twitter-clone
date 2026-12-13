'use client';

import { PenLine } from 'lucide-react';
import { ComposeProvider, useCompose } from './ComposeProvider';

/** El botón de la navegación; abre el modal del `ComposeProvider`. */
function ComposeButton() {
  const compose = useCompose();
  return (
    <button
      type="button"
      data-testid="compose-button"
      aria-label="New post"
      onClick={() => compose?.open()}
      className={[
        'inline-flex items-center justify-center gap-2 bg-accent font-semibold text-on-accent',
        'transition-[background-color,transform] duration-150 ease-out hover:bg-accent-hover active:scale-[0.985]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink',
        // Mobile: botón flotante por encima de la barra inferior.
        'fixed right-4 bottom-[calc(var(--spacing-bottom-nav-safe)+1rem)] z-20 size-14',
        // Desde sm: en la columna; desde lg: ancho completo y con texto.
        'sm:static sm:size-14 lg:h-12 lg:w-full lg:text-base',
      ].join(' ')}
    >
      <PenLine aria-hidden="true" size={24} strokeWidth={1.75} className="lg:hidden" />
      <span className="hidden lg:inline">Post</span>
    </button>
  );
}

/**
 * Acción principal de la navegación: abre el modal de publicar. En mobile es el botón flotante
 * sobre la barra inferior; desde `sm:` vive en la columna de navegación (con texto desde `lg:`).
 * El modal lo pone el `ComposeProvider` del layout; sin él (p. ej. aislado), trae el suyo.
 */
export function ComposeDialog() {
  const compose = useCompose();
  if (compose) return <ComposeButton />;
  return (
    <ComposeProvider>
      <ComposeButton />
    </ComposeProvider>
  );
}
