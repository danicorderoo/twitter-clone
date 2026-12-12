'use client';

import { TweetCard } from '@/components/organisms/TweetCard';
import { LikeButton } from './LikeButton';
import { isPending, type Tweet } from './timeline-cache';
import { useDeleteTweet } from './useTweetMutations';

const DELETE_ERROR = "Couldn't delete the post. Try again.";

/** Un post del timeline con sus acciones (like y borrar) conectadas a la API. */
export function TweetItem({ tweet }: { tweet: Tweet }) {
  const remove = useDeleteTweet(tweet.id);
  const pending = isPending(tweet);
  return (
    <TweetCard
      tweet={tweet}
      pending={pending}
      like={pending ? undefined : <LikeButton tweet={tweet} />}
      onDelete={tweet.isMine ? () => remove.mutate() : undefined}
      deleting={remove.isPending}
      error={remove.isError ? DELETE_ERROR : undefined}
    />
  );
}
