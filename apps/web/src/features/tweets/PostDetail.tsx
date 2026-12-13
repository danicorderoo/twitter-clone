'use client';

import { Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { forwardRef, useEffect, useState } from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { fullDateTime } from '@/lib/format';
import { LikeButton } from './LikeButton';
import type { Tweet } from './timeline-cache';
import { useDeleteTweet } from './useTweetMutations';

const DELETE_ERROR = "Couldn't delete the post. Try again.";

/** Fecha y hora completas: se calculan al montar (la zona horaria es la de quien lee). */
function FullDate({ iso }: { iso: string }) {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setLabel(fullDateTime(iso)), 0);
    return () => clearTimeout(id);
  }, [iso]);
  return (
    <time dateTime={iso} className="text-muted text-sm">
      {label ?? ' '}
    </time>
  );
}

export interface PostDetailProps {
  tweet: Tweet;
  /** Después de borrarlo (confirmado por la API). */
  onDeleted: () => void;
}

/**
 * El post destacado de su página: autor arriba (enlazado al perfil), texto más grande, imagen,
 * fecha y hora completas y acciones. `scroll-mt` deja lugar al encabezado fijo cuando la página
 * lo lleva a la vista debajo de sus ancestros.
 */
export const PostDetail = forwardRef<HTMLElement, PostDetailProps>(function PostDetail(
  { tweet, onDeleted },
  ref,
) {
  const remove = useDeleteTweet(tweet.id);
  const [confirming, setConfirming] = useState(false);
  const { author } = tweet;

  return (
    <article
      ref={ref}
      data-testid="post-detail"
      aria-label={`Post by ${author.displayName}`}
      aria-busy={remove.isPending || undefined}
      className="flex scroll-mt-14 flex-col gap-3 border-b border-border px-4 pt-3 pb-1"
    >
      <Link
        href={`/${author.username}`}
        className="flex min-w-0 items-center gap-3 self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
      >
        <Avatar id={author.id} name={author.displayName} avatarUrl={author.avatarUrl} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold hover:underline">{author.displayName}</span>
          <span className="truncate text-muted">@{author.username}</span>
        </span>
      </Link>

      {tweet.content && (
        <p className="text-xl leading-snug break-words whitespace-pre-wrap">{tweet.content}</p>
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
          unoptimized
          decoding="async"
          className="block h-auto max-h-[640px] w-auto max-w-full border border-border object-contain"
        />
      )}

      <FullDate iso={tweet.createdAt} />

      {remove.isError && <InlineAlert>{DELETE_ERROR}</InlineAlert>}

      {confirming ? (
        <div
          role="group"
          aria-label="Confirm delete"
          className="flex flex-wrap items-center gap-3 border-t border-border py-2"
        >
          <span className="text-sm font-semibold">Delete this post and its replies?</span>
          <Button
            variant="danger"
            data-testid="tweet-delete-confirm"
            onClick={() => {
              setConfirming(false);
              remove.mutate(undefined, { onSuccess: onDeleted });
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
        <footer className="-ml-2 flex items-center gap-6 border-t border-border py-1 text-sm text-muted">
          <LikeButton tweet={tweet} />
          {tweet.isMine && (
            <button
              type="button"
              data-testid="tweet-delete-button"
              aria-label="Delete post"
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
              className="ml-auto inline-flex size-11 items-center justify-center transition-colors duration-150 hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink disabled:opacity-50 sm:size-9"
            >
              <Trash2 aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </button>
          )}
        </footer>
      )}
    </article>
  );
});
