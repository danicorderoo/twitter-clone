'use client';

import { PenLine, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useComposeShortcut } from '@/features/navigation/shortcuts';
import { ComposeTweet } from './ComposeTweet';

/**
 * Acción principal de la navegación: abre un modal con el compositor. En mobile el disparador es el
 * botón flotante sobre la barra inferior; desde `sm:` vive en la columna de navegación (con texto
 * desde `lg:`). El compositor se monta solo con el modal abierto y lo cierra al confirmarse el post.
 */
export function ComposeDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  // Escape (nativo), el botón de cerrar y el post confirmado terminan en el evento `close`.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setOpen(false);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  const show = () => {
    setOpen(true);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();
  // El atajo `n` abre este mismo diálogo.
  useComposeShortcut(show);

  return (
    <>
      <button
        type="button"
        data-testid="compose-button"
        aria-label="New post"
        onClick={show}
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

      <dialog
        ref={dialogRef}
        aria-label="New post"
        data-testid="compose-dialog"
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className={[
          'fixed inset-0 m-0 h-full max-h-full w-full max-w-full p-0',
          // Desde sm: centrado a lo ancho y más cerca de arriba que del medio, donde se lee primero.
          // Con `inset-0` fijo, `mx-auto` reparte el ancho libre; `h-fit` lo deja del alto del
          // compositor.
          'sm:mx-auto sm:mt-[12dvh] sm:mb-auto sm:h-fit sm:max-h-[76dvh] sm:max-w-timeline',
          'border-0 bg-background text-foreground backdrop:bg-black/50 sm:border sm:border-border',
        ].join(' ')}
      >
        <div className="flex items-center border-b border-border px-2 py-1">
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            data-testid="compose-close"
            className="flex size-11 items-center justify-center hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink"
          >
            <X aria-hidden="true" size={20} strokeWidth={1.75} />
          </button>
        </div>
        {open && <ComposeTweet autoFocus onPosted={close} />}
      </dialog>
    </>
  );
}
