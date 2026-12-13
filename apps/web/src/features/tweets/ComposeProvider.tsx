'use client';

import { X } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { useComposeShortcut } from '@/features/navigation/shortcuts';
import { ComposeTweet } from './ComposeTweet';
import type { Tweet } from './timeline-cache';

interface Compose {
  /** Abre el modal: para un post nuevo o, con `replyTo`, para responderle. */
  open: (replyTo?: Tweet) => void;
}

const ComposeContext = createContext<Compose | null>(null);

/** El modal de publicar, si hay un `ComposeProvider` arriba (si no, `null`). */
export const useCompose = () => useContext(ComposeContext);

/** El post al que se responde, compacto y unido al compositor por una línea. */
function ReplyParent({ tweet }: { tweet: Tweet }) {
  const { author } = tweet;
  return (
    <div data-testid="reply-parent" className="flex gap-3 px-4 pt-3">
      <div className="flex shrink-0 flex-col items-center">
        <Avatar id={author.id} name={author.displayName} avatarUrl={author.avatarUrl} />
        <span aria-hidden="true" className="mt-1 w-0.5 flex-1 bg-border" />
      </div>
      <div className="min-w-0 flex-1 pb-3">
        <p className="flex min-w-0 items-baseline gap-1">
          <span className="truncate font-bold">{author.displayName}</span>
          <span className="truncate text-muted">@{author.username}</span>
        </p>
        {tweet.content && <p className="line-clamp-4 break-words">{tweet.content}</p>}
        <p className="mt-3 text-sm text-muted">
          Replying to <span className="text-accent-ink">@{author.username}</span>
        </p>
      </div>
    </div>
  );
}

/**
 * Dueño del modal de publicar (un solo `<dialog>` en las pantallas con sesión). Lo abren el botón
 * "Post" de la navegación y el atajo `n` (post nuevo), y el botón de respuesta de cada post y el
 * atajo `r` (modo respuesta: el post de arriba, "Post your reply" y "Reply"). El compositor se
 * monta solo con el modal abierto y lo cierra cuando la API confirma.
 */
export function ComposeProvider({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // `undefined`: cerrado. `null`: post nuevo. Un post: respuesta a ese post.
  const [target, setTarget] = useState<Tweet | null | undefined>(undefined);

  // Escape (nativo), el botón de cerrar y el post confirmado terminan en el evento `close`.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setTarget(undefined);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  const open = useCallback((replyTo?: Tweet) => {
    setTarget(replyTo ?? null);
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }, []);
  const close = () => dialogRef.current?.close();
  useComposeShortcut(open);

  const value = useMemo(() => ({ open }), [open]);
  const replyTo = target ?? undefined;

  return (
    <ComposeContext.Provider value={value}>
      {children}
      <dialog
        ref={dialogRef}
        aria-label={replyTo ? 'Reply' : 'New post'}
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
        {replyTo && <ReplyParent tweet={replyTo} />}
        {target !== undefined && (
          <ComposeTweet
            // Otro destino es otro borrador: no se arrastra el texto de una respuesta a otra.
            key={replyTo?.id ?? 'new'}
            autoFocus
            onPosted={close}
            replyTo={replyTo}
          />
        )}
      </dialog>
    </ComposeContext.Provider>
  );
}
