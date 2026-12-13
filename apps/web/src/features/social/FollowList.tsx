'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { UserRow } from '@/components/molecules/UserRow';
import { FollowButton } from './FollowButton';
import { FOLLOW_LIST_COPY, type FollowListKind } from './follow-list';
import { getFollowersPage, getFollowingPage } from './social-api';
import { followListKey, type FollowListData, type UserPage } from './social-cache';

/** Alto de ventana supuesto antes de poder medirla (SSR e hidratación). */
const INITIAL_RECT = { width: 0, height: 900 };

/** Cuántas filas antes del final se pide la página siguiente. */
const PREFETCH_AHEAD = 5;

/** Esqueleto de una fila mientras carga: las mismas celdas que la fila, sin contenido. */
function UserRowSkeleton() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 px-4 py-3 border-border border-b">
      <span className="bg-hover size-10 animate-pulse motion-reduce:animate-none shrink-0" />
      <div className="flex flex-col flex-1 gap-2">
        <span className="bg-hover w-1/3 h-3 animate-pulse motion-reduce:animate-none" />
        <span className="bg-hover w-2/5 h-3 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/** Esqueleto de la lista mientras llega la primera página (fallback del Suspense del shell). */
export function FollowListSkeleton({ label }: { label?: string }) {
  return (
    <div data-testid="follow-list-loading" aria-busy="true" aria-label={label}>
      {Array.from({ length: 6 }, (_, index) => (
        <UserRowSkeleton key={index} />
      ))}
    </div>
  );
}

export interface FollowListProps {
  /** Perfil cuya lista se muestra. */
  username: string;
  kind: FollowListKind;
  /** Primera página traída por el Server Component, si pudo leerla. */
  initialPage?: UserPage;
}

/**
 * Lista de seguidores o seguidos con scroll infinito virtualizado por cursor: solo se montan
 * las filas cerca de la pantalla y la página siguiente se pide al acercarse al final.
 */
export function FollowList({ username, kind, initialPage }: FollowListProps) {
  const copy = FOLLOW_LIST_COPY[kind];
  // `initialData` se calcula una sola vez por página inicial para no rearmar el objeto en cada render.
  const initialData = useMemo<FollowListData | undefined>(
    () => (initialPage ? { pages: [initialPage], pageParams: [null] } : undefined),
    [initialPage],
  );

  const query = useInfiniteQuery({
    queryKey: followListKey(kind, username),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<UserPage> =>
      kind === 'followers'
        ? getFollowersPage(username, pageParam)
        : getFollowingPage(username, pageParam),
    initialData,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const users = query.data?.pages.flatMap((page) => page.items) ?? [];

  // El virtualizador mide la página: necesita saber dónde empieza la lista dentro del documento.
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    setScrollMargin(listRef.current?.offsetTop ?? 0);
  }, [query.status]);

  const virtualizer = useWindowVirtualizer({
    count: users.length,
    estimateSize: () => 72,
    overscan: 6,
    // En el servidor no hay ventana que medir: sin un alto inicial el HTML llega sin filas y solo
    // con "That's everyone." hasta hidratar. Con este alto ya trae las primeras.
    initialRect: INITIAL_RECT,
    scrollMargin,
    getItemKey: (index) => users[index]?.id ?? index,
  });
  const items = virtualizer.getVirtualItems();
  const lastVisible = items.at(-1)?.index ?? -1;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && lastVisible >= users.length - PREFETCH_AHEAD) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, lastVisible, users.length]);

  if (query.isPending) {
    return <FollowListSkeleton label={`Loading ${copy.title}`} />;
  }

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-6">
        <InlineAlert>{copy.error}</InlineAlert>
        <Button
          variant="outline"
          data-testid="follow-list-retry"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <section
        data-testid="follow-list-empty"
        className="flex flex-col items-start gap-3 px-4 py-10"
      >
        <h2 className="font-bold font-stretch-expanded text-xl tracking-[-0.01em]">
          {copy.emptyTitle}
        </h2>
        <p className="max-w-[44ch] text-muted text-base">{copy.emptyBody}</p>
      </section>
    );
  }

  return (
    <div>
      <div
        ref={listRef}
        role="list"
        aria-label={copy.title}
        aria-busy={isFetchingNextPage}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {items.map((item) => {
          const user = users[item.index];
          if (!user) return null;
          return (
            <div
              key={item.key}
              data-index={item.index}
              role="listitem"
              ref={virtualizer.measureElement}
              className="top-0 left-0 absolute w-full"
              style={{
                transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              <UserRow user={user}>
                {user.isMe ? null : (
                  <FollowButton username={user.username} following={user.followedByMe} />
                )}
              </UserRow>
            </div>
          );
        })}
      </div>
      {isFetchingNextPage && <UserRowSkeleton />}
      {!hasNextPage && (
        <p data-testid="follow-list-end" className="px-4 py-8 text-muted text-sm text-center">
          {copy.end}
        </p>
      )}
    </div>
  );
}
