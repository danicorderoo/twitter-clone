'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { PostDetail } from './PostDetail';
import { repliesKey, threadKey, type TweetPage } from './timeline-cache';
import { FeedEmpty, TweetFeed } from './TweetFeed';
import { postPath, TweetItem } from './TweetItem';

type Thread = components['schemas']['TweetThreadResponse'];

/** El post con sus ancestros, o `null` si no existe (no es un error: no se reintenta). */
async function fetchThread(id: string): Promise<Thread | null> {
  const { data, error, response } = await api.GET('/api/tweets/{id}', {
    params: { path: { id } },
  });
  if (response.status === 404) return null;
  if (error) throw error;
  return data;
}

/** Esqueleto del post destacado mientras carga. */
export function PostDetailSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 border-b border-border px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="size-10 animate-pulse bg-hover motion-reduce:animate-none" />
        <div className="flex flex-col gap-2">
          <span className="h-3 w-28 animate-pulse bg-hover motion-reduce:animate-none" />
          <span className="h-3 w-20 animate-pulse bg-hover motion-reduce:animate-none" />
        </div>
      </div>
      <span className="h-5 w-full animate-pulse bg-hover motion-reduce:animate-none" />
      <span className="h-5 w-3/5 animate-pulse bg-hover motion-reduce:animate-none" />
    </div>
  );
}

/**
 * Página de un post: los posts a los que responde (unidos por una línea), el post destacado y sus
 * respuestas directas con scroll infinito. Con ancestros, la página arranca con el destacado arriba
 * (los ancestros quedan para scrollear hacia arriba).
 */
export function PostThread({ id, username }: { id: string; username: string }) {
  const router = useRouter();
  const detailRef = useRef<HTMLElement>(null);
  const query = useQuery({
    queryKey: threadKey(id),
    queryFn: () => fetchThread(id),
  });
  const thread = query.data;
  const author = thread?.tweet.author.username;
  const hasAncestors = (thread?.ancestors.length ?? 0) > 0;

  // La URL lleva el username del autor: si no coincide, se corrige sin recargar.
  useEffect(() => {
    if (thread && author !== username) router.replace(postPath(thread.tweet));
  }, [thread, author, username, router]);

  // Una sola vez por post: el destacado arriba, debajo del encabezado.
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!hasAncestors || scrolledFor.current === id || !detailRef.current) return;
    scrolledFor.current = id;
    detailRef.current.scrollIntoView({ block: 'start' });
  }, [hasAncestors, id]);

  if (query.isPending) return <PostDetailSkeleton />;

  if (query.data === null) {
    return (
      <section data-testid="post-not-found" className="flex flex-col items-start gap-3 px-4 py-10">
        <FeedEmpty title="This post doesn't exist">
          <p className="max-w-[44ch] text-base text-muted">
            It may have been deleted, or the link is wrong.
          </p>
          <Link
            href="/home"
            className="mt-2 inline-flex min-h-11 items-center bg-foreground px-4 text-base font-semibold text-background transition-colors duration-150 hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink sm:min-h-9"
          >
            Go to Home
          </Link>
        </FeedEmpty>
      </section>
    );
  }

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4 px-4 py-6">
        <InlineAlert>Couldn&apos;t load this post.</InlineAlert>
        <Button variant="outline" data-testid="post-retry" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const onDeleted = () => {
    if (window.history.length > 1) router.back();
    else router.replace('/home');
  };

  return (
    <>
      {hasAncestors && (
        <section data-testid="post-ancestors" aria-label="Conversation">
          {query.data.ancestors.map((ancestor) => (
            <TweetItem key={ancestor.id} tweet={ancestor} context="ancestor" />
          ))}
        </section>
      )}
      <PostDetail
        ref={detailRef}
        tweet={query.data.tweet}
        onDeleted={onDeleted}
        connectedAbove={hasAncestors}
      />
      <TweetFeed
        queryKey={repliesKey(id)}
        fetchPage={async (cursor): Promise<TweetPage> => {
          const { data, error } = await api.GET('/api/tweets/{id}/replies', {
            params: { path: { id }, query: cursor ? { cursor } : {} },
          });
          if (error) throw error;
          return data;
        }}
        testIdPrefix="replies"
        label="Replies"
        heading="Replies"
        errorText="Couldn't load the replies."
        itemContext="reply"
        empty={
          <FeedEmpty title="No replies yet">
            <p className="max-w-[44ch] text-base text-muted">Start the conversation.</p>
          </FeedEmpty>
        }
      />
    </>
  );
}
