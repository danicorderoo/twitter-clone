'use client';

import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { UserRow } from '@/components/molecules/UserRow';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/use-media-query';
import { FollowButton } from './FollowButton';
import { getSuggestions } from './social-api';

export const SUGGESTIONS_KEY = ['users', 'suggestions'] as const;
const LIMIT = 3;

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="bg-hover size-10 animate-pulse motion-reduce:animate-none shrink-0" />
      <div className="flex flex-col flex-1 gap-2">
        <span className="bg-hover w-1/2 h-3 animate-pulse motion-reduce:animate-none" />
        <span className="bg-hover w-1/3 h-3 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/**
 * "Who to follow" de la columna derecha: cuentas que todavía no sigue la persona, con su botón
 * Follow. Tiene su propia consulta, así que carga y falla sin afectar al resto de la pantalla; sin
 * sugerencias no se muestra. Solo existe desde `lg` (en mobile no hay columna derecha ni request).
 *
 * Al seguir, la fila queda en "Following" (estado del propio botón) y no sale de la lista hasta
 * la próxima carga del módulo: así no se mueve bajo el cursor.
 */
export function WhoToFollow() {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const headingId = useId();
  const query = useQuery({
    queryKey: SUGGESTIONS_KEY,
    queryFn: () => getSuggestions(LIMIT),
    enabled: desktop,
    staleTime: 60_000,
  });

  if (!desktop) return null;

  if (query.isPending) {
    return (
      <div
        data-testid="who-to-follow-loading"
        aria-busy="true"
        aria-label="Loading suggestions"
        className="mt-3 border border-border"
      >
        {Array.from({ length: LIMIT }, (_, i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-3 mt-3 p-4 border border-border">
        <InlineAlert>Couldn&apos;t load suggestions.</InlineAlert>
        <Button
          variant="outline"
          data-testid="who-to-follow-retry"
          onClick={() => void query.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (query.data.length === 0) return null;

  return (
    <section
      data-testid="who-to-follow"
      aria-labelledby={headingId}
      // La última fila no repite el borde del módulo.
      className="mt-3 border border-border [&>article:last-child]:border-b-0"
    >
      <h2
        id={headingId}
        className="px-4 pt-3 pb-1 font-bold font-stretch-expanded text-xl tracking-[-0.01em]"
      >
        Who to follow
      </h2>
      {query.data.map((user) => (
        <UserRow key={user.id} user={user}>
          <FollowButton username={user.username} following={user.followedByMe} />
        </UserRow>
      ))}
    </section>
  );
}
