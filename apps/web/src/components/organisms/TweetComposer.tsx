'use client';

import { type FormEvent, useId } from 'react';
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
  author?: { id: string; displayName: string };
  error?: string;
  /** Enfoca el texto al montarse (p. ej. dentro del modal de nuevo post). */
  autoFocus?: boolean;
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
}: TweetComposerProps) {
  const inputId = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit();
  };

  return (
    <form
      onSubmit={submit}
      aria-label="New post"
      className="flex gap-3 border-b border-border px-4 pt-4 pb-3"
    >
      {author ? (
        <Avatar id={author.id} name={author.displayName} />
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
          placeholder="What's happening?"
          rows={2}
          className="field-sizing-content max-h-80 min-h-14 w-full resize-none bg-transparent py-2 text-xl leading-7 text-foreground placeholder:text-muted focus:outline-none"
        />
        {error && <InlineAlert>{error}</InlineAlert>}
        <div className="flex items-center justify-end gap-4 border-t border-border pt-3">
          <CharCounter remaining={remaining} data-testid="tweet-char-counter" />
          <Button type="submit" data-testid="tweet-composer-submit" disabled={!canSubmit}>
            Post
          </Button>
        </div>
      </div>
    </form>
  );
}
