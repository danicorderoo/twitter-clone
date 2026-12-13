'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { usePostNavigator } from '@/features/navigation/shortcuts';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { TweetItem } from '@/features/tweets/TweetItem';
import { api } from '@/lib/api/client';
import { type TweetPage } from '@/features/tweets/timeline-cache';
import { profileTweetsKey } from '@/features/social/social-cache';

/** Cuántos posts antes del final se pide la página siguiente. */
const PREFETCH_AHEAD = 5;

/** Esqueleto de un post mientras carga. */
function TweetSkeleton() {
  return (
    <div aria-hidden="true" className="flex gap-3 px-4 py-3 border-border border-b">
      <span className="bg-hover size-10 animate-pulse motion-reduce:animate-none shrink-0" />
      <div className="flex flex-col flex-1 gap-2 pt-1">
        <span className="bg-hover w-2/5 h-3 animate-pulse motion-reduce:animate-none" />
        <span className="bg-hover w-full h-3 animate-pulse motion-reduce:animate-none" />
        <span className="bg-hover w-3/5 h-3 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}

export interface ProfileTweetFeedProps {
  username: string;
}

/**
 * Lista de posts de un perfil con scroll infinito virtualizado.
 * Consulta `GET /api/users/:username/tweets` paginado por cursor.
 */
export function ProfileTweetFeed({ username }: ProfileTweetFeedProps) {
  const query = useInfiniteQuery({
    queryKey: profileTweetsKey(username),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<TweetPage> => {
      const { data, error } = await api.GET('/api/users/{username}/tweets', {
        params: {
          path: { username },
          query: pageParam ? { cursor: pageParam } : {},
        },
      });
      if (error) throw error;
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? null,
  });

  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const tweets = query.data?.pages.flatMap((page) => page.items) ?? [];

  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    setScrollMargin(listRef.current?.offsetTop ?? 0);
  }, [query.status]);

  const virtualizer = useWindowVirtualizer({
    count: tweets.length,
    estimateSize: () => 120,
    overscan: 6,
    scrollMargin,
    getItemKey: (index) => tweets[index]?.id ?? index,
  });
  // `j`/`k` recorren esta lista (también los posts que todavía no se montaron).
  usePostNavigator({ virtualizer, listRef, count: tweets.length });
  const items = virtualizer.getVirtualItems();
  const lastVisible = items.at(-1)?.index ?? -1;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && lastVisible >= tweets.length - PREFETCH_AHEAD) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, lastVisible, tweets.length]);

  if (query.isPending) {
    return (
      <div data-testid="profile-tweets-loading" aria-busy="true" aria-label="Loading posts">
        {Array.from({ length: 4 }, (_, i) => (
          <TweetSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-6">
        <InlineAlert>Couldn&apos;t load posts.</InlineAlert>
        <Button
          variant="outline"
          data-testid="profile-tweets-retry"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (tweets.length === 0) {
    return (
      <section data-testid="profile-tweets-empty" className="px-4 py-10">
        <p className="text-muted text-base">No posts yet.</p>
      </section>
    );
  }

  return (
    <div>
      <div
        ref={listRef}
        role="feed"
        aria-label={`Posts by @${username}`}
        aria-busy={isFetchingNextPage}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {items.map((item) => {
          const tweet = tweets[item.index];
          if (!tweet) return null;
          return (
            <div
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              className="top-0 left-0 absolute w-full"
              style={{
                transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              <TweetItem tweet={tweet} />
            </div>
          );
        })}
      </div>
      {isFetchingNextPage && <TweetSkeleton />}
      {!hasNextPage && tweets.length > 0 && (
        <p data-testid="profile-tweets-end" className="px-4 py-8 text-muted text-sm text-center">
          No more posts.
        </p>
      )}
    </div>
  );
}
