'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { useCurrentUser } from '@/features/auth/useCurrentUser';
import { NotificationItem } from './NotificationItem';
import {
  getNotificationsPage,
  NOTIFICATION_LIST_KEY,
  type NotificationPage,
  useMarkNotificationsRead,
} from './notifications-api';

/** Alto de ventana supuesto antes de poder medirla (SSR e hidratación). */
const INITIAL_RECT = { width: 0, height: 900 };
/** Cuántas filas antes del final se pide la página siguiente. */
const PREFETCH_AHEAD = 5;

function NotificationSkeleton() {
  return (
    <div aria-hidden="true" className="flex gap-3 border-b border-border px-4 py-3">
      <span className="mt-2 size-6 shrink-0 animate-pulse bg-hover motion-reduce:animate-none" />
      <div className="flex flex-1 flex-col gap-2">
        <span className="size-8 animate-pulse bg-hover motion-reduce:animate-none" />
        <span className="h-3 w-3/5 animate-pulse bg-hover motion-reduce:animate-none" />
        <span className="h-3 w-4/5 animate-pulse bg-hover motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/** Esqueleto de la página mientras llega la primera página. */
export function NotificationListSkeleton() {
  return (
    <div data-testid="notifications-loading" aria-busy="true" aria-label="Loading notifications">
      {Array.from({ length: 6 }, (_, index) => (
        <NotificationSkeleton key={index} />
      ))}
    </div>
  );
}

/**
 * Mis notificaciones, de la más nueva a la más vieja, con scroll infinito virtualizado por cursor.
 * Al ver alguna no leída las marca todas como leídas (el contador de la navegación queda en 0) y
 * la recuerda como nueva mientras dure la visita: sigue resaltada aunque la lista se recargue.
 * Las que llegan en vivo (el evento recarga la lista) entran arriba y se marcan igual.
 */
export function NotificationList() {
  const me = useCurrentUser();
  const query = useInfiniteQuery({
    queryKey: NOTIFICATION_LIST_KEY,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }): Promise<NotificationPage> => getNotificationsPage(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const notifications = query.data?.pages.flatMap((page) => page.items) ?? [];

  // Nuevas durante esta visita. Cada vez que aparece una no leída que no estaba, se marca todo.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const markRead = useMarkNotificationsRead();
  const { mutate: mark } = markRead;
  const unseen = notifications.filter((item) => !item.read && !fresh.has(item.id));
  if (unseen.length > 0) {
    // Ajuste durante el render (sin efecto): en la próxima pasada ya no quedan sin ver.
    setFresh(new Set([...fresh, ...unseen.map((item) => item.id)]));
  }
  // Cada vez que se suman nuevas, se marca todo como leído (una vez por tanda).
  const marked = useRef(0);
  useEffect(() => {
    if (fresh.size > marked.current) {
      marked.current = fresh.size;
      mark();
    }
  }, [fresh, mark]);

  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    setScrollMargin(listRef.current?.offsetTop ?? 0);
  }, [query.status]);

  const virtualizer = useWindowVirtualizer({
    count: notifications.length,
    estimateSize: () => 96,
    overscan: 6,
    initialRect: INITIAL_RECT,
    scrollMargin,
    getItemKey: (index) => notifications[index]?.id ?? index,
  });
  const items = virtualizer.getVirtualItems();
  const lastVisible = items.at(-1)?.index ?? -1;

  useEffect(() => {
    if (
      hasNextPage &&
      !isFetchingNextPage &&
      lastVisible >= notifications.length - PREFETCH_AHEAD
    ) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, lastVisible, notifications.length]);

  if (query.isPending || !me.data) return <NotificationListSkeleton />;

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-6">
        <InlineAlert>Couldn&apos;t load your notifications.</InlineAlert>
        <Button
          variant="outline"
          data-testid="notifications-retry"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <section
        data-testid="notifications-empty"
        className="flex flex-col items-start gap-3 px-4 py-10"
      >
        <h2 className="font-bold font-stretch-expanded text-xl tracking-[-0.01em]">
          No notifications yet
        </h2>
        <p className="max-w-[44ch] text-base text-muted">
          Likes, replies and new followers will show up here.
        </p>
      </section>
    );
  }

  const myUsername = me.data.username;
  return (
    <div>
      <div
        ref={listRef}
        role="list"
        aria-label="Notifications"
        aria-busy={isFetchingNextPage}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {items.map((item) => {
          const notification = notifications[item.index];
          if (!notification) return null;
          return (
            <div
              key={item.key}
              data-index={item.index}
              role="listitem"
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 w-full"
              style={{
                transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              <NotificationItem
                notification={notification}
                myUsername={myUsername}
                unread={!notification.read || fresh.has(notification.id)}
              />
            </div>
          );
        })}
      </div>
      {isFetchingNextPage && <NotificationSkeleton />}
      {!hasNextPage && (
        <p data-testid="notifications-end" className="px-4 py-8 text-center text-sm text-muted">
          That&apos;s all for now.
        </p>
      )}
    </div>
  );
}
