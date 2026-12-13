'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

const SHORTCUTS = [
  { key: 'j', label: 'Next post' },
  { key: 'k', label: 'Previous post' },
  { key: 'l', label: 'Like or unlike the focused post' },
  { key: 'r', label: 'Reply to the focused post' },
  { key: 'n', label: 'New post' },
  { key: '/', label: 'Search' },
  { key: '?', label: 'Show keyboard shortcuts' },
] as const;

export interface ShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Ayuda de los atajos (`?`): `<dialog>` nativo, se cierra con Escape, "Close" o el fondo. */
export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Escape (nativo), "Close" y el clic en el fondo terminan en `close`.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-testid="shortcuts-dialog"
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current.close();
      }}
      className="m-auto w-[min(100%-2rem,420px)] p-0 border border-border bg-background text-foreground backdrop:bg-black/50"
    >
      <div className="flex justify-between items-center gap-4 px-4 py-2 border-border border-b">
        <h2 id={titleId} className="font-bold font-stretch-expanded text-lg tracking-[-0.01em]">
          Keyboard shortcuts
        </h2>
        <button
          type="button"
          aria-label="Close"
          data-testid="shortcuts-close"
          onClick={() => dialogRef.current?.close()}
          className="flex justify-center items-center hover:bg-hover -mr-2 size-11 focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:-outline-offset-2"
        >
          <X aria-hidden="true" size={20} strokeWidth={1.75} />
        </button>
      </div>
      <dl className="flex flex-col px-4 py-2">
        {SHORTCUTS.map(({ key, label }) => (
          <div
            key={key}
            className="flex justify-between items-center gap-4 py-2 border-border not-last:border-b"
          >
            <dt className="text-base">{label}</dt>
            <dd>
              <kbd
                data-key={key}
                className="inline-flex justify-center items-center px-2 border border-border min-w-8 h-8 font-mono font-semibold text-sm"
              >
                {key}
              </kbd>
            </dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}
