'use client';

import { clsx } from 'clsx';
import { Heart, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { relativeTime } from '@/lib/format';

export interface TweetCardData {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string; displayName: string };
  likeCount: number;
  isMine: boolean;
}

export interface TweetCardProps {
  tweet: TweetCardData;
  /** Publicado de forma optimista, todavía sin confirmar por la API. */
  pending?: boolean;
  /** Solo si se puede borrar (post propio). Se pide confirmación antes de llamarlo. */
  onDelete?: () => void;
  deleting?: boolean;
  error?: string;
}

/** Un post en una lista: avatar, autor, hora relativa, texto y acciones. */
export function TweetCard({
  tweet,
  pending = false,
  onDelete,
  deleting = false,
  error,
}: TweetCardProps) {
  const [confirming, setConfirming] = useState(false);
  const { author } = tweet;

  return (
    <article
      data-testid="tweet-card"
      aria-busy={pending || deleting || undefined}
      className={clsx(
        'flex gap-3 border-b border-border px-4 py-3 transition-[background-color,opacity] duration-150 hover:bg-hover',
        (pending || deleting) && 'opacity-60',
      )}
    >
      <Avatar id={author.id} name={author.displayName} />
      <div className="min-w-0 flex-1">
        <header className="flex min-w-0 items-baseline gap-1 text-base">
          <span className="truncate font-bold">{author.displayName}</span>
          <span className="truncate text-muted">@{author.username}</span>
          <span aria-hidden="true" className="text-muted">
            ·
          </span>
          {pending ? (
            <span className="shrink-0 text-muted">Posting…</span>
          ) : (
            <time
              dateTime={tweet.createdAt}
              title={new Date(tweet.createdAt).toLocaleString('en-US')}
              className="shrink-0 text-muted"
            >
              {relativeTime(tweet.createdAt)}
            </time>
          )}
        </header>

        <p className="mt-0.5 text-base break-words whitespace-pre-wrap">{tweet.content}</p>

        {error && (
          <div className="mt-2">
            <InlineAlert>{error}</InlineAlert>
          </div>
        )}

        {confirming ? (
          <div
            className="mt-2 flex flex-wrap items-center gap-3"
            role="group"
            aria-label="Confirm delete"
          >
            <span className="text-sm font-semibold">Delete this post?</span>
            <Button
              variant="danger"
              data-testid="tweet-delete-confirm"
              onClick={() => {
                setConfirming(false);
                onDelete?.();
              }}
            >
              Delete
            </Button>
            <Button
              variant="outline"
              data-testid="tweet-delete-cancel"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <footer className="mt-1 -ml-2 flex items-center gap-6 text-sm text-muted">
            <span
              className="inline-flex min-h-11 items-center gap-1.5 px-2 sm:min-h-9"
              aria-label={`${tweet.likeCount} likes`}
            >
              <Heart aria-hidden="true" className="size-5" strokeWidth={1.75} />
              <span className="tabular-nums">{tweet.likeCount}</span>
            </span>
            {onDelete && !pending && (
              <button
                type="button"
                data-testid="tweet-delete-button"
                aria-label="Delete post"
                disabled={deleting}
                onClick={() => setConfirming(true)}
                className="ml-auto inline-flex size-11 items-center justify-center transition-colors duration-150 hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink disabled:opacity-50 sm:size-9"
              >
                <Trash2 aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </button>
            )}
          </footer>
        )}
      </div>
    </article>
  );
}
