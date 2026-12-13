'use client';

import { clsx } from 'clsx';
import { Heart, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { RelativeTime } from '@/components/atoms/RelativeTime';

export interface TweetCardData {
  id: string;
  content: string;
  /** URL de la imagen adjunta (o `blob:` local mientras se publica). */
  imageUrl?: string | null;
  createdAt: string;
  author: { id: string; username: string; displayName: string; avatarUrl?: string | null };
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
  /** Control de likes conectado (corazón + contador); sin él se muestra el contador estático. */
  like?: ReactNode;
  error?: string;
}

/** Un post en una lista: avatar, autor, hora relativa, texto y acciones. */
export function TweetCard({
  tweet,
  pending = false,
  onDelete,
  deleting = false,
  like,
  error,
}: TweetCardProps) {
  const [confirming, setConfirming] = useState(false);
  const { author } = tweet;

  return (
    <article
      data-testid="tweet-card"
      // Enfocable por programa (atajos j/k) sin sumar una parada al recorrido con Tab.
      tabIndex={-1}
      aria-busy={pending || deleting || undefined}
      className={clsx(
        'flex gap-3 hover:bg-hover px-4 py-3 border-border border-b transition-[background-color,opacity] duration-150',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink',
        (pending || deleting) && 'opacity-60',
      )}
    >
      <Avatar id={author.id} name={author.displayName} avatarUrl={author.avatarUrl} />
      <div className="flex-1 min-w-0">
        <header className="flex items-baseline gap-1 min-w-0 text-base">
          <span className="font-bold truncate">{author.displayName}</span>
          <span className="text-muted truncate">@{author.username}</span>
          <span aria-hidden="true" className="text-muted">
            ·
          </span>
          {pending ? (
            <span className="text-muted shrink-0">Posting…</span>
          ) : (
            <RelativeTime iso={tweet.createdAt} className="text-muted shrink-0" />
          )}
        </header>

        {tweet.content && (
          <p className="mt-0.5 text-base break-words whitespace-pre-wrap">{tweet.content}</p>
        )}

        {tweet.imageUrl && (
          <Image
            data-testid="tweet-image"
            src={tweet.imageUrl}
            alt={
              tweet.content
                ? `Image attached to the post: ${tweet.content}`
                : `Image posted by @${author.username}`
            }
            width={0}
            height={0}
            // Ya llega en su tamaño y con caché larga desde /api/media: sin optimizador.
            unoptimized
            loading="lazy"
            decoding="async"
            className="block mt-2 border border-border w-auto max-w-full h-auto max-h-[510px] object-contain"
          />
        )}

        {error && (
          <div className="mt-2">
            <InlineAlert>{error}</InlineAlert>
          </div>
        )}

        {confirming ? (
          <div
            className="flex flex-wrap items-center gap-3 mt-2"
            role="group"
            aria-label="Confirm delete"
          >
            <span className="font-semibold text-sm">Delete this post?</span>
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
          <footer className="flex items-center gap-6 mt-1 -ml-2 text-muted text-sm">
            {like ?? (
              <span
                className="inline-flex items-center gap-1.5 px-2 min-h-11 sm:min-h-9"
                aria-label={`${tweet.likeCount} likes`}
              >
                <Heart aria-hidden="true" className="size-5" strokeWidth={1.75} />
                <span className="tabular-nums">{tweet.likeCount}</span>
              </span>
            )}
            {onDelete && !pending && (
              <button
                type="button"
                data-testid="tweet-delete-button"
                aria-label="Delete post"
                disabled={deleting}
                onClick={() => setConfirming(true)}
                className="inline-flex justify-center items-center hover:bg-danger/10 disabled:opacity-50 ml-auto focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 size-11 sm:size-9 hover:text-danger transition-colors duration-150"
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
