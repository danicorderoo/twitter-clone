'use client';

import { LIMITS } from '@tc/shared';
import { ImagePlus, X } from 'lucide-react';
import Image from 'next/image';
import { type FormEvent, useId, useRef } from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { CharCounter } from '@/components/atoms/CharCounter';
import { InlineAlert } from '@/components/atoms/InlineAlert';

export interface TweetComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** Caracteres restantes (los calcula quien sabe contar grafemas). */
  remaining: number;
  canSubmit: boolean;
  /** Autor, para el avatar; sin él se omite. */
  author?: { id: string; displayName: string; avatarUrl?: string | null };
  error?: string;
  /** Enfoca el texto al montarse (p. ej. dentro del modal de nuevo post). */
  autoFocus?: boolean;
  /** Imagen elegida (URL local para la vista previa). */
  imagePreviewUrl?: string;
  /** Archivo elegido en el selector; quien conecta decide si lo acepta. */
  onPickImage?: (file: File) => void;
  onRemoveImage?: () => void;
  /** Texto de ayuda del campo (por defecto, "What's happening?"). */
  placeholder?: string;
  /** Texto del botón (por defecto, "Post"; "Reply" al responder). */
  submitLabel?: string;
}

/** Compositor de posts: texto que crece con el contenido, contador y acción "Post". */
export function TweetComposer({
  value,
  onChange,
  onSubmit,
  remaining,
  canSubmit,
  author,
  error,
  autoFocus = false,
  imagePreviewUrl,
  onPickImage,
  onRemoveImage,
  placeholder = "What's happening?",
  submitLabel = 'Post',
}: TweetComposerProps) {
  const inputId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit();
  };

  return (
    <form
      onSubmit={submit}
      aria-label={submitLabel === 'Reply' ? 'Reply' : 'New post'}
      className="flex gap-3 border-b border-border px-4 pt-4 pb-3"
    >
      {author ? (
        <Avatar id={author.id} name={author.displayName} avatarUrl={author.avatarUrl} />
      ) : (
        <span className="size-10 shrink-0" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <label htmlFor={inputId} className="sr-only">
          Post text
        </label>
        <textarea
          id={inputId}
          autoFocus={autoFocus}
          data-testid="tweet-composer-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) submit(event);
          }}
          placeholder={placeholder}
          rows={2}
          className="field-sizing-content max-h-80 min-h-14 w-full resize-none bg-transparent py-2 text-xl leading-7 text-foreground placeholder:text-muted focus:outline-none"
        />
        {imagePreviewUrl && (
          <div className="relative self-start border border-border">
            <Image
              data-testid="tweet-image-preview"
              src={imagePreviewUrl}
              alt="Selected image"
              width={0}
              height={0}
              unoptimized
              className="block h-auto max-h-80 w-auto max-w-full"
            />
            <button
              type="button"
              data-testid="tweet-image-remove"
              aria-label="Remove image"
              onClick={onRemoveImage}
              className="absolute top-1 right-1 flex size-11 items-center justify-center bg-foreground/80 text-background hover:bg-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink sm:size-9"
            >
              <X aria-hidden="true" size={18} strokeWidth={2} />
            </button>
          </div>
        )}
        {error && <InlineAlert>{error}</InlineAlert>}
        <div className="flex items-center justify-end gap-4 border-t border-border pt-3">
          {onPickImage && (
            <>
              <input
                ref={fileInput}
                type="file"
                data-testid="tweet-image-input"
                accept={LIMITS.imageMimeTypes.join(',')}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  // Se limpia para que elegir el mismo archivo de nuevo vuelva a disparar onChange.
                  event.target.value = '';
                  if (file) onPickImage(file);
                }}
              />
              <button
                type="button"
                data-testid="tweet-image-button"
                aria-label="Add image"
                disabled={Boolean(imagePreviewUrl)}
                onClick={() => fileInput.current?.click()}
                className="mr-auto -ml-2 flex size-11 items-center justify-center text-accent-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink disabled:opacity-40 disabled:hover:bg-transparent sm:size-9"
              >
                <ImagePlus aria-hidden="true" size={20} strokeWidth={1.75} />
              </button>
            </>
          )}
          <CharCounter remaining={remaining} data-testid="tweet-char-counter" />
          <Button type="submit" data-testid="tweet-composer-submit" disabled={!canSubmit}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
