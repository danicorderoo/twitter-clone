'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { motion } from 'motion/react';
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { usePostNavigator } from '@/features/navigation/shortcuts';
import { isPending, type Tweet, type TweetPage } from './timeline-cache';
import { TweetItem, type TweetItemContext } from './TweetItem';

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

export interface TweetFeedProps {
  queryKey: readonly unknown[];
  /** Pide una página: `cursor` es el `nextCursor` de la anterior (null en la primera). */
  fetchPage: (cursor: string | null) => Promise<TweetPage>;
  /** Prefijo de los `data-testid` (`<prefijo>-loading`, `-empty`, `-retry`, `-end`). */
  testIdPrefix: string;
  /** Nombre accesible de la lista (`role="feed"`). */
  label: string;
  /** Encabezado `h2` solo para lectores de pantalla, antes de la lista. */
  heading: string;
  errorText: string;
  /** Estado vacío (sin posts en la primera página). */
  empty: ReactNode;
  /** Cómo se muestran los posts (`reply` en las respuestas de la página de un post). */
  itemContext?: TweetItemContext;
}

/**
 * Lista de posts con scroll infinito virtualizado: solo se montan los posts cerca de la pantalla y
 * la página siguiente se pide al acercarse al final. Los posts nuevos (optimistas) entran
 * armándose de arriba hacia abajo. La usan el timeline ("Following") y "For you".
 */
export function TweetFeed({
  queryKey,
  fetchPage,
  testIdPrefix,
  label,
  heading,
  errorText,
  empty,
  itemContext,
}: TweetFeedProps) {
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  // Un post puede llegar en dos páginas si su orden cambió entre pedidos (p. ej. "For you"
  // cuando gana likes): se muestra una sola vez, donde apareció primero.
  const tweets = useMemo(() => {
    const seen = new Set<string>();
    const list: Tweet[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const tweet of page.items) {
        if (seen.has(tweet.id)) continue;
        seen.add(tweet.id);
        list.push(tweet);
      }
    }
    return list;
  }, [query.data]);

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
      <div data-testid={`${testIdPrefix}-loading`} aria-busy="true" aria-label="Loading posts">
        {Array.from({ length: 4 }, (_, index) => (
          <TweetSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-6">
        <InlineAlert>{errorText}</InlineAlert>
        <Button
          variant="outline"
          data-testid={`${testIdPrefix}-retry`}
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (tweets.length === 0) {
    return (
      <section
        data-testid={`${testIdPrefix}-empty`}
        className="flex flex-col items-start gap-3 px-4 py-10"
      >
        {empty}
      </section>
    );
  }

  return (
    <div>
      {/* Para navegar por encabezados: el h1 es "Home" y la lista no tenía título propio. */}
      <h2 className="sr-only">{heading}</h2>
      <div
        ref={listRef}
        role="feed"
        aria-label={label}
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
              <TweetItem tweet={tweet} context={itemContext} />
            </motion.div>
          );
        })}
      </div>
      {isFetchingNextPage && <TweetSkeleton />}
      {!hasNextPage && (
        <p data-testid={`${testIdPrefix}-end`} className="px-4 py-8 text-center text-sm text-muted">
          You&apos;re all caught up.
        </p>
      )}
    </div>
  );
}

/** Título y texto de un estado vacío, con la misma tipografía en todos los feeds. */
export function FeedEmpty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="text-xl font-bold tracking-[-0.01em] font-stretch-expanded">{title}</h2>
      {children}
    </>
  );
}
