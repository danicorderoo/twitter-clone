'use client';

import { MessageSquare } from 'lucide-react';
import { useCompose } from './ComposeProvider';
import type { Tweet } from './timeline-cache';

/** "Reply, 1 reply" / "Reply, 3 replies": acción y contador para lectores de pantalla. */
export const replyLabel = (count: number) => `Reply, ${count} ${count === 1 ? 'reply' : 'replies'}`;

/** Globo y contador de respuestas de un post; abre el modal de publicar en modo respuesta. */
export function ReplyButton({ tweet }: { tweet: Tweet }) {
  const compose = useCompose();
  return (
    <button
      type="button"
      data-testid="reply-button"
      aria-label={replyLabel(tweet.replyCount)}
      disabled={!compose}
      onClick={() => compose?.open(tweet)}
      className="inline-flex min-h-11 items-center gap-1.5 px-2 transition-colors duration-150 hover:bg-accent/10 hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink disabled:opacity-50 sm:min-h-9"
    >
      <MessageSquare aria-hidden="true" className="size-5" strokeWidth={1.75} />
      <span className="tabular-nums">{tweet.replyCount}</span>
    </button>
  );
}
