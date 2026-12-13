'use client';

import { useRouter } from 'next/navigation';
import { TweetCard } from '@/components/organisms/TweetCard';
import { LikeButton } from './LikeButton';
import { ReplyButton } from './ReplyButton';
import { isPending, type Tweet } from './timeline-cache';
import { useDeleteTweet } from './useTweetMutations';

const DELETE_ERROR = "Couldn't delete the post. Try again.";

/** Ruta de la página de un post. */
export const postPath = (tweet: Pick<Tweet, 'id' | 'author'>) =>
  `/${tweet.author.username}/status/${tweet.id}`;

/**
 * Dónde se muestra el post. `feed` (por defecto): una lista suelta, así que una respuesta dice a
 * quién responde. `ancestor`: arriba del post destacado, unido al siguiente por una línea.
 * `reply`: respuesta directa del post destacado (ya se sabe a quién responde).
 */
export type TweetItemContext = 'feed' | 'ancestor' | 'reply';

/** Un post de una lista con sus acciones (like y borrar) conectadas a la API; abre su página. */
export function TweetItem({
  tweet,
  context = 'feed',
}: {
  tweet: Tweet;
  context?: TweetItemContext;
}) {
  const remove = useDeleteTweet(tweet.id, tweet.replyTo?.id);
  const router = useRouter();
  const pending = isPending(tweet);
  const href = pending ? undefined : postPath(tweet);
  return (
    <TweetCard
      tweet={tweet}
      pending={pending}
      like={pending ? undefined : <LikeButton tweet={tweet} />}
      reply={pending ? undefined : <ReplyButton tweet={tweet} />}
      onDelete={tweet.isMine ? () => remove.mutate() : undefined}
      deleting={remove.isPending}
      error={remove.isError ? DELETE_ERROR : undefined}
      href={href}
      onOpen={href ? () => router.push(href) : undefined}
      replyingTo={context === 'feed' ? tweet.replyTo?.username : undefined}
      connectBelow={context === 'ancestor'}
    />
  );
}
