'use client';

import { TweetCard } from '@/components/organisms/TweetCard';
import { isPending, type Tweet } from './timeline-cache';
import { useDeleteTweet } from './useTweetMutations';

/** Un post del timeline con sus acciones conectadas a la API. */
export function TweetItem({ tweet }: { tweet: Tweet }) {
  const remove = useDeleteTweet(tweet.id);
  return (
    <TweetCard
      tweet={tweet}
      pending={isPending(tweet)}
      onDelete={tweet.isMine ? () => remove.mutate() : undefined}
      deleting={remove.isPending}
      error={remove.isError ? "Couldn't delete the post. Try again." : undefined}
    />
  );
}
