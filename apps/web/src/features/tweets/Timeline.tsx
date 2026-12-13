'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { usePostNavigator } from '@/features/navigation/shortcuts';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { api } from '@/lib/api/client';
import { isPending, TIMELINE_KEY, type TweetPage } from './timeline-cache';
import { TweetItem } from './TweetItem';

/** Cuántos posts antes del final se pide la página siguiente. */
const PREFETCH_AHEAD = 5;

/** Esqueleto de un post mientras carga: las mismas celdas que la tarjeta, sin contenido. */
function TweetSkeleton() {
  return (
    <div aria-hidden="true" className="flex gap-3 border-b border-border px-4 py-3">
      <span className="size-10 shrink-0 animate-pulse bg-hover motion-reduce:animate-none" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <span className="h-3 w-2/5 animate-pulse bg-hover motion-reduce:animate-none" />
        <span className="h-3 w-full animate-pulse bg-hover motion-reduce:animate-none" />
        <span className="h-3 w-3/5 animate-pulse bg-hover motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/**
 * Timeline con scroll infinito virtualizado: solo se montan los posts cerca de la pantalla y la
 * página siguiente se pide al acercarse al final. Los posts nuevos (optimistas) entran armándose
 * de arriba hacia abajo.
 */
export function Timeline() {
  const query = useInfiniteQuery({
    queryKey: TIMELINE_KEY,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<TweetPage> => {
      const { data, error } = await api.GET('/api/timeline', {
        params: { query: pageParam ? { cursor: pageParam } : {} },
      });
      if (error) throw error;
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const tweets = query.data?.pages.flatMap((page) => page.items) ?? [];

  // El virtualizador mide la página: necesita saber dónde empieza la lista dentro del documento.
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
      <div data-testid="timeline-loading" aria-busy="true" aria-label="Loading posts">
        {Array.from({ length: 4 }, (_, index) => (
          <TweetSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-6">
        <InlineAlert>Couldn&apos;t load your timeline.</InlineAlert>
        <Button variant="outline" data-testid="timeline-retry" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (tweets.length === 0) {
    return (
      <section data-testid="timeline-empty" className="flex flex-col items-start gap-3 px-4 py-10">
        <h2 className="text-xl font-bold tracking-[-0.01em] font-stretch-expanded">
          Your timeline is empty
        </h2>
        <p className="max-w-[44ch] text-base text-muted">
          Write your first post above, or follow people to see what they&apos;re sharing.
        </p>
        <Link
          href="/search"
          className="mt-2 inline-flex min-h-11 items-center bg-foreground px-4 text-base font-semibold text-background transition-colors duration-150 hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink sm:min-h-9"
        >
          Find people to follow
        </Link>
      </section>
    );
  }

  return (
    <div>
      {/* Para navegar por encabezados: el h1 es "Home" y la lista no tenía título propio. */}
      <h2 className="sr-only">Your timeline</h2>
      <div
        ref={listRef}
        role="feed"
        aria-label="Timeline"
        aria-busy={isFetchingNextPage}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {items.map((item) => {
          const tweet = tweets[item.index];
          if (!tweet) return null;
          const pending = isPending(tweet);
          return (
            <motion.div
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              initial={pending ? { clipPath: 'inset(0 0 100% 0)' } : false}
              animate={{ clipPath: 'inset(0 0 0% 0)' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="absolute top-0 left-0 w-full"
              style={{
                transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              <TweetItem tweet={tweet} />
            </motion.div>
          );
        })}
      </div>
      {isFetchingNextPage && <TweetSkeleton />}
      {!hasNextPage && (
        <p data-testid="timeline-end" className="px-4 py-8 text-center text-sm text-muted">
          You&apos;re all caught up.
        </p>
      )}
    </div>
  );
}
