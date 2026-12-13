'use client';

import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import Link from 'next/link';
import { useId } from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/use-media-query';
import { TRENDING_KEY } from './timeline-cache';
import { postPath } from './TweetItem';

export type TrendingTweet = components['schemas']['TrendingTweetResponse'];
const LIMIT = 3;

async function getTrending(): Promise<TrendingTweet[]> {
  const { data, error } = await api.GET('/api/tweets/trending', {
    params: { query: { limit: LIMIT } },
  });
  if (error) throw error;
  return data.items;
}

const likesToday = (count: number) => `${count} ${count === 1 ? 'like' : 'likes'} today`;

function TrendingSkeleton() {
  return (
    <div className="flex gap-3 px-4 py-3">
      <span className="size-8 shrink-0 animate-pulse bg-hover motion-reduce:animate-none" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <span className="h-3 w-1/2 animate-pulse bg-hover motion-reduce:animate-none" />
        <span className="h-3 w-full animate-pulse bg-hover motion-reduce:animate-none" />
        <span className="h-3 w-1/3 animate-pulse bg-hover motion-reduce:animate-none" />
      </div>
    </div>
  );
}

function TrendingItem({ tweet }: { tweet: TrendingTweet }) {
  const { author } = tweet;
  return (
    <Link
      href={postPath(tweet)}
      data-testid="trending-post"
      // Nombre corto para el lector de pantalla: quién y qué; el resto es detalle visual.
      aria-label={`Post by ${author.displayName}: ${tweet.content}`}
      className="flex gap-3 border-b border-border px-4 py-3 transition-colors duration-150 hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink"
    >
      <Avatar id={author.id} name={author.displayName} avatarUrl={author.avatarUrl} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex min-w-0 items-baseline gap-1 text-sm">
          <span className="truncate font-bold">{author.displayName}</span>
          <span className="truncate text-muted">@{author.username}</span>
        </p>
        <p className="line-clamp-3 text-sm break-words">{tweet.content}</p>
        <p className="flex items-center gap-2 text-xs font-semibold text-muted">
          {tweet.imageUrl && <span className="border border-border px-1">Photo</span>}
          <span className="text-accent-ink">{likesToday(tweet.recentLikes)}</span>
        </p>
      </div>
    </Link>
  );
}

export interface TrendingPostsProps {
  /**
   * `aside` (por defecto): recuadro de la columna derecha, solo desde `lg` (en mobile no existe
   * ni pide nada). `page`: dentro de `/search` vacío, en cualquier tamaño de pantalla.
   */
  variant?: 'aside' | 'page';
}

/**
 * "Trending on Pulse": los posts con más likes en las últimas 24 horas. Tiene su propia consulta,
 * así que carga y falla sin afectar al resto de la pantalla; sin posts virales no se muestra. Cada
 * post lleva al perfil de su autor (Pulse no tiene página de detalle de un post).
 */
export function TrendingPosts({ variant = 'aside' }: TrendingPostsProps) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const visible = variant === 'page' || desktop;
  const headingId = useId();
  const query = useQuery({
    queryKey: TRENDING_KEY,
    queryFn: getTrending,
    enabled: visible,
    staleTime: 60_000,
  });
  const boxed = variant === 'aside';

  if (!visible) return null;

  if (query.isPending) {
    return (
      <div
        data-testid="trending-loading"
        aria-busy="true"
        aria-label="Loading trending posts"
        className={clsx(boxed && 'mt-3 border border-border')}
      >
        {Array.from({ length: LIMIT }, (_, i) => (
          <TrendingSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div
        className={clsx(
          'flex flex-col items-start gap-3 p-4',
          boxed && 'mt-3 border border-border',
        )}
      >
        <InlineAlert>Couldn&apos;t load trending posts.</InlineAlert>
        <Button variant="outline" data-testid="trending-retry" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (query.data.length === 0) return null;

  return (
    <section
      data-testid="trending"
      aria-labelledby={headingId}
      // En el recuadro, el último post no repite el borde del módulo.
      className={clsx(boxed && 'mt-3 border border-border [&>a:last-child]:border-b-0')}
    >
      <h2
        id={headingId}
        className="px-4 pt-3 pb-1 text-xl font-bold tracking-[-0.01em] font-stretch-expanded"
      >
        Trending on Pulse
      </h2>
      {query.data.map((tweet) => (
        <TrendingItem key={tweet.id} tweet={tweet} />
      ))}
    </section>
  );
}
