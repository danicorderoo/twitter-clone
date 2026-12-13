'use client';

import { clsx } from 'clsx';
import { Heart } from 'lucide-react';
import { useLikeTweet } from './like-mutations';
import type { Tweet } from './timeline-cache';

export const LIKE_ERROR = "Couldn't save your like. Try again.";

/** Corazón y contador de likes de un post, con actualización optimista. */
export function LikeButton({ tweet }: { tweet: Tweet }) {
  const like = useLikeTweet(tweet);

  // Mientras la mutación vuela mostramos el estado destino; después, el confirmado por la API.
  const pending = like.isPending && typeof like.variables === 'boolean';
  const target = pending ? (like.variables as boolean) : undefined;
  const confirmed = pending ? undefined : like.data;
  const base = confirmed ?? { liked: tweet.likedByMe, likeCount: tweet.likeCount };
  const liked = target ?? base.liked;
  const likeCount =
    base.likeCount + (target !== undefined && target !== base.liked ? (target ? 1 : -1) : 0);

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        data-testid="like-button"
        aria-pressed={liked}
        aria-label={liked ? 'Unlike post' : 'Like post'}
        disabled={like.isPending}
        onClick={() => {
          like.reset();
          like.mutate(!liked);
        }}
        className="inline-flex items-center gap-1.5 hover:bg-danger/10 disabled:opacity-50 px-2 focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 min-h-11 sm:min-h-9 hover:text-danger transition-colors duration-150"
      >
        <Heart
          aria-hidden="true"
          className={clsx('size-5 text-current', liked && 'fill-current text-danger')}
          strokeWidth={1.75}
        />
        <span data-testid="like-count" className="tabular-nums text-sm">
          {likeCount}
        </span>
      </button>
      {like.isError && (
        <p role="alert" className="font-medium text-danger text-sm">
          {LIKE_ERROR}
        </p>
      )}
    </div>
  );
}
