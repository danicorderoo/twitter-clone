'use client';

import { clsx } from 'clsx';
import { Heart } from 'lucide-react';
import { useRef, useState } from 'react';
import { likeLabel } from '@/lib/format';
import { useLikeTweet } from './like-mutations';
import type { Tweet } from './timeline-cache';

export const LIKE_ERROR = "Couldn't save your like. Try again.";

/** Corazón y contador de likes de un post, con actualización optimista. */
export function LikeButton({ tweet }: { tweet: Tweet }) {
  const like = useLikeTweet(tweet);
  // Evita mandar dos pedidos si llegan dos clics antes de que React deshabilite el botón.
  const inFlight = useRef(false);
  // Estado que mostraban los props al hacer clic. La respuesta de la API vale solo mientras los
  // props sigan así (p. ej. props estáticos); si llegan datos más nuevos, mandan los props.
  const props = `${tweet.likedByMe}:${tweet.likeCount}`;
  const [clickedFrom, setClickedFrom] = useState<string | null>(null);
  if (clickedFrom !== null && clickedFrom !== props) setClickedFrom(null);

  // Mientras la mutación vuela mostramos el estado destino; después, el confirmado por la API.
  const pending = like.isPending && typeof like.variables === 'boolean';
  const target = pending ? (like.variables as boolean) : undefined;
  const confirmed = pending || clickedFrom === null ? undefined : like.data;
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
        aria-label={likeLabel(liked, likeCount)}
        disabled={like.isPending}
        onClick={() => {
          if (inFlight.current) return;
          inFlight.current = true;
          setClickedFrom(props);
          like.reset();
          like.mutate(!liked, {
            onSettled: () => {
              inFlight.current = false;
            },
          });
        }}
        className="inline-flex items-center gap-1.5 hover:bg-danger/10 disabled:opacity-50 px-2 focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 min-h-11 sm:min-h-9 hover:text-danger transition-colors duration-150"
      >
        <Heart
          aria-hidden="true"
          className={clsx('size-5 text-current', liked && 'fill-current text-danger')}
          strokeWidth={1.75}
        />
        {/* Ya está en el nombre accesible del botón: no se lee dos veces. */}
        <span data-testid="like-count" aria-hidden="true" className="tabular-nums text-sm">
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
