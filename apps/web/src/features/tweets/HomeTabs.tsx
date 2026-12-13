'use client';

import { clsx } from 'clsx';
import { type KeyboardEvent, useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { useAnnounce } from '@/components/atoms/LiveAnnouncer';
import { ComposeTweet } from './ComposeTweet';
import { ForYouFeed } from './ForYouFeed';
import { Timeline } from './Timeline';
import { useNewPosts } from './useNewPosts';

export const HOME_FEED_STORAGE_KEY = 'pulse.homeFeed';

const FEEDS = [
  { id: 'for-you', label: 'For you' },
  { id: 'following', label: 'Following' },
] as const;
type Feed = (typeof FEEDS)[number]['id'];

// Pestaña elegida, recordada en este navegador. Un store chico sobre localStorage: avisa a esta
// pestaña al elegir y a las demás por el evento `storage`.
const listeners = new Set<() => void>();

function readFeed(): Feed {
  try {
    return localStorage.getItem(HOME_FEED_STORAGE_KEY) === 'following' ? 'following' : 'for-you';
  } catch {
    return 'for-you'; // almacenamiento bloqueado (p. ej. modo privado estricto)
  }
}

function writeFeed(feed: Feed) {
  try {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, feed);
  } catch {
    // Sin almacenamiento la elección vale hasta recargar.
  }
  listeners.forEach((listener) => listener());
}

const postsLabel = (count: number) => `${count} new post${count === 1 ? '' : 's'}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === HOME_FEED_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * `/home`: pestañas "For you" y "Following" (en lugar del título), el compositor y el feed elegido.
 * Solo se monta el feed elegido; el otro conserva su caché, así volver es instantáneo. En el
 * servidor no se sabe qué pestaña recordó el navegador: hasta hidratar se muestra un esqueleto,
 * sin pedir ningún feed de más.
 *
 * Posts en vivo: en "Following", "Show N posts" carga los que llegaron de las cuentas seguidas; en
 * "For you", la pestaña "Following" lleva la cuenta. Los lectores de pantalla oyen "N new posts".
 */
export function HomeTabs() {
  const stored = useSyncExternalStore(subscribe, readFeed, () => null);
  const selected: Feed = stored ?? 'for-you';
  const baseId = useId();
  const tabRefs = useRef<Partial<Record<Feed, HTMLButtonElement | null>>>({});
  const tabId = (feed: Feed) => `${baseId}-tab-${feed}`;
  const panelId = `${baseId}-panel`;
  const { count: newPosts, showNewPosts } = useNewPosts();
  const announce = useAnnounce();
  const announced = useRef(0);

  useEffect(() => {
    if (newPosts > announced.current) announce(postsLabel(newPosts));
    announced.current = newPosts;
  }, [newPosts, announce]);

  const select = (feed: Feed) => {
    if (feed !== selected) window.scrollTo({ top: 0 });
    writeFeed(feed);
  };

  // Patrón de pestañas: las flechas (e Inicio/Fin) eligen y mueven el foco; Tab sale de la lista.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = FEEDS.findIndex((feed) => feed.id === selected);
    const next = {
      ArrowRight: (index + 1) % FEEDS.length,
      ArrowLeft: (index - 1 + FEEDS.length) % FEEDS.length,
      Home: 0,
      End: FEEDS.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const feed = FEEDS[next]!.id;
    select(feed);
    tabRefs.current[feed]?.focus();
  };

  return (
    <>
      <h1 className="sr-only">Home</h1>
      <div className="sticky top-0 z-10 bg-background">
        <div
          role="tablist"
          aria-label="Home feeds"
          onKeyDown={onKeyDown}
          className="flex border-b border-border"
        >
          {FEEDS.map((feed) => {
            const active = feed.id === selected;
            const badge = feed.id === 'following' && !active && newPosts > 0;
            return (
              <button
                key={feed.id}
                ref={(node) => {
                  tabRefs.current[feed.id] = node;
                }}
                type="button"
                role="tab"
                id={tabId(feed.id)}
                data-testid={`tab-${feed.id}`}
                aria-selected={active}
                aria-controls={panelId}
                aria-label={badge ? `${feed.label}, ${postsLabel(newPosts)}` : undefined}
                tabIndex={active ? 0 : -1}
                onClick={() => select(feed.id)}
                className={clsx(
                  'flex min-h-13 flex-1 items-stretch justify-center px-4 text-base transition-colors duration-150 hover:bg-hover',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink',
                  active ? 'font-bold text-foreground' : 'font-medium text-muted',
                )}
              >
                {/* La barra ultramar marca la elegida, del ancho del texto, apoyada en el borde. */}
                <span className="relative flex items-center">
                  {feed.label}
                  {badge && (
                    <span
                      aria-hidden="true"
                      data-testid="tab-following-count"
                      className="ml-2 inline-flex min-w-5 items-center justify-center bg-accent px-1 text-xs font-bold text-on-accent tabular-nums"
                    >
                      {newPosts}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-1 bg-accent"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {selected === 'following' && newPosts > 0 && (
          <button
            type="button"
            data-testid="new-posts-button"
            onClick={() => void showNewPosts()}
            className="flex min-h-11 w-full items-center justify-center border-b border-border text-base font-semibold text-accent-ink transition-colors duration-150 hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink"
          >
            Show {newPosts} post{newPosts === 1 ? '' : 's'}
          </button>
        )}
      </div>
      <ComposeTweet />
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(selected)}>
        {stored === null ? (
          <div data-testid="home-feed-loading" aria-busy="true" aria-label="Loading posts" />
        ) : selected === 'for-you' ? (
          <ForYouFeed key="for-you" />
        ) : (
          <Timeline key="following" />
        )}
      </div>
    </>
  );
}
